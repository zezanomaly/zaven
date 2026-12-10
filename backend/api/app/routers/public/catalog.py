"""Catálogo público. Solo lee vistas v_public_* con el rol zaven_web (sin acceso a tablas)."""
from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query, Request, Response

from ...config import Settings, get_settings
from ...db import Database
from ...errors import ApiError
from ...schemas_public import (CollectionOut, MediaOut, ProductCardOut, ProductDetailOut, SizeChartOut,
                               SizeRowOut, VariantOut, SLUG)
from ...sqlutil import fetch_all, fetch_one

router = APIRouter(prefix="/v1", tags=["Catálogo público"])


def db_dep(request: Request) -> Database:
    return request.app.state.db


def settings_dep(request: Request) -> Settings:
    return getattr(request.app.state, "settings", None) or get_settings()


def build_cloudinary_url(
    storage_key: str | None,
    cloud_name: str | None = None,
    width: int | None = None,
    settings: Settings | None = None,
) -> str | None:
    """Construye la URL canónica y segura hacia Cloudinary o endpoint local con f_auto,q_auto y límites opcionales de ancho."""
    if not storage_key:
        return None
    key = storage_key.strip()
    if not key:
        return None
    if key.startswith("/") or key.startswith("data:"):
        return key
    if key.startswith("http://") or key.startswith("https://"):
        return key

    clean_key = key.lstrip("/")

    # 1. Si existe físicamente en el disco local en uploads_dir (o bundled_uploads_dir), servir desde endpoint local
    if settings:
        try:
            bundled = getattr(settings, "bundled_uploads_dir", None)
            if (settings.uploads_dir / clean_key).is_file() or (
                bundled is not None and (bundled / clean_key).is_file()
            ):
                base = settings.api_media_base_url.rstrip("/")
                return f"{base}/media/{clean_key}"
        except Exception:
            pass

    # 2. Si Cloudinary está configurado con credenciales activas
    if settings and settings.is_cloudinary_configured:
        resolved_cloud = settings.cloudinary_cloud_name
        transforms = f"f_auto,q_auto,w_{width},c_limit" if width else "f_auto,q_auto"
        return f"https://res.cloudinary.com/{resolved_cloud}/image/upload/{transforms}/{clean_key}"

    # 3. En ejecución real sin archivo en disco ni Cloudinary configurado, no fabricar URLs rotas de mock
    if settings is not None and settings.env != "test":
        return None

    # 4. Fallback canónico para pruebas unitarias sin archivos en disco
    resolved_cloud = (cloud_name or (settings.cloudinary_cloud_name if settings else "")).strip() or "zaven_cloudinary"
    if width:
        transforms = f"f_auto,q_auto,w_{width},c_limit"
    else:
        transforms = "f_auto,q_auto"
    return f"https://res.cloudinary.com/{resolved_cloud}/image/upload/{transforms}/{clean_key}"


def cache(request: Request, response: Response) -> None:
    """El catálogo cambia poco: se permite caché corta en CDN/navegador (disponibilidad puede tardar hasta N s)."""
    response.headers["Cache-Control"] = f"public, max-age={request.app.state.settings.public_cache_seconds}"


COLLECTION_COLS = ("slug, name, description, launch_at, launch_phase, cover_storage_key, cover_alt_text, "
                   "cover_mobile_storage_key, cover_mobile_alt_text")
CARD_COLS = ("slug, code, name, concept_summary, price_cop, collection_slug, collection_name, fit_type_code, "
             "cover_storage_key, cover_alt_text, availability_status, available_sizes, colors")


@router.get("/collections", response_model=list[CollectionOut], dependencies=[Depends(cache)])
async def list_collections(db: Database = Depends(db_dep), settings: Settings = Depends(settings_dep)):
    """Colecciones publicadas (en vivo y próximas), la más reciente primero. Las próximas solo son anuncio."""
    async with db.web() as conn:
        rows = await fetch_all(conn, f"SELECT {COLLECTION_COLS} FROM zaven.v_public_collections ORDER BY launch_at DESC, name")
        return [
            CollectionOut(
                **r,
                cover_public_url=build_cloudinary_url(r.get("cover_storage_key"), settings.cloudinary_cloud_name, settings=settings),
                cover_mobile_public_url=build_cloudinary_url(r.get("cover_mobile_storage_key"), settings.cloudinary_cloud_name, settings=settings),
            )
            for r in rows
        ]


Slug = Annotated[str, Path(pattern=SLUG, max_length=80)]


@router.get("/collections/{slug}/products", response_model=list[ProductCardOut], dependencies=[Depends(cache)])
async def products_of_collection(slug: Slug, db: Database = Depends(db_dep), settings: Settings = Depends(settings_dep)):
    """Piezas de una colección EN VIVO. Una colección próxima no expone piezas (404 si no existe o no está publicada)."""
    async with db.web() as conn:
        exists = await fetch_one(conn, "SELECT 1 AS ok FROM zaven.v_public_collections WHERE slug = %s", [slug])
        if not exists:
            raise ApiError(404, "collection_not_found", "Colección no encontrada.")
        rows = await fetch_all(
            conn,
            f"SELECT {CARD_COLS} FROM zaven.v_public_products WHERE collection_slug = %s ORDER BY sort_order, name",
            [slug],
        )
        return [
            ProductCardOut(
                **r,
                cover_public_url=build_cloudinary_url(r.get("cover_storage_key"), settings.cloudinary_cloud_name, settings=settings),
            )
            for r in rows
        ]


@router.get("/products", response_model=list[ProductCardOut], dependencies=[Depends(cache)])
async def search_products(
    q: Annotated[str | None, Query(max_length=80, description="Texto en el nombre, sin distinguir tildes ni mayúsculas.")] = None,
    collection: Annotated[str | None, Query(pattern=SLUG, max_length=80)] = None,
    size: Annotated[str | None, Query(pattern=r"^[A-Z0-9]{1,4}$", description="Talla DISPONIBLE (p. ej. M).")] = None,
    fit: Annotated[str | None, Query(pattern=r"^[a-z][a-z0-9_]*$", max_length=40)] = None,
    min_price: Annotated[int | None, Query(ge=0)] = None,
    max_price: Annotated[int | None, Query(ge=0)] = None,
    only_available: bool = False,
    db: Database = Depends(db_dep),
    settings: Settings = Depends(settings_dep),
):
    """Catálogo con filtros opcionales (consulta Q06).

    La búsqueda de texto ignora tildes y mayúsculas sin depender de la configuración regional de la base
    (con la colación 'C', lower() no convierte 'Ó'; por eso se normalizan las tildes ANTES de pasar a minúsculas)
    y trata el texto como literal (sin comodines LIKE).
    """
    q = q.strip() if q else None
    async with db.web() as conn:
        rows = await fetch_all(
            conn,
            f"""SELECT {CARD_COLS}
                  FROM zaven.v_public_products p
                 WHERE (%(q)s::text IS NULL
                        OR strpos(lower(translate(p.name, 'ÁÉÍÓÚÜáéíóúü', 'AEIOUUaeiouu')),
                                  lower(translate(%(q)s, 'ÁÉÍÓÚÜáéíóúü', 'AEIOUUaeiouu'))) > 0)
                   AND (%(collection)s::text IS NULL OR p.collection_slug = %(collection)s)
                   AND (%(size)s::text IS NULL OR %(size)s = ANY (p.available_sizes))
                   AND (%(fit)s::text IS NULL OR p.fit_type_code = %(fit)s)
                   AND (%(min_price)s::bigint IS NULL OR p.price_cop >= %(min_price)s)
                   AND (%(max_price)s::bigint IS NULL OR p.price_cop <= %(max_price)s)
                   AND (NOT %(only_available)s::boolean OR p.availability_status <> 'sold_out')
                 ORDER BY p.collection_slug, p.name
                 LIMIT 200""",
            {"q": q or None, "collection": collection, "size": size, "fit": fit, "min_price": min_price,
             "max_price": max_price, "only_available": only_available},
        )
        return [
            ProductCardOut(
                **r,
                cover_public_url=build_cloudinary_url(r.get("cover_storage_key"), settings.cloudinary_cloud_name, settings=settings),
            )
            for r in rows
        ]


@router.get("/products/{slug}", response_model=ProductDetailOut, dependencies=[Depends(cache)])
async def product_detail(slug: Slug, db: Database = Depends(db_dep), settings: Settings = Depends(settings_dep)):
    """Ficha completa: datos, variantes con disponibilidad, imágenes y guía de tallas (consultas Q03 a Q05)."""
    async with db.web() as conn:  # una sola instantánea coherente (REPEATABLE READ)
        product = await fetch_one(
            conn,
            f"""SELECT {CARD_COLS}, description, print_technique_code, print_technique_name, fit_type_name,
                       print_placement, fabric_composition, fabric_weight_gsm, care_instructions
                  FROM zaven.v_public_products WHERE slug = %s""",
            [slug],
        )
        if not product:
            raise ApiError(404, "product_not_found", "Pieza no encontrada.")
        variants = await fetch_all(
            conn,
            """SELECT sku, size_code, size_label, color_code, color_name, hex_code, availability_status
                 FROM zaven.v_public_variants WHERE product_slug = %s ORDER BY color_name, size_sort_order""",
            [slug],
        )
        media = await fetch_all(
            conn,
            """SELECT role, position, color_code, storage_key, mime_type, width_px, height_px, alt_text, is_decorative
                 FROM zaven.v_public_product_media WHERE product_slug = %s
                ORDER BY CASE role WHEN 'cover' THEN 0 WHEN 'gallery' THEN 1 ELSE 2 END, position""",
            [slug],
        )
        chart_rows = await fetch_all(
            conn,
            """SELECT size_chart_name, tolerance_cm, size_code, size_label, width_cm, length_cm
                 FROM zaven.v_public_size_chart WHERE product_slug = %s ORDER BY size_sort_order""",
            [slug],
        )
    chart = None
    if chart_rows:
        chart = SizeChartOut(
            name=chart_rows[0]["size_chart_name"], tolerance_cm=chart_rows[0]["tolerance_cm"],
            rows=[SizeRowOut(**{k: r[k] for k in ("size_code", "size_label", "width_cm", "length_cm")}) for r in chart_rows],
        )

    cover_key = product.get("cover_storage_key")
    cover_public_url = build_cloudinary_url(cover_key, settings.cloudinary_cloud_name, settings=settings)

    formatted_media = [
        MediaOut(
            **m,
            public_url=build_cloudinary_url(m.get("storage_key"), settings.cloudinary_cloud_name, settings=settings) or "",
        )
        for m in media
    ]

    return ProductDetailOut(
        **product,
        cover_public_url=cover_public_url,
        variants=[VariantOut(**v) for v in variants],
        media=formatted_media,
        size_chart=chart,
    )
