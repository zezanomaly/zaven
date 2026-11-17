"""Pruebas de ciclo de vida del pool de conexiones PostgreSQL (Database.open, close, resiliencia)."""
from __future__ import annotations

import asyncio
from unittest.mock import AsyncMock, patch

import pytest
from psycopg_pool import PoolTimeout

from app.config import Settings
from app.db import Database


@pytest.fixture
def lifecycle_settings() -> Settings:
    return Settings(
        env="dev",
        database_url_web="postgresql://api_public:secret@localhost:5432/zaven",
        database_url_admin="postgresql://api_admin:secret@localhost:5432/zaven",
        pool_min_size=1,
        pool_max_web=5,
        pool_max_admin=2,
        pool_open_timeout_s=2.0,
        pool_open_retries=2,
        pool_acquire_timeout_s=1.0,
        consent_policy_version="v1.0",
        confirmation_ttl_hours=48,
    )


@pytest.fixture
def prod_lifecycle_settings() -> Settings:
    return Settings(
        env="prod",
        database_url_web="postgresql://api_public:secret_pass@localhost:5432/zaven",
        database_url_admin="postgresql://api_admin:secret_pass@localhost:5432/zaven",
        pool_min_size=1,
        pool_max_web=5,
        pool_max_admin=2,
        pool_open_timeout_s=1.0,
        pool_open_retries=1,
        pool_acquire_timeout_s=1.0,
        consent_policy_version="v1.0",
        confirmation_ttl_hours=48,
        google_client_id="prod_google_id",
        google_client_secret="prod_google_secret",
        session_secret="super_secret_session_key_32_characters_minimum",
        admin_allowed_emails="admin@zaven.co",
        allow_legacy_api_key=False,
        mail_backend="smtp",
        smtp_host="smtp.zaven.co",
        cloudinary_cloud_name="prod_cloud",
        cloudinary_api_key="prod_key",
        cloudinary_api_secret="prod_secret",
    )


@pytest.mark.asyncio
async def test_db_open_succeeds_after_transient_failures(lifecycle_settings: Settings):
    """T006 [US1]: Database.open() reintenta con backoff exponencial y absorbe cold start transitorio."""
    db = Database(lifecycle_settings)

    attempts_web = 0
    attempts_admin = 0

    async def mock_web_open(*args, **kwargs):
        nonlocal attempts_web
        attempts_web += 1
        if attempts_web == 1:
            raise PoolTimeout("Cold start: timeout de conexión inicial web")
        return None

    async def mock_admin_open(*args, **kwargs):
        nonlocal attempts_admin
        attempts_admin += 1
        if attempts_admin == 1:
            raise PoolTimeout("Cold start: timeout de conexión inicial admin")
        return None

    db.web_pool.open = AsyncMock(side_effect=mock_web_open)
    db.admin_pool.open = AsyncMock(side_effect=mock_admin_open)
    db.web_pool.close = AsyncMock()
    db.admin_pool.close = AsyncMock()

    with patch("asyncio.sleep", new_callable=AsyncMock) as mock_sleep:
        await db.open()

        # Al fallar web en intento 1 y admin en intento 2, se ejecutan reintentos con 1.0s y 2.0s
        assert mock_sleep.await_count == 2
        assert mock_sleep.await_args_list[0].args == (1.0,)
        assert mock_sleep.await_args_list[1].args == (2.0,)
        assert attempts_web >= 2
        assert attempts_admin >= 2


@pytest.mark.asyncio
async def test_db_open_asymmetric_failure_cleans_up_sibling_pool(lifecycle_settings: Settings):
    """T007 [US1]: Si admin_pool falla tras abrir web_pool, se aborta y se cierra web_pool de inmediato."""
    settings = lifecycle_settings.model_copy(update={"pool_open_retries": 0})  # Sin reintentos adicionales para verificar fallo directo
    db = Database(settings)

    db.web_pool.open = AsyncMock(return_value=None)
    db.admin_pool.open = AsyncMock(side_effect=PoolTimeout("Admin pool falló al conectar"))
    db.web_pool.close = AsyncMock()
    db.admin_pool.close = AsyncMock()

    with pytest.raises(PoolTimeout, match="Admin pool falló al conectar"):
        await db.open()

    # web_pool debe haber sido cerrado para no dejar sockets o workers huérfanos
    db.web_pool.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_db_open_exhausts_retries_and_raises(lifecycle_settings: Settings):
    """T006 [US1]: Si se agotan todos los reintentos (1 + 2 = 3 intentos), lanza la excepción."""
    db = Database(lifecycle_settings)

    db.web_pool.open = AsyncMock(side_effect=PoolTimeout("PostgreSQL inalcanzable"))
    db.web_pool.close = AsyncMock()
    db.admin_pool.close = AsyncMock()

    with patch("asyncio.sleep", new_callable=AsyncMock) as mock_sleep:
        with pytest.raises(PoolTimeout, match="PostgreSQL inalcanzable"):
            await db.open()

        assert db.web_pool.open.call_count == 3
        # Esperas exponenciales: 1.0s tras intento 1, 2.0s tras intento 2
        assert mock_sleep.await_count == 2
        assert mock_sleep.await_args_list[0].args == (1.0,)
        assert mock_sleep.await_args_list[1].args == (2.0,)


@pytest.mark.asyncio
async def test_fail_fast_in_prod_re_raises_fatal_exception(prod_lifecycle_settings: Settings):
    """T013 [US2]: En producción, fallo irrecuperable de DB debe relanzar excepción impidiendo arranque."""
    from app.main import create_app
    app = create_app(prod_lifecycle_settings)

    with patch.object(Database, "open", new_callable=AsyncMock) as mock_open:
        mock_open.side_effect = PoolTimeout("postgresql://api_public:secret_pass@localhost:5432: connection failed")
        with pytest.raises(PoolTimeout):
            async with app.router.lifespan_context(app):
                pass


@pytest.mark.asyncio
async def test_degraded_mode_in_dev_absorbs_and_sanitizes_credentials(lifecycle_settings: Settings, caplog):
    """T014 [US2]: En desarrollo, fallo de DB degrada ordenadamente y censura credenciales en logs."""
    from app.main import create_app
    import logging

    settings = lifecycle_settings.model_copy(
        update={"database_url_web": "postgresql://api_public:my_super_secret_password@localhost:5432/zaven"}
    )
    app = create_app(settings)

    with patch.object(Database, "open", new_callable=AsyncMock) as mock_open:
        mock_open.side_effect = PoolTimeout("postgresql://api_public:my_super_secret_password@localhost:5432: failed")
        with caplog.at_level(logging.WARNING):
            async with app.router.lifespan_context(app):
                assert app.state.degraded is True

        assert "my_super_secret_password" not in caplog.text
        assert ":***@" in caplog.text


@pytest.mark.asyncio
async def test_shutdown_without_worker_warnings(lifecycle_settings: Settings, caplog):
    """T018 / T029 (Escenario 3): Cierre de Database en modo degradado sin advertencias de workers atascados (SC-003)."""
    import logging
    import time

    db = Database(lifecycle_settings)
    start_time = time.perf_counter()

    with caplog.at_level(logging.WARNING):
        await db.close()

    elapsed = time.perf_counter() - start_time
    # Debe completarse en menos de 2.0 segundos (SC-003)
    assert elapsed < 2.0
    # Cero ocurrencias de advertencias de tareas o workers no detenidos
    assert "couldn't stop task" not in caplog.text


@pytest.mark.asyncio
async def test_clean_shutdown_with_unopened_or_partial_pools(lifecycle_settings: Settings):
    """T018 [US3]: Database.close() es idempotente y limpia pools no abiertos o parcialmente inicializados en < 2.0s."""
    db = Database(lifecycle_settings)
    # Pools nunca abiertos:
    await db.close()

    # Ahora un pool mock abierto y otro mock no abierto:
    db.web_pool.close = AsyncMock()
    db.admin_pool.close = AsyncMock()
    await db.close()

    db.web_pool.close.assert_awaited_once_with(timeout=2.0)
    db.admin_pool.close.assert_awaited_once_with(timeout=2.0)


@pytest.mark.asyncio
async def test_abrupt_shutdown_cancelled_error_during_retries(lifecycle_settings: Settings):
    """T019 [US3]: Interrupción abrupta (SIGINT/SIGTERM/CancelledError) cancela de inmediato y limpia los pools."""
    db = Database(lifecycle_settings)
    db.web_pool.open = AsyncMock(side_effect=PoolTimeout("Transitorio"))
    db.web_pool.close = AsyncMock()
    db.admin_pool.close = AsyncMock()

    # Simulamos que durante el sleep del retry llega una señal de cancelación
    async def cancelling_sleep(delay: float):
        raise asyncio.CancelledError("Cancelación por SIGINT/SIGTERM")

    with patch("asyncio.sleep", side_effect=cancelling_sleep):
        with pytest.raises(asyncio.CancelledError):
            await db.open()

    # Se debió invocar close() para no dejar sockets o workers huérfanos
    db.web_pool.close.assert_awaited()
    db.admin_pool.close.assert_awaited()

