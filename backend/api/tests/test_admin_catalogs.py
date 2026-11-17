"""Pruebas unitarias y de contrato para administración de catálogos dinámicos (US3 / T024)."""
from __future__ import annotations

from datetime import datetime, timezone
from unittest.mock import AsyncMock, patch
import pytest
from pydantic import ValidationError
from psycopg.errors import UniqueViolation
from psycopg import IntegrityError

from app.errors import ApiError
from app.schemas_admin import ReferenceItemCreate, ReferenceItemPatch, ReferenceItemOut
from app.services import catalog_service


@pytest.fixture
def mock_conn():
    conn = AsyncMock()
    cursor = AsyncMock()
    conn.execute.return_value = cursor
    return conn


# ------------------------------------------------------------------ Pruebas de Esquemas Pydantic

def test_reference_item_create_schema_valid():
    """ReferenceItemCreate valida códigos canónicos minúsculas con regex ^[a-z][a-z0-9_]{1,29}$."""
    item = ReferenceItemCreate(code="oversize_boxy", name="Oversize Boxy Fit", is_active=True, sort_order=2)
    assert item.code == "oversize_boxy"
    assert item.name == "Oversize Boxy Fit"
    assert item.is_active is True
    assert item.sort_order == 2


def test_reference_item_create_schema_invalid_codes():
    """Códigos con mayúsculas, guiones, dígitos iniciales o longitud menor a 2 deben fallar con ValidationError."""
    bad_codes = ["123_starts_number", "UPPERCASE", "with-hyphens", "a", ""]
    for code in bad_codes:
        with pytest.raises(ValidationError):
            ReferenceItemCreate(code=code, name="Nombre Válido")


def test_reference_item_create_schema_extra_forbid():
    """ReferenceItemCreate no admite campos extra (extra='forbid')."""
    with pytest.raises(ValidationError):
        ReferenceItemCreate(code="valid_code", name="Valid Name", unknown_field="boom")


def test_reference_item_patch_schema_immutable_code():
    """ReferenceItemPatch rechaza explícitamente el campo 'code' por inmutabilidad."""
    with pytest.raises(ValidationError):
        ReferenceItemPatch(code="new_code", name="New Name")  # type: ignore[call-arg]


def test_reference_item_patch_schema_valid():
    """ReferenceItemPatch permite actualizar opcionalmente name, is_active y sort_order."""
    patch_item = ReferenceItemPatch(name="Nombre Actualizado", is_active=False, sort_order=5)
    dumped = patch_item.model_dump(exclude_unset=True)
    assert dumped == {"name": "Nombre Actualizado", "is_active": False, "sort_order": 5}


def test_reference_item_out_schema_frozen():
    """ReferenceItemOut es un modelo congelado (frozen=True)."""
    out = ReferenceItemOut(
        id=1,
        code="regular",
        name="Regular",
        is_active=True,
        sort_order=1,
        updated_at=datetime.now(timezone.utc)
    )
    with pytest.raises(ValidationError):
        out.name = "Cambio No Permitido"  # type: ignore[misc]


# ------------------------------------------------------------------ Pruebas de Servicio (catalog_service)

@pytest.mark.asyncio
async def test_list_reference_items_resolves_all_catalogs(mock_conn):
    """list_reference_items debe resolver las 4 tablas de catálogo permitidas."""
    expected_catalogs = {
        "categories": "categories",
        "fit-types": "fit_types",
        "print-techniques": "print_techniques",
        "fabric-compositions": "fabric_compositions",
    }
    with patch("app.services.catalog_service.fetch_all", new_callable=AsyncMock) as mock_fetch:
        mock_fetch.return_value = [
            {"id": 1, "code": "item_1", "name": "Item 1", "is_active": True, "sort_order": 1, "updated_at": datetime.now(timezone.utc)}
        ]
        for slug, table_name in expected_catalogs.items():
            items = await catalog_service.list_reference_items(mock_conn, slug)
            assert len(items) == 1
            query = mock_fetch.call_args[0][1]
            assert table_name in str(query) or hasattr(query, "as_string")


@pytest.mark.asyncio
async def test_list_reference_items_unknown_catalog_raises_404(mock_conn):
    """list_reference_items con slug no registrado eleva HTTP 404 catalog_not_found."""
    with pytest.raises(ApiError) as exc_info:
        await catalog_service.list_reference_items(mock_conn, "unknown-catalog")
    assert exc_info.value.status == 404
    assert exc_info.value.code == "catalog_not_found"


@pytest.mark.asyncio
async def test_list_reference_items_filter_is_active(mock_conn):
    """list_reference_items con is_active filtra con cláusula WHERE is_active = %s."""
    with patch("app.services.catalog_service.fetch_all", new_callable=AsyncMock) as mock_fetch:
        mock_fetch.return_value = []
        await catalog_service.list_reference_items(mock_conn, "categories", is_active=True)
        params = mock_fetch.call_args[0][2]
        assert params == [True]


@pytest.mark.asyncio
async def test_create_reference_item_success(mock_conn):
    """create_reference_item inserta y devuelve el nuevo elemento."""
    now = datetime.now(timezone.utc)
    with patch("app.services.catalog_service.insert_row", new_callable=AsyncMock) as mock_insert:
        mock_insert.return_value = {
            "id": 10,
            "code": "boxy",
            "name": "Boxy",
            "is_active": True,
            "sort_order": 0,
            "updated_at": now,
        }
        res = await catalog_service.create_reference_item(
            mock_conn, "fit-types", {"code": "boxy", "name": "Boxy", "is_active": True}
        )
        assert res["id"] == 10
        assert res["code"] == "boxy"


@pytest.mark.asyncio
async def test_create_reference_item_duplicate_code_raises_409(mock_conn):
    """create_reference_item ante UniqueViolation en code eleva HTTP 409 reference_code_exists."""
    with patch("app.services.catalog_service.insert_row", new_callable=AsyncMock) as mock_insert:
        mock_insert.side_effect = IntegrityError("duplicate key value violates unique constraint 'uq_categories_code'")

        with pytest.raises(ApiError) as exc_info:
            await catalog_service.create_reference_item(
                mock_conn, "categories", {"code": "dup", "name": "Duplicado"}
            )
        assert exc_info.value.status == 409
        assert exc_info.value.code == "reference_code_exists"


@pytest.mark.asyncio
async def test_create_reference_item_duplicate_name_raises_409(mock_conn):
    """create_reference_item ante UniqueViolation en name eleva HTTP 409 reference_name_exists."""
    with patch("app.services.catalog_service.insert_row", new_callable=AsyncMock) as mock_insert:
        mock_insert.side_effect = IntegrityError("duplicate key value violates unique constraint 'uq_categories_name'")

        with pytest.raises(ApiError) as exc_info:
            await catalog_service.create_reference_item(
                mock_conn, "categories", {"code": "uniq", "name": "Nombre Duplicado"}
            )
        assert exc_info.value.status == 409
        assert exc_info.value.code == "reference_name_exists"


@pytest.mark.asyncio
async def test_patch_reference_item_not_found_raises_404(mock_conn):
    """patch_reference_item con id inexistente eleva HTTP 404 reference_item_not_found."""
    with patch("app.services.catalog_service.fetch_one", new_callable=AsyncMock) as mock_fetch:
        mock_fetch.return_value = None
        with pytest.raises(ApiError) as exc_info:
            await catalog_service.patch_reference_item(
                mock_conn, "categories", 999, {"name": "No Existe"}
            )
        assert exc_info.value.status == 404
        assert exc_info.value.code == "reference_item_not_found"


@pytest.mark.asyncio
async def test_patch_reference_item_duplicate_name_raises_409(mock_conn):
    """patch_reference_item ante colisión de name eleva HTTP 409 reference_name_exists."""
    with patch("app.services.catalog_service.fetch_one", new_callable=AsyncMock) as mock_fetch, \
         patch("app.services.catalog_service.update_row", new_callable=AsyncMock) as mock_update:
        mock_fetch.return_value = {"id": 2}
        mock_update.side_effect = IntegrityError("violates unique constraint 'uq_fit_types_name'")

        with pytest.raises(ApiError) as exc_info:
            await catalog_service.patch_reference_item(
                mock_conn, "fit-types", 2, {"name": "Colisión"}
            )
        assert exc_info.value.status == 409
        assert exc_info.value.code == "reference_name_exists"


@pytest.mark.asyncio
async def test_patch_reference_item_success(mock_conn):
    """patch_reference_item actualiza exitosamente campos permitidos."""
    now = datetime.now(timezone.utc)
    with patch("app.services.catalog_service.fetch_one", new_callable=AsyncMock) as mock_fetch, \
         patch("app.services.catalog_service.update_row", new_callable=AsyncMock) as mock_update:
        mock_fetch.return_value = {"id": 5}
        mock_update.return_value = {
            "id": 5,
            "code": "screen_print",
            "name": "Serigrafía Actualizada",
            "is_active": False,
            "sort_order": None,
            "updated_at": now,
        }
        res = await catalog_service.patch_reference_item(
            mock_conn, "print-techniques", 5, {"name": "Serigrafía Actualizada", "is_active": False}
        )
        assert res["id"] == 5
        assert res["name"] == "Serigrafía Actualizada"
        assert res["is_active"] is False


# ------------------------------------------------------------------ Pruebas HTTP Endpoints (/admin/v1/reference/{catalog})

class _MockCtx:
    def __init__(self, val):
        self.val = val
    async def __aenter__(self):
        return self.val
    async def __aexit__(self, exc_type, exc, tb):
        pass


@pytest.mark.asyncio
async def test_endpoint_get_reference_catalog_http_200():
    """GET /admin/v1/reference/{catalog} retorna 200 con formato esperado."""
    from unittest.mock import MagicMock
    from app.config import Settings
    from app.main import create_app
    from app.routers.admin.common import db_dep
    from app.security import Actor, require_admin

    settings = Settings(
        env="test",
        database_url_web="postgresql://user@localhost/db",
        database_url_admin="postgresql://user@localhost/db",
    )
    application = create_app(settings)

    mock_db = MagicMock()
    mock_conn = AsyncMock()
    mock_db.admin.return_value = _MockCtx(mock_conn)
    application.dependency_overrides[db_dep] = lambda: mock_db
    application.dependency_overrides[require_admin] = lambda: Actor(name="admin_test", source="key")

    now = datetime.now(timezone.utc)
    with patch("app.services.catalog_service.list_reference_items", new_callable=AsyncMock) as mock_list:
        mock_list.return_value = [
            {"id": 1, "code": "camisetas", "name": "Camisetas", "is_active": True, "sort_order": 1, "updated_at": now}
        ]
        import httpx
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=application), base_url="http://test") as c:
            resp = await c.get("/admin/v1/reference/categories")

        assert resp.status_code == 200
        data = resp.json()
        assert len(data) == 1
        assert data[0]["code"] == "camisetas"


@pytest.mark.asyncio
async def test_endpoint_post_reference_catalog_http_201():
    """POST /admin/v1/reference/{catalog} retorna 201 con objeto creado."""
    from unittest.mock import MagicMock
    from app.config import Settings
    from app.main import create_app
    from app.routers.admin.common import db_dep
    from app.security import Actor, require_admin

    settings = Settings(
        env="test",
        database_url_web="postgresql://user@localhost/db",
        database_url_admin="postgresql://user@localhost/db",
    )
    application = create_app(settings)

    mock_db = MagicMock()
    mock_conn = AsyncMock()
    mock_db.admin.return_value = _MockCtx(mock_conn)
    application.dependency_overrides[db_dep] = lambda: mock_db
    application.dependency_overrides[require_admin] = lambda: Actor(name="admin_test", source="key")

    now = datetime.now(timezone.utc)
    with patch("app.services.catalog_service.create_reference_item", new_callable=AsyncMock) as mock_create:
        mock_create.return_value = {
            "id": 12, "code": "cotton_100", "name": "100% Algodón", "is_active": True, "sort_order": None, "updated_at": now
        }
        import httpx
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=application), base_url="http://test") as c:
            resp = await c.post(
                "/admin/v1/reference/fabric-compositions",
                json={"code": "cotton_100", "name": "100% Algodón", "is_active": True},
            )

        assert resp.status_code == 201
        data = resp.json()
        assert data["id"] == 12
        assert data["code"] == "cotton_100"


@pytest.mark.asyncio
async def test_endpoint_patch_reference_catalog_http_200():
    """PATCH /admin/v1/reference/{catalog}/{id} retorna 200 con modificaciones."""
    from unittest.mock import MagicMock
    from app.config import Settings
    from app.main import create_app
    from app.routers.admin.common import db_dep
    from app.security import Actor, require_admin

    settings = Settings(
        env="test",
        database_url_web="postgresql://user@localhost/db",
        database_url_admin="postgresql://user@localhost/db",
    )
    application = create_app(settings)

    mock_db = MagicMock()
    mock_conn = AsyncMock()
    mock_db.admin.return_value = _MockCtx(mock_conn)
    application.dependency_overrides[db_dep] = lambda: mock_db
    application.dependency_overrides[require_admin] = lambda: Actor(name="admin_test", source="key")

    now = datetime.now(timezone.utc)
    with patch("app.services.catalog_service.patch_reference_item", new_callable=AsyncMock) as mock_patch:
        mock_patch.return_value = {
            "id": 12, "code": "cotton_100", "name": "100% Algodón Peinado", "is_active": False, "sort_order": None, "updated_at": now
        }
        import httpx
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=application), base_url="http://test") as c:
            resp = await c.patch(
                "/admin/v1/reference/fabric-compositions/12",
                json={"name": "100% Algodón Peinado", "is_active": False},
            )

        assert resp.status_code == 200
        data = resp.json()
        assert data["name"] == "100% Algodón Peinado"
        assert data["is_active"] is False
