"""Pools de conexión. Cada pool usa un usuario de base de datos con mínimo privilegio.

Las transacciones se manejan con `async with`, NO con dependencias con yield: las
restricciones diferidas de publicación se validan al COMMIT y un error ahí debe
poder convertirse en una respuesta HTTP (con yield, el cierre ocurre tras enviar la respuesta).
"""
from __future__ import annotations

import asyncio
import contextlib
import logging
from typing import AsyncIterator

import psycopg
from psycopg.rows import dict_row
from psycopg_pool import AsyncConnectionPool, PoolTimeout

from .config import Settings

log = logging.getLogger("zaven.api.db")


class Database:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.web_pool = self._make_pool(settings.database_url_web, settings.pool_max_web)
        self.admin_pool = self._make_pool(settings.database_url_admin, settings.pool_max_admin)

    def _make_pool(self, url: str, max_size: int) -> AsyncConnectionPool:
        opts = (
            f"-c statement_timeout={self.settings.statement_timeout_ms} "
            f"-c idle_in_transaction_session_timeout={self.settings.idle_in_tx_timeout_ms} "
            "-c lock_timeout=3000"
        )
        return AsyncConnectionPool(
            url,
            min_size=min(self.settings.pool_min_size, max_size),
            max_size=max_size,
            timeout=self.settings.pool_acquire_timeout_s,
            kwargs={"row_factory": dict_row, "options": opts, "application_name": "zaven-api"},
            open=False,
        )

    @staticmethod
    def _is_pool_closed(pool: AsyncConnectionPool) -> bool:
        return (
            isinstance(pool, AsyncConnectionPool)
            and getattr(pool, "_opened", False) is True
        )

    async def _safe_close_pool(self, pool: AsyncConnectionPool) -> None:
        try:
            if hasattr(pool, "close"):
                try:
                    await pool.close(timeout=2.0)
                except TypeError:
                    await pool.close()
        except Exception as exc:
            log.warning("Excepción tolerada al cerrar pool: %s", exc)

    async def open(self) -> None:
        attempts = 1 + self.settings.pool_open_retries
        try:
            for attempt in range(1, attempts + 1):
                try:
                    if self._is_pool_closed(self.web_pool):
                        self.web_pool = self._make_pool(self.settings.database_url_web, self.settings.pool_max_web)
                    await self.web_pool.open(wait=True, timeout=self.settings.pool_open_timeout_s)
                    try:
                        if self._is_pool_closed(self.admin_pool):
                            self.admin_pool = self._make_pool(self.settings.database_url_admin, self.settings.pool_max_admin)
                        await self.admin_pool.open(wait=True, timeout=self.settings.pool_open_timeout_s)
                        log.info(
                            "Pools de conexión a PostgreSQL abiertos satisfactoriamente (intento %s/%s).",
                            attempt,
                            attempts,
                        )
                        return
                    except Exception:
                        # Limpieza inmediata de web_pool ante fallo asimétrico en admin_pool (FR-001)
                        await self._safe_close_pool(self.web_pool)
                        raise
                except (PoolTimeout, psycopg.OperationalError, Exception) as exc:
                    if attempt < attempts:
                        delay = 1.0 * (2 ** (attempt - 1))
                        log.warning(
                            "Fallo transitorio al conectar con PostgreSQL (intento %s/%s): %s. Reintentando en %.1fs...",
                            attempt,
                            attempts,
                            exc,
                            delay,
                        )
                        await asyncio.sleep(delay)
                    else:
                        log.error(
                            "Agotados todos los intentos de conexión (%s/%s) con PostgreSQL: %s.",
                            attempt,
                            attempts,
                            exc,
                        )
                        raise
        except asyncio.CancelledError:
            log.info("Apertura de pools de PostgreSQL cancelada por señal; cerrando pools de inmediato.")
            await self.close()
            raise

    async def close(self) -> None:
        # Cierre idempotente y ordenado con timeout de 2.0s por pool (FR-004)
        await asyncio.gather(
            self._safe_close_pool(self.web_pool),
            self._safe_close_pool(self.admin_pool),
            return_exceptions=True,
        )

    @contextlib.asynccontextmanager
    async def web(self, *, read_only: bool = True) -> AsyncIterator[psycopg.AsyncConnection]:
        """Conexión del rol zaven_web. Lectura: instantánea coherente (REPEATABLE READ, READ ONLY)."""
        async with self.web_pool.connection() as conn:
            if read_only:
                await conn.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
            yield conn

    @contextlib.asynccontextmanager
    async def admin(self, actor: str) -> AsyncIterator[psycopg.AsyncConnection]:
        """Conexión del rol zaven_admin. El actor llega a la bitácora vía zaven.actor (solo esta transacción)."""
        async with self.admin_pool.connection() as conn:
            await conn.execute("SELECT set_config('zaven.actor', %s, true)", (actor,))
            yield conn

    async def ping(self) -> bool:
        if getattr(self.web_pool, "closed", False) or getattr(self.admin_pool, "closed", False):
            return False
        for pool in (self.web_pool, self.admin_pool):
            async with pool.connection() as conn:
                await conn.execute("SELECT 1")
        return True
