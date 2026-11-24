"""Enrutador público de solo lectura (/v1/pages) para las páginas dinámicas del Storefront
(034-storefront-pages-cms).

Opera bajo el rol PostgreSQL zaven_web (REPEATABLE READ, READ ONLY) consultando
exclusivamente la vista de barrera de seguridad zaven.v_public_storefront_pages.
Nunca expone borradores ni identificadores internos.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, Request, Response

from ...db import Database
from ...schemas_pages import PublicStorefrontPageOut, PublicStorefrontPagesOut
from ...services import pages_service

router = APIRouter(prefix="/v1/pages", tags=["Storefront Público"])


def db_dep(request: Request) -> Database:
    return request.app.state.db


@router.get(
    "",
    response_model=PublicStorefrontPagesOut,
    summary="Contenido publicado de las 5 páginas administrables y teléfono oficial de WhatsApp",
)
async def get_all_public_pages(
    response: Response,
    db: Database = Depends(db_dep),
) -> PublicStorefrontPagesOut:
    response.headers["Cache-Control"] = "public, max-age=60, s-maxage=300"
    async with db.web() as conn:
        return await pages_service.get_public_pages(conn)


@router.get(
    "/{page_key}",
    response_model=PublicStorefrontPageOut,
    summary="Contenido publicado de una página específica y teléfono oficial de WhatsApp",
)
async def get_public_page(
    page_key: str,
    response: Response,
    db: Database = Depends(db_dep),
) -> PublicStorefrontPageOut:
    response.headers["Cache-Control"] = "public, max-age=60, s-maxage=300"
    async with db.web() as conn:
        return await pages_service.get_public_page(conn, page_key)
