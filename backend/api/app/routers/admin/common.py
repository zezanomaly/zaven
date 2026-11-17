from __future__ import annotations

from typing import Annotated, Any

from fastapi import Depends, Query, Request

from ...db import Database
from ...errors import ApiError
from ...sqlutil import fetch_one


def db_dep(request: Request) -> Database:
    return request.app.state.db


Limit = Annotated[int, Query(ge=1, le=200)]
Offset = Annotated[int, Query(ge=0)]


async def lookup_id(conn: Any, table: str, col: str, value: Any, what: str) -> int:
    """Resuelve un código/slug a su id. table y col son constantes del código, no de la entrada."""
    from psycopg import sql
    q = sql.SQL("SELECT id FROM zaven.{} WHERE {} = %s").format(sql.Identifier(table), sql.Identifier(col))
    row = await fetch_one(conn, q, [value])
    if not row:
        raise ApiError(422, "unknown_reference", f"No existe {what}: {value}.")
    return row["id"]


def not_found(what: str) -> ApiError:
    return ApiError(404, "not_found", f"{what} no encontrado.")
