"""Pruebas de seguridad anti-exposición de credenciales en el repositorio.

Valida invariantes de la Constitución ZAVEN (§IV Gestión segura de credenciales):
1. Ningún archivo versionado puede contener URIs PostgreSQL con credenciales hacia hosts reales.
2. Ningún archivo versionado puede contener endpoints públicos TCP de Railway (*.proxy.rlwy.net)
   ni claves reales de servicios externos (Brevo, Cloudinary, Google OAuth, AWS, GitHub, PEM).
3. El script backend/scripts/sync_local_to_railway.py debe obtener credenciales exclusivamente
   de variables de entorno o argumentos explícitos, enmascarar logs y exigir --confirm-production.
"""
from __future__ import annotations

import importlib.util
import re
import subprocess
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parents[3]

SAFE_PG_HOSTS = {
    "localhost",
    "127.0.0.1",
    "db",
    "db.internal",
    "db.zaven.internal",
    "host",
    "postgres",
    "example.com",
}

PG_URI_WITH_CREDS_RE = re.compile(
    r"postgres(?:ql)?://(?P<user>[A-Za-z0-9_.-]+):(?P<pw>[^@\s\"'`<>()\[\]]+)@(?P<host>[A-Za-z0-9][A-Za-z0-9.-]*)",
    re.IGNORECASE,
)

SECRET_PATTERNS: dict[str, re.Pattern[str]] = {
    "railway_tcp_proxy": re.compile(r"[a-z0-9.-]+\.proxy\.rlwy\.net(?::\d+)?", re.IGNORECASE),
    "brevo_live_key": re.compile(r"xkeysib-[a-f0-9]{40,}", re.IGNORECASE),
    "cloudinary_live_uri": re.compile(r"cloudinary://\d{6,}:[A-Za-z0-9_-]{15,}@[A-Za-z0-9_-]+"),
    "google_oauth_live_secret": re.compile(r"GOCSPX-(?!x{4,})[A-Za-z0-9_-]{18,}"),
    "private_key_pem": re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----"),
    "aws_access_key": re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    "github_token": re.compile(r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{30,}\b"),
}

# Excluir archivos de definición de reglas/tests propios donde aparecen regexes (nunca secretos reales)
SELF_ALLOWLIST_FILES = {
    "tests/adversarial/security/test_no_hardcoded_secrets.py",
    ".gitleaks.toml",
    ".githooks/pre-commit",
    ".githooks/check_secrets.py",
}


def _tracked_files() -> list[str]:
    out = subprocess.check_output(
        ["git", "ls-files"],
        cwd=REPO_ROOT,
        text=True,
    )
    return [line.strip() for line in out.splitlines() if line.strip()]


def _is_placeholder_host(host: str) -> bool:
    h = host.lower().strip()
    return (
        h in SAFE_PG_HOSTS
        or h.startswith(("$", "{", "<", "["))
        or "example" in h
        or "placeholder" in h
    )


def _load_sync_module():
    script_path = REPO_ROOT / "backend" / "scripts" / "sync_local_to_railway.py"
    spec = importlib.util.spec_from_file_location("sync_local_to_railway", script_path)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_no_exposed_postgres_uris_in_tracked_files() -> None:
    """Ningún archivo rastreado por Git debe contener URIs PostgreSQL con credenciales reales."""
    findings: list[str] = []
    for rel_path in _tracked_files():
        if rel_path in SELF_ALLOWLIST_FILES:
            continue
        file_path = REPO_ROOT / rel_path
        if not file_path.is_file():
            continue
        try:
            content = file_path.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        for lineno, line in enumerate(content.splitlines(), start=1):
            for match in PG_URI_WITH_CREDS_RE.finditer(line):
                host = match.group("host")
                pw = match.group("pw")
                if pw.startswith(("$", "{", "<", "[")) or pw in {"***", "REDACTED"}:
                    continue
                if not _is_placeholder_host(host):
                    user = match.group("user")
                    findings.append(f"{rel_path}:{lineno} -> postgresql://{user}:***@{host}")
    assert not findings, "URIs PostgreSQL con credenciales reales detectadas:\n" + "\n".join(findings)


def test_no_railway_proxy_or_external_secrets_in_tracked_files() -> None:
    """Ningún archivo rastreado debe exponer proxies TCP Railway ni claves de servicios externos."""
    findings: list[str] = []
    for rel_path in _tracked_files():
        if rel_path in SELF_ALLOWLIST_FILES:
            continue
        file_path = REPO_ROOT / rel_path
        if not file_path.is_file():
            continue
        try:
            content = file_path.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        for lineno, line in enumerate(content.splitlines(), start=1):
            for rule_name, pattern in SECRET_PATTERNS.items():
                if pattern.search(line):
                    findings.append(f"{rel_path}:{lineno} [{rule_name}]")
    assert not findings, "Secretos o endpoints sensibles detectados:\n" + "\n".join(findings)


def test_sync_local_to_railway_has_no_hardcoded_credentials(monkeypatch: pytest.MonkeyPatch) -> None:
    """sync_local_to_railway.py debe requerir variables de entorno y enmascarar DSNs en logs."""
    mod = _load_sync_module()

    assert not hasattr(mod, "RAILWAY_DSN"), "RAILWAY_DSN no debe estar hardcodeado en el módulo"
    assert not hasattr(mod, "LOCAL_DSN"), "LOCAL_DSN no debe estar hardcodeado en el módulo"
    assert callable(getattr(mod, "mask_dsn", None)), "Debe exponer mask_dsn() para censurar contraseñas"
    assert callable(getattr(mod, "resolve_dsns", None)), "Debe exponer resolve_dsns() basado en entorno"

    masked = mod.mask_dsn("postgresql://api_admin:MiClaveReal123@db.railway.internal:5432/railway")
    assert "MiClaveReal123" not in masked
    assert "postgresql://api_admin:***@db.railway.internal:5432/railway" == masked

    for var in ("ZAVEN_LOCAL_DATABASE_URL", "RAILWAY_DATABASE_URL", "DATABASE_PUBLIC_URL"):
        monkeypatch.delenv(var, raising=False)

    with pytest.raises(ValueError, match="ZAVEN_LOCAL_DATABASE_URL|RAILWAY_DATABASE_URL"):
        mod.resolve_dsns(local_url=None, railway_url=None)

    assert mod.main([]) == 2
    assert mod.main(["--confirm-production"]) == 2
