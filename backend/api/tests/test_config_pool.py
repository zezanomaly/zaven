"""Pruebas unitarias de configuración de pools y validaciones en Settings (T005)."""
from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.config import Settings


def _valid_settings_dict(**overrides) -> dict:
    data = {
        "env": "test",
        "database_url_web": "postgresql://api_public:secret@localhost:5432/zaven",
        "database_url_admin": "postgresql://api_admin:secret@localhost:5432/zaven",
        "consent_policy_version": "v1.0",
        "confirmation_ttl_hours": 48,
    }
    data.update(overrides)
    return data


def test_default_pool_resilience_settings():
    """Verifica los valores por defecto de resiliencia del pool (FR-001, FR-006)."""
    s = Settings(**_valid_settings_dict())
    assert s.pool_open_timeout_s == 10.0
    assert s.pool_open_retries == 2
    assert s.pool_acquire_timeout_s == 5.0
    assert s.pool_min_size == 1
    assert s.pool_max_web == 10
    assert s.pool_max_admin == 3


@pytest.mark.parametrize("val", [0.9, 0.0, -1.0, 60.1, 100.0])
def test_reject_out_of_bound_pool_open_timeout(val: float):
    """pool_open_timeout_s debe estar en [1.0, 60.0]."""
    with pytest.raises(ValidationError):
        Settings(**_valid_settings_dict(pool_open_timeout_s=val))


@pytest.mark.parametrize("val", [-1, 6, 10])
def test_reject_out_of_bound_pool_open_retries(val: int):
    """pool_open_retries debe estar en [0, 5]."""
    with pytest.raises(ValidationError):
        Settings(**_valid_settings_dict(pool_open_retries=val))


@pytest.mark.parametrize("val", [0.4, 0.0, -0.5, 30.1, 50.0])
def test_reject_out_of_bound_pool_acquire_timeout(val: float):
    """pool_acquire_timeout_s debe estar en [0.5, 30.0]."""
    with pytest.raises(ValidationError):
        Settings(**_valid_settings_dict(pool_acquire_timeout_s=val))


def test_cross_validation_pool_min_size_exceeds_admin_max():
    """pool_min_size no puede ser mayor que min(pool_max_web, pool_max_admin)."""
    with pytest.raises(ValidationError) as exc_info:
        Settings(**_valid_settings_dict(
            pool_min_size=4,
            pool_max_web=10,
            pool_max_admin=3,
        ))
    assert "pool_min_size" in str(exc_info.value)


def test_cross_validation_pool_min_size_exceeds_web_max():
    """pool_min_size no puede ser mayor que min(pool_max_web, pool_max_admin)."""
    with pytest.raises(ValidationError) as exc_info:
        Settings(**_valid_settings_dict(
            pool_min_size=5,
            pool_max_web=4,
            pool_max_admin=6,
        ))
    assert "pool_min_size" in str(exc_info.value)


def test_valid_pool_sizes_boundary():
    """pool_min_size igual a min(pool_max_web, pool_max_admin) es válido."""
    s = Settings(**_valid_settings_dict(
        pool_min_size=3,
        pool_max_web=10,
        pool_max_admin=3,
    ))
    assert s.pool_min_size == 3


def test_docker_host_replacement_when_db_host_is_db(monkeypatch):
    """En entorno Docker (ZAVEN_DB_HOST=db), localhost/127.0.0.1 se reemplaza por db."""
    monkeypatch.setenv("ZAVEN_DB_HOST", "db")
    s = Settings(**_valid_settings_dict(
        env="dev",
        database_url_web="postgresql://api_public:secret@localhost:5432/zaven",
        database_url_admin="postgresql://api_admin:secret@127.0.0.1:5432/zaven",
    ))
    assert s.database_url_web == "postgresql://api_public:secret@db:5432/zaven"
    assert s.database_url_admin == "postgresql://api_admin:secret@db:5432/zaven"


def test_local_host_preserved_outside_docker(monkeypatch):
    """Fuera de Docker (sin ZAVEN_DB_HOST=db ni /.dockerenv), localhost se preserva."""
    monkeypatch.delenv("ZAVEN_DB_HOST", raising=False)
    s = Settings(**_valid_settings_dict(
        env="dev",
        database_url_web="postgresql://api_public:secret@localhost:5432/zaven",
        database_url_admin="postgresql://api_admin:secret@127.0.0.1:5432/zaven",
    ))
    assert s.database_url_web == "postgresql://api_public:secret@localhost:5432/zaven"
    assert s.database_url_admin == "postgresql://api_admin:secret@127.0.0.1:5432/zaven"

