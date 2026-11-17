"""Pruebas de integración contra un PostgreSQL REAL con el esquema de ../db migrado.

Requiere un superusuario para crear la base de pruebas. Variables:
  ZAVEN_TEST_PGHOST / ZAVEN_TEST_PGPORT / ZAVEN_TEST_PGUSER  (por defecto PGHOST/PGPORT del entorno y 'postgres')
Si no hay servidor disponible las pruebas se omiten (skip) con un mensaje claro.
"""
from __future__ import annotations

import importlib.util
import os
import subprocess
import sys
from pathlib import Path

import httpx
import pytest
import pytest_asyncio

from app.config import Settings
from app.mailer import ConsoleMailer
from app.main import create_app
from app.security import hash_key

ROOT = Path(__file__).resolve().parents[1]          # raíz del repositorio (db/, scripts/, api/)
TEST_DB = os.environ.get("ZAVEN_TEST_DB", "zaven_api_test")
PGHOST = os.environ.get("ZAVEN_TEST_PGHOST", os.environ.get("PGHOST", "localhost"))
PGPORT = os.environ.get("ZAVEN_TEST_PGPORT", os.environ.get("PGPORT", "5432"))
PGUSER = os.environ.get("ZAVEN_TEST_PGUSER", "postgres")
ADMIN_KEY = "zvn_test_key_not_a_secret"
ADMIN_AUTH = {"Authorization": f"Bearer {ADMIN_KEY}"}


def _psql(db: str, *args: str, user: str = PGUSER, check: bool = True) -> subprocess.CompletedProcess:
    env = {**os.environ, "PGHOST": PGHOST, "PGPORT": PGPORT}
    return subprocess.run(["psql", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-U", user, "-d", db, *args],
                          env=env, capture_output=True, text=True, check=check)


def _dsn(user: str) -> str:
    return f"postgresql://{user}@/{TEST_DB}?host={PGHOST}&port={PGPORT}"


@pytest.fixture(scope="session")
def database() -> str:
    try:
        _psql("postgres", "-c", "SELECT 1")
    except (subprocess.CalledProcessError, FileNotFoundError) as exc:
        pytest.skip(f"PostgreSQL no disponible para las pruebas de integración: {exc}")
    _psql("postgres", "-f", str(ROOT / "db/bootstrap/00_roles.sql"))
    for role, group in (("zaven_api_web", "zaven_web"), ("zaven_api_admin", "zaven_admin")):
        _psql("postgres", "-c", f"DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='{role}') "
                                f"THEN CREATE ROLE {role} LOGIN IN ROLE {group}; END IF; END $$")
    _psql("postgres", "-c", "ALTER ROLE zaven_owner LOGIN")
    pw = os.environ.get("PGPASSWORD")  # servidores con autenticación por contraseña (p. ej. CI): mismas credenciales para los roles de prueba
    if pw:
        for role in ("zaven_owner", "zaven_api_web", "zaven_api_admin"):
            _psql("postgres", "-c", f"ALTER ROLE {role} PASSWORD '{pw}'")
    _psql("postgres", "-c", f"DROP DATABASE IF EXISTS {TEST_DB}")
    _psql("postgres", "-c", f"CREATE DATABASE {TEST_DB} OWNER zaven_owner TEMPLATE template0 ENCODING 'UTF8'")
    _psql(TEST_DB, "-c", f"REVOKE ALL ON DATABASE {TEST_DB} FROM PUBLIC",
          "-c", f"GRANT CONNECT ON DATABASE {TEST_DB} TO zaven_web, zaven_admin, zaven_analyst")
    env = {**os.environ, "DATABASE_URL": _dsn("zaven_owner"), "PGHOST": PGHOST, "PGPORT": PGPORT}
    subprocess.run([str(ROOT / "scripts/migrate.sh"), "up"], env=env, check=True, capture_output=True, text=True)
    yield TEST_DB
    _psql("postgres", "-c", f"DROP DATABASE IF EXISTS {TEST_DB} WITH (FORCE)", check=False)


@pytest.fixture(scope="session")
def settings(database) -> Settings:
    return Settings(
        env="test",
        database_url_web=_dsn("zaven_api_web"),
        database_url_admin=_dsn("zaven_api_admin"),
        consent_policy_version="politica-test-v1",
        frontend_base_url="https://zaven.test",
        allow_legacy_api_key=True,
        admin_api_keys=f"test-admin:{hash_key(ADMIN_KEY)}",
        google_client_id="test-google-client-id",
        google_client_secret="test-google-client-secret",
        google_redirect_uri="https://zaven.test/auth/google/callback",
        admin_allowed_emails="admin@zaven.co,test-admin@zaven.co",
        admin_allowed_domain="zaven.co",
        session_secret="test-session-secret-at-least-32-chars-long-for-testing",
        mail_backend="console",
        lead_rate_limit=1000,
        token_rate_limit=1000,
        admin_fail_limit=1000,
    )


@pytest_asyncio.fixture(scope="session", loop_scope="session")
async def app(settings):
    application = create_app(settings, mailer=ConsoleMailer(settings))
    async with application.router.lifespan_context(application):
        yield application


@pytest_asyncio.fixture(scope="session", loop_scope="session")
async def client(app):
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as c:
        yield c


@pytest.fixture
def admin(client):
    """Cliente con la cabecera de administración ya aplicada."""
    class _Admin:
        async def request(self, method, path, **kw):
            return await client.request(method, f"/admin/v1{path}", headers=ADMIN_AUTH, **kw)
        def get(self, p, **kw): return self.request("GET", p, **kw)
        def post(self, p, **kw): return self.request("POST", p, **kw)
        def patch(self, p, **kw): return self.request("PATCH", p, **kw)
        def put(self, p, **kw): return self.request("PUT", p, **kw)
        def delete(self, p, **kw): return self.request("DELETE", p, **kw)
    return _Admin()


@pytest.fixture
def outbox(app):
    box = app.state.mailer.outbox
    box.clear()
    return box


@pytest.fixture(autouse=True)
def _reset_limits(request):
    if any(f in request.fixturenames for f in ("app", "client", "admin", "seed", "outbox")):
        application = request.getfixturevalue("app")
        for name in ("lead_limiter", "token_limiter", "admin_fail_limiter"):
            getattr(application.state, name).reset()


def token_from_link(link: str) -> str:
    return link.split("token=", 1)[1]


class DotTestModule(pytest.Module):
    def _getobj(self):
        if ".test.py" in self.path.name:
            rel = self.path.relative_to(self.config.rootpath).with_suffix("")
            parts = list(rel.parts)
            parts[-1] = parts[-1].replace(".", "_")
            module_name = ".".join(parts)

            if module_name in sys.modules:
                mod = sys.modules[module_name]
            else:
                spec = importlib.util.spec_from_file_location(module_name, str(self.path))
                if spec is None or spec.loader is None:
                    raise ImportError(f"Cannot load spec for {self.path}")
                mod = importlib.util.module_from_spec(spec)
                sys.modules[module_name] = mod
                spec.loader.exec_module(mod)
            self.config.pluginmanager.consider_module(mod)
            return mod
        return super()._getobj()


def pytest_pycollect_makemodule(module_path: Path, parent):
    if ".test.py" in module_path.name:
        return DotTestModule.from_parent(parent, path=module_path)
    return None


@pytest_asyncio.fixture(scope="session", loop_scope="session")
async def seed(client):
    """Catálogo mínimo publicado, construido SOLO con la API de administración (prueba el flujo real)."""
    async def call(method, path, expect, **kw):
        r = await client.request(method, f"/admin/v1{path}", headers=ADMIN_AUTH, **kw)
        assert r.status_code == expect, f"{method} {path} -> {r.status_code} {r.text}"
        return r.json() if r.content else None

    await call("POST", "/colors", 201, json={"code": "NG", "name": "Negro", "hex_code": "#111111"})
    await call("POST", "/colors", 201, json={"code": "MR", "name": "Marfil", "hex_code": "#F3EEE5"})
    chart = await call("POST", "/size-charts", 201, json={"name": "guia-api", "tolerance_cm": 1.5, "measurements": [
        {"size_code": "M", "width_cm": 55, "length_cm": 72}, {"size_code": "L", "width_cm": 58, "length_cm": 74}]})
    cover = await call("POST", "/media-assets", 201, json={
        "storage_key": "api/distorsion-cover.webp", "mime_type": "image/webp", "width_px": 1200, "height_px": 1600,
        "byte_size": 90000, "checksum_sha256": "a" * 64, "alt_text": "Camiseta Distorsión, frente"})
    gallery = await call("POST", "/media-assets", 201, json={
        "storage_key": "api/distorsion-g1.webp", "mime_type": "image/webp", "width_px": 1200, "height_px": 1600,
        "byte_size": 80000, "checksum_sha256": "b" * 64, "alt_text": "Detalle de la impresión"})
    await call("POST", "/collections", 201, json={"slug": "muestra-api", "name": "Muestra API", "status": "draft",
                                                   "launch_at": "2026-01-01T00:00:00Z"})
    await call("POST", "/collections", 201, json={"slug": "proxima-api", "name": "Próxima API", "status": "published",
                                                   "launch_at": "2099-01-01T00:00:00Z"})
    await call("POST", "/products", 201, json={
        "collection_slug": "muestra-api", "code": "DIST", "slug": "distorsion", "name": "Distorsión", "price_cop": 119000,
        "fit_type_code": "oversize", "print_technique_code": "screen_print", "fabric_composition": "100% algodón",
        "care_instructions": "Lavar del revés en frío", "size_chart_id": chart["id"], "concept_summary": "Ruido urbano"})
    for color in ("NG", "MR"):
        for size in ("M", "L"):
            await call("POST", "/products/DIST/variants", 201, json={"color_code": color, "size_code": size})
    await call("POST", "/products/DIST/media", 201, json={"media_asset_id": cover["id"], "role": "cover"})
    await call("POST", "/products/DIST/media", 201, json={"media_asset_id": gallery["id"], "role": "gallery", "position": 1})
    await call("POST", "/inventory/movements", 201, json={"sku": "ZVN-DIST-NG-M", "quantity_delta": 10, "reason": "initial_stock"})
    await call("POST", "/inventory/movements", 201, json={"sku": "ZVN-DIST-NG-L", "quantity_delta": 3, "reason": "initial_stock"})
    await call("PATCH", "/inventory/ZVN-DIST-NG-L/threshold", 200, json={"low_stock_threshold": 5})
    await call("PATCH", "/products/DIST", 200, json={"specs_verified": True, "status": "published"})
    await call("PATCH", "/collections/muestra-api", 200, json={"status": "published"})
    return {"chart_id": chart["id"], "cover_id": cover["id"]}
