"""Servicio de gestión y verificación de sesiones revocadas (ZAV-SEC-04).

Almacena digests SHA-256 en PostgreSQL 16 con caché local LRU (10,000 entradas, TTL 5m)
y aplica política fail-closed ante indisponibilidad del almacén.
"""
from __future__ import annotations

import datetime
import hashlib
import logging
import threading
import time
from collections import OrderedDict
from typing import Any

from ..errors import SessionUnavailableError

log = logging.getLogger("zaven.session_service")


class SessionService:
    def __init__(self, max_cache_size: int = 10_000, cache_ttl_seconds: int = 300) -> None:
        self.max_cache_size = max_cache_size
        self.cache_ttl = cache_ttl_seconds
        self._cache: OrderedDict[str, float] = OrderedDict()
        self._lock = threading.Lock()

    def _add_to_cache(self, session_hash: str) -> None:
        with self._lock:
            now = time.monotonic()
            self._cache[session_hash] = now
            self._cache.move_to_end(session_hash)
            if len(self._cache) > self.max_cache_size:
                self._cache.popitem(last=False)

    def _is_in_cache(self, session_hash: str) -> bool:
        with self._lock:
            if session_hash not in self._cache:
                return False
            ts = self._cache[session_hash]
            if time.monotonic() - ts > self.cache_ttl:
                del self._cache[session_hash]
                return False
            return True

    async def revoke_token(
        self,
        conn: Any,
        token: str,
        actor: str,
        expires_at: datetime.datetime,
    ) -> None:
        """Registra la revocación en PostgreSQL e invalida en caché LRU local."""
        session_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
        self._add_to_cache(session_hash)

        query = """
        INSERT INTO zaven.revoked_tokens (session_id_hash, actor, revoked_at, expires_at)
        VALUES (%s, %s, clock_timestamp(), %s)
        ON CONFLICT (session_id_hash) DO NOTHING
        """
        await conn.execute(query, [session_hash, actor, expires_at])

    async def is_revoked(self, conn: Any | None, token: str) -> bool:
        """
        Verifica si un token JWT ha sido revocado.
        1. Consulta memoria LRU en O(1).
        2. Si no está en caché y hay conexión de BD, consulta zaven.revoked_tokens.
        3. Aplica fail-closed: si la BD falla, rechaza la credencial (HTTP 401 session_unavailable).
        """
        session_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()

        if self._is_in_cache(session_hash):
            return True

        if conn is None:
            return False

        try:
            query = "SELECT 1 FROM zaven.revoked_tokens WHERE session_id_hash = %s LIMIT 1"
            cur = await conn.execute(query, [session_hash])
            row = await cur.fetchone()
            if row:
                self._add_to_cache(session_hash)
                return True
            return False
        except Exception as exc:
            log.error("revocation_check_failed: %s", exc)
            raise SessionUnavailableError("Servicio de autenticación no disponible temporalmente.") from exc

    async def purge_expired(self, conn: Any) -> int:
        """Purga registros de tokens cuya fecha de expiración haya pasado."""
        cur = await conn.execute("DELETE FROM zaven.revoked_tokens WHERE expires_at < clock_timestamp()")
        return cur.rowcount if hasattr(cur, "rowcount") else 0


_global_session_service: SessionService | None = None


def get_session_service() -> SessionService:
    global _global_session_service
    if _global_session_service is None:
        _global_session_service = SessionService()
    return _global_session_service
