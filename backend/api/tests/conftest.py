"""Fixtures compartidos para pruebas de ciclo de vida, configuración y resiliencia."""
from __future__ import annotations

import asyncio
from typing import Any, AsyncGenerator, Callable
from unittest.mock import AsyncMock, patch

import pytest
from psycopg_pool import PoolTimeout

from app.config import Settings
from app.db import Database


@pytest.fixture
def base_test_settings() -> Settings:
    """Configuración base para pruebas de base de datos sin llamadas externas."""
    return Settings(
        env="test",
        database_url_web="postgresql://api_public:secret@localhost:5432/zaven",
        database_url_admin="postgresql://api_admin:secret@localhost:5432/zaven",
        pool_min_size=1,
        pool_max_web=5,
        pool_max_admin=2,
        pool_open_timeout_s=1.0,
        pool_open_retries=2,
        pool_acquire_timeout_s=1.0,
        consent_policy_version="v1.0",
        confirmation_ttl_hours=48,
    )


@pytest.fixture
def mock_transient_pool_failure():
    """Generador de factory para simular fallos transitorios seguidos de éxito."""
    def _create_mock(fail_count: int = 2, exception_cls: type[Exception] = PoolTimeout):
        attempts = 0

        async def _mock_open(*args: Any, **kwargs: Any) -> None:
            nonlocal attempts
            attempts += 1
            if attempts <= fail_count:
                raise exception_cls(f"Error de conexión simulado (intento {attempts})")
            return None

        return _mock_open, lambda: attempts

    return _create_mock
