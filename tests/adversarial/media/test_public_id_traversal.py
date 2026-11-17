"""Pruebas adversariales: Confinamiento de rutas y neutralización de Path Traversal (FR-008).

Valida que el sistema rechace categóricamente claves de almacenamiento con secuencias
de escape ('../', '..\\', '%2e%2e', null bytes, rutas absolutas o letras de unidad Windows),
impidiendo cualquier lectura o escritura fuera del contenedor seguro de medios.
"""
from __future__ import annotations

from pathlib import Path
import httpx
import pytest
from hypothesis import HealthCheck, given, settings as hyp_settings, strategies as st

from app.errors import InvalidPathError
from app.media_security import resolve_canonical_media_path, validate_storage_key
from tests.adversarial.adversarial_fixtures import st_path_traversal


@pytest.mark.parametrize(
    "hostile_key",
    [
        "../etc/passwd",
        "..\\windows\\system32\\cmd.exe",
        "nested/../../secret.txt",
        "....//....//config.json",
        "/absolute/root/file.png",
        "C:\\boot.ini",
        "D:/PROYECTOS PYTHON/ZAVEN/secrets",
        "assets/%2e%2e/%2e%2e/etc/shadow",
        "media/..%2f..%2f..%2fwin.ini",
        "folder/\x00/evil.jpg",
        ".hidden_file.png",
        "folder/.secret",
        "trailing_slash/",
        "/leading_slash.png",
    ],
)
def test_storage_key_traversal_rejected_synchronously(hostile_key: str, tmp_path: Path):
    """Verifica que combinaciones explícitas de escape lancen InvalidPathError de forma determinista."""
    with pytest.raises(InvalidPathError):
        validate_storage_key(hostile_key)

    with pytest.raises(InvalidPathError):
        resolve_canonical_media_path(tmp_path, hostile_key)


@pytest.mark.asyncio
async def test_http_media_endpoint_path_traversal_blocked(
    adversarial_client: httpx.AsyncClient,
):
    """Verifica que peticiones HTTP con path traversal hacia /media/ sean rechazadas con 400 o 404."""
    traversal_paths = [
        "/media/..%2f..%2fapp%2fconfig.py",
        "/media/..%2f..%2f..%2f..%2fetc%2fpasswd",
        "/media/C:%5CWindows%5CSystem32",
        "/media/.env",
        "/media/nested/../../secrets",
    ]

    for path in traversal_paths:
        response = await adversarial_client.get(path)
        # NUNCA 200 ni revelación de código fuente o archivos de sistema
        assert response.status_code in (400, 404)
        assert "password" not in response.text.lower()
        assert "secret" not in response.text.lower()


@given(prefix=st_path_traversal, suffix=st.text(min_size=1, max_size=20))
@hyp_settings(max_examples=50, suppress_health_check=[HealthCheck.function_scoped_fixture, HealthCheck.too_slow])
def test_fuzzing_path_traversal_generators(prefix: str, suffix: str, tmp_path: Path):
    """Property-based testing: Cualquier combinación generada estocásticamente con secuencias hostiles es rechazada."""
    hostile_key = f"{prefix}{suffix}"
    with pytest.raises(InvalidPathError):
        validate_storage_key(hostile_key)
