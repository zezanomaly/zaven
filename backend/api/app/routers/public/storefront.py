"""Endpoint público para consumo del contenido dinámico del Storefront.
Usa el rol zaven_web y la vista zaven.v_public_storefront_settings.
Cabeceras HTTP de caché: Cache-Control: public, max-age=60, s-maxage=300
"""
from __future__ import annotations

import logging
from typing import Any

from fastapi import APIRouter, Depends, Request, Response

from ...db import Database
from ...schemas_public import PublicStorefrontContentOut
from ...services import storefront_service

log = logging.getLogger("zaven.public.storefront")

router = APIRouter(prefix="/v1/storefront", tags=["Storefront Público"])


def db_dep(request: Request) -> Database:
    return request.app.state.db


@router.get("", response_model=PublicStorefrontContentOut, summary="Contenido dinámico publicado para el Storefront")
async def get_public_content(
    response: Response,
    db: Database = Depends(db_dep),
) -> Any:
    response.headers["Cache-Control"] = "public, max-age=60, s-maxage=300"
    async with db.web() as conn:
        return await storefront_service.get_public_storefront_content(conn)
