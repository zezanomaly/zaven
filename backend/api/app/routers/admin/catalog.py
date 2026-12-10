"""Administración del catálogo. Las reglas (publicación, SKU, portada única...) las impone la base de datos."""
from __future__ import annotations

import hashlib
import logging
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, Request, Response, UploadFile

from ...config import Settings
from ...db import Database
from ...errors import ApiError
from ...schemas_admin import (
    AdminColorOut,
    AdminCollectionOut,
    AdminSizeChartOut,
    ColorCreate,
    ColorPatch,
    CollectionCreate,
    CollectionPatch,
    In,
    InventoryRowOut,
    MeasurementOut,
    MeasurementsPut,
    MediaAssetCreate,
    MediaAssetOut,
    MediaUploadOut,
    NamedRefCreate,
    NamedRefOut,
    ProductCreate,
    ProductMediaCreate,
    ProductMediaOut,
    ProductOut,
    ProductPatch,
    ReferenceItemCreate,
    ReferenceItemPatch,
    ReferenceItemOut,
    ReferenceOut,
    SizeChartCreate,
    VariantCreate,
    VariantPatch,
)
from ...errors import ApiError, UnsupportedMediaTypeError
from ...media_security import detect_mime_type, sanitize_svg
from ...ratelimit import client_ip, enforce
from ...security import Actor, get_settings_dep, require_admin
from ...services.cloudinary_service import CloudinaryService, MediaAssetRead
from ...services import catalog_service
from ...services.catalog_service import (
    MEDIA_SELECT,
    PRODUCT_SELECT,
    VARIANT_SELECT,
    _chart,
    _product,
    _resolve_product_refs,
    _set_verified,
    _upsert_measurements,
)
from .common import Limit, Offset, db_dep, not_found

router = APIRouter(tags=["Admin · Catálogo"])

ALLOWED_MIMES = frozenset({"image/webp", "image/avif", "image/jpeg", "image/png", "image/svg+xml"})
MAX_FILE_BYTES = 10_485_760  # 10 MB exactos

# ------------------------------------------------------------------ referencias


@router.get("/reference", response_model=ReferenceOut, summary="Tallas, colores, cortes y técnicas")
async def reference(db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        return await catalog_service.get_reference_data(conn)


@router.get("/reference/{catalog}", response_model=list[ReferenceItemOut], summary="Listar opciones de catálogo de referencia")
async def list_reference_catalog(
    catalog: str,
    is_active: bool | None = None,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
):
    async with db.admin(actor.audit_name) as conn:
        return await catalog_service.list_reference_items(conn, catalog, is_active=is_active)


@router.post("/reference/{catalog}", response_model=ReferenceItemOut, status_code=201, summary="Crear opción en catálogo de referencia")
async def create_reference_catalog_item(
    catalog: str,
    payload: ReferenceItemCreate,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
):
    async with db.admin(actor.audit_name) as conn:
        return await catalog_service.create_reference_item(conn, catalog, payload.model_dump(exclude_unset=True))


@router.patch("/reference/{catalog}/{id}", response_model=ReferenceItemOut, summary="Actualizar opción en catálogo de referencia")
async def patch_reference_catalog_item(
    catalog: str,
    id: int,
    payload: ReferenceItemPatch,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
):
    async with db.admin(actor.audit_name) as conn:
        return await catalog_service.patch_reference_item(conn, catalog, id, payload.model_dump(exclude_unset=True))


@router.get("/colors", response_model=list[AdminColorOut], summary="Listado de colores del catálogo")
async def list_colors(
    is_active: bool | None = None,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
):
    async with db.admin(actor.audit_name) as conn:
        return await catalog_service.list_colors(conn, is_active=is_active)


@router.post("/colors", status_code=201, response_model=AdminColorOut)
async def create_color(body: ColorCreate, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        return await catalog_service.create_color(conn, body.model_dump())


@router.patch("/colors/{code}", response_model=AdminColorOut)
async def patch_color(code: str, body: ColorPatch, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        return await catalog_service.patch_color(conn, code, body.model_dump(exclude_unset=True))


@router.delete("/colors/{code}", status_code=204, summary="Eliminar físicamente un color sin dependencias")
async def delete_color(code: str, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        await catalog_service.delete_color(conn, code)
    return Response(status_code=204)


@router.post("/fit-types", status_code=201, response_model=NamedRefOut)
async def create_fit_type(body: NamedRefCreate, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        return await catalog_service.create_fit_type(conn, body.model_dump())


@router.post("/print-techniques", status_code=201, response_model=NamedRefOut)
async def create_print_technique(body: NamedRefCreate, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        return await catalog_service.create_print_technique(conn, body.model_dump())


# ------------------------------------------------------------------ imágenes (solo metadatos; el archivo vive en el almacenamiento de objetos)

@router.post("/media/upload", status_code=201, response_model=MediaUploadOut,
             summary="Carga un archivo de imagen en Cloudinary y registra sus metadatos con deduplicación transparente")
async def upload_media(
    request: Request,
    file: UploadFile = File(...),
    alt_text: str | None = Form(None),
    is_decorative: bool = Form(False),
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
    settings: Settings = Depends(get_settings_dep),
):
    ip = client_ip(request, trusted_proxies=settings.parsed_trusted_proxies)
    if hasattr(request.app.state, "media_write_limiter"):
        enforce(request.app.state.media_write_limiter, ip)

    # 1. Validación de tipo MIME
    mime = (file.content_type or "").lower().strip()
    if mime not in ALLOWED_MIMES:
        raise ApiError(422, "invalid_mime", f"Tipo MIME '{file.content_type}' no permitido. Permitidos: {', '.join(sorted(ALLOWED_MIMES))}.")

    # 2. Validación de accesibilidad
    clean_alt = alt_text.strip() if alt_text else ""
    if not is_decorative and not clean_alt:
        raise ApiError(422, "missing_alt_text", "El texto alternativo (alt_text) es obligatorio para imágenes no decorativas.")
    if clean_alt and len(clean_alt) > 300:
        raise ApiError(422, "alt_text_too_long", "El texto alternativo no puede exceder 300 caracteres.")

    # 3. Lectura de contenido y validación de tamaño configurable (FR-012 / T014)
    content = await file.read()
    if not content:
        raise ApiError(400, "empty_file", "El archivo enviado está vacío.")

    max_bytes = settings.max_media_size_mb * 1024 * 1024
    if len(content) > max_bytes:
        raise ApiError(413, "file_too_large", f"El archivo excede el tamaño máximo permitido de {settings.max_media_size_mb} MB ({max_bytes} bytes). Tamaño: {len(content)} bytes.")

    # 3b. Detección por magic bytes real y desinfección obligatoria de SVG (ZAV-SEC-02 / FR-003b / FR-004)
    real_mime = detect_mime_type(content)
    if real_mime is not None and real_mime not in ALLOWED_MIMES:
        raise UnsupportedMediaTypeError("Tipo de archivo visual no permitido.")

    if mime == "image/svg+xml" or real_mime == "image/svg+xml":
        content = sanitize_svg(content)
        mime = "image/svg+xml"

    # 4. Cálculo de resumen SHA-256 en memoria sobre el contenido definitivo
    checksum = hashlib.sha256(content).hexdigest()

    # Extracción segura de dimensiones reales de la imagen
    img_width = 1000
    img_height = 1000
    img_fmt = mime.split("/")[-1].replace("+xml", "").lower()
    try:
        import io
        from PIL import Image
        with Image.open(io.BytesIO(content)) as im:
            img_width, img_height = im.size
            if im.format:
                img_fmt = im.format.lower()
    except Exception:
        pass

    # 5. Deduplicación transparente (y restauración del binario si faltara en volumen/disco local)
    async with db.admin(actor.audit_name) as conn:
        existing = await catalog_service.find_media_by_checksum(conn, checksum)
        if existing:
            clean_existing_key = existing["storage_key"].lstrip("/")
            if not clean_existing_key.startswith(("http://", "https://")):
                local_target = settings.uploads_dir / clean_existing_key
                if not local_target.is_file():
                    local_target.parent.mkdir(parents=True, exist_ok=True)
                    local_target.write_bytes(content)

            if existing["storage_key"].startswith("http"):
                public_url = existing["storage_key"]
            elif settings.is_cloudinary_configured:
                cloud_name = settings.cloudinary_cloud_name
                public_url = f"https://res.cloudinary.com/{cloud_name}/image/upload/f_auto,q_auto/{clean_existing_key}"
            else:
                base = settings.api_media_base_url.rstrip("/")
                public_url = f"{base}/media/{clean_existing_key}"
            return {**existing, "public_url": public_url}

        # 6. Carga en Cloudinary (solo si existen credenciales reales; sin credenciales reales usa almacenamiento local en dev)
        upload_res: MediaAssetRead | None = None

        if settings.is_cloudinary_configured:
            cloud_svc = CloudinaryService(
                cloud_name=settings.cloudinary_cloud_name,
                api_key=settings.cloudinary_api_key,
                api_secret=settings.cloudinary_api_secret,
            )
            try:
                upload_res = cloud_svc.upload(content, folder="zaven")
            except Exception as exc:
                if settings.env in ("prod", "production"):
                    raise ApiError(502, "cloud_provider_error", f"Fallo en el servicio de almacenamiento en la nube: {exc}") from exc
                logging.getLogger("zaven.api.catalog").warning(
                    "Cloudinary no respondió en entorno %s (%s); utilizando almacenamiento local.",
                    settings.env,
                    exc,
                )

        if upload_res is None:
            if settings.env in ("prod", "production"):
                if not settings.is_cloudinary_configured:
                    raise ApiError(503, "cloudinary_not_configured", "Las credenciales de Cloudinary no están configuradas en el servidor.")
                raise ApiError(502, "cloud_provider_error", "Fallo en el servicio de almacenamiento en la nube.")

            # Fallback seguro para entorno de desarrollo local con persistencia real en disco
            dev_key = f"zaven/{uuid.uuid4().hex}"
            local_target = settings.uploads_dir / dev_key
            local_target.parent.mkdir(parents=True, exist_ok=True)
            local_target.write_bytes(content)

            base = settings.api_media_base_url.rstrip("/")
            upload_res = MediaAssetRead(
                public_url=f"{base}/media/{dev_key}",
                storage_key=dev_key,
                width=img_width,
                height=img_height,
                bytes=len(content),
                format=img_fmt,
            )

        # 7. Inserción de metadatos en PostgreSQL
        row = await catalog_service.create_media_asset(
            conn,
            {
                "storage_key": upload_res.storage_key,
                "mime_type": mime,
                "width_px": upload_res.width,
                "height_px": upload_res.height,
                "byte_size": len(content),
                "checksum_sha256": checksum,
                "alt_text": clean_alt if not is_decorative else None,
                "is_decorative": is_decorative,
            },
            operator_id=actor.audit_name,
        )
        return {**row, "public_url": upload_res.public_url}


@router.delete("/media-assets/{media_asset_id}", status_code=204, response_class=Response,
               summary="Elimina permanentemente un activo multimedia de Cloudinary y de la base de datos")
async def delete_media_asset(
    media_asset_id: int,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
    settings: Settings = Depends(get_settings_dep),
):
    async with db.admin(actor.audit_name) as conn:
        # 1. Verificar si está en uso por prendas publicadas
        if await catalog_service.is_media_in_use_by_published_products(conn, media_asset_id):
            raise ApiError(409, "asset_in_use", "No se puede eliminar un activo multimedia vinculado a prendas publicadas.")

        # 2. Buscar activo
        asset = await catalog_service.get_media_asset_by_id(conn, media_asset_id)
        if not asset:
            raise not_found("Activo multimedia")

        # 3. Eliminar de Cloudinary
        cloud_svc = CloudinaryService(
            cloud_name=settings.cloudinary_cloud_name,
            api_key=settings.cloudinary_api_key,
            api_secret=settings.cloudinary_api_secret,
        )
        try:
            cloud_svc.delete(asset["storage_key"])
        except Exception:
            pass  # Si ya no existe en Cloudinary, procedemos a limpiar la base de datos

        # 4. Eliminar asociaciones y registro de BD
        await catalog_service.delete_media_asset_record(conn, media_asset_id)

    return Response(status_code=204)


@router.post("/media-assets", status_code=201, response_model=MediaAssetOut,
             summary="Registra los metadatos de una imagen ya subida al almacenamiento de objetos")
async def create_media_asset(body: MediaAssetCreate, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        return await catalog_service.create_media_asset(conn, body.model_dump())


@router.get("/media-assets", response_model=list[MediaAssetOut])
async def list_media_assets(limit: Limit = 50, offset: Offset = 0, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        return await catalog_service.list_media_assets(conn, limit=limit, offset=offset)


# ------------------------------------------------------------------ colecciones

@router.get("/collections", response_model=list[AdminCollectionOut])
async def list_collections(db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        return await catalog_service.list_collections(conn)


@router.post("/collections", status_code=201, response_model=AdminCollectionOut)
async def create_collection(body: CollectionCreate, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        return await catalog_service.create_collection(conn, body.model_dump())


@router.patch("/collections/{slug}", response_model=AdminCollectionOut)
async def patch_collection(slug: str, body: CollectionPatch, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        row = await catalog_service.patch_collection(conn, slug, body.model_dump(exclude_unset=True))
        if not row:
            raise not_found("Colección")
        return row


# ------------------------------------------------------------------ guías de tallas

@router.post("/size-charts", status_code=201, response_model=AdminSizeChartOut)
async def create_size_chart(body: SizeChartCreate, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        row = await catalog_service.create_size_chart(conn, body.model_dump(exclude={"measurements"}), body.measurements)
    async with db.admin(actor.audit_name) as conn:
        chart = await catalog_service.get_size_chart(conn, row["id"])
    if not chart:
        raise not_found("Guía de tallas")
    return chart


@router.get("/size-charts", response_model=list[AdminSizeChartOut],
            summary="Lista las guías de tallas con sus medidas ordenadas por talla")
async def list_size_charts(db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        return await catalog_service.list_size_charts(conn)


@router.get("/size-charts/{chart_id}", response_model=AdminSizeChartOut)
async def get_size_chart(chart_id: int, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        chart = await catalog_service.get_size_chart(conn, chart_id)
    if not chart:
        raise not_found("Guía de tallas")
    return chart


@router.put("/size-charts/{chart_id}/measurements", response_model=AdminSizeChartOut,
            summary="Reemplaza el conjunto de medidas (una sola transacción; las piezas publicadas se revalidan al confirmar)")
async def put_measurements(chart_id: int, body: MeasurementsPut, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        await catalog_service.put_size_chart_measurements(conn, chart_id, body.measurements)
    async with db.admin(actor.audit_name) as conn:
        chart = await catalog_service.get_size_chart(conn, chart_id)
    if not chart:
        raise not_found("Guía de tallas")
    return chart


# ------------------------------------------------------------------ piezas

@router.get("/products", response_model=list[ProductOut])
async def list_products(status: str | None = None, collection: str | None = None, limit: Limit = 100, offset: Offset = 0,
                        db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        return await catalog_service.list_products(conn, status=status, collection=collection, limit=limit, offset=offset)


@router.get("/products/{code}", response_model=ProductOut)
async def get_product(code: str, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        row = await catalog_service.get_product(conn, code)
    if not row:
        raise not_found("Pieza")
    return row


@router.post("/products", status_code=201, response_model=ProductOut, summary="Crea una pieza en borrador")
async def create_product(body: ProductCreate, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        row = await catalog_service.create_product(conn, body.model_dump(exclude_unset=True))
    async with db.admin(actor.audit_name) as conn:
        row = await catalog_service.get_product(conn, row["code"])
    if not row:
        raise not_found("Pieza")
    return row


@router.patch("/products/{code}", response_model=ProductOut,
              summary="Edita una pieza. Pasar a 'published' valida los requisitos al confirmar (422 con la lista de faltantes)")
async def patch_product(code: str, body: ProductPatch, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        await catalog_service.patch_product(conn, code, body.model_dump(exclude_unset=True))
    async with db.admin(actor.audit_name) as conn:  # lectura posterior al COMMIT (las reglas diferidas ya pasaron)
        row = await catalog_service.get_product(conn, code)
    if not row:
        raise not_found("Pieza")
    return row


# ------------------------------------------------------------------ variantes

@router.get("/products/{code}/variants", response_model=list[InventoryRowOut])
async def list_variants(code: str, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        return await catalog_service.list_variants(conn, code)


@router.post("/products/{code}/variants", status_code=201, response_model=InventoryRowOut,
             summary="Crea la variante color x talla. El SKU y la existencia (en 0) los crea la base de datos")
async def create_variant(code: str, body: VariantCreate, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        row = await catalog_service.create_variant(conn, code, body.color_code, body.size_code)
    async with db.admin(actor.audit_name) as conn:
        variant = await catalog_service.get_variant_by_sku(conn, row["sku"])
    if not variant:
        raise not_found("Variante")
    return variant


@router.patch("/variants/{sku}", response_model=InventoryRowOut)
async def patch_variant(sku: str, body: VariantPatch, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        await catalog_service.patch_variant(conn, sku, body.model_dump())
    async with db.admin(actor.audit_name) as conn:
        variant = await catalog_service.get_variant_by_sku(conn, sku)
    if not variant:
        raise not_found("Variante")
    return variant


# ------------------------------------------------------------------ imágenes de la pieza

@router.get("/products/{code}/media", response_model=list[ProductMediaOut])
async def list_product_media(code: str, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        return await catalog_service.list_product_media(conn, code)


@router.post("/products/{code}/media", status_code=201, response_model=ProductMediaOut)
async def attach_media(code: str, body: ProductMediaCreate, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        row = await catalog_service.attach_product_media(
            conn,
            product_code=code,
            media_asset_id=body.media_asset_id,
            role=body.role,
            position=body.position,
            color_code=body.color_code,
        )
    async with db.admin(actor.audit_name) as conn:
        media = await catalog_service.get_product_media_by_id(conn, row["id"])
    if not media:
        raise not_found("Imagen de la pieza")
    return media


@router.delete("/products/{code}/media/{media_id}", status_code=204, response_class=Response,
               summary="Quita una imagen de la pieza (falla si deja una pieza publicada sin portada)")
async def detach_media(code: str, media_id: int, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        await catalog_service.detach_product_media(conn, code, media_id)
    return Response(status_code=204)


class SetCoverIn(In):
    color_code: str | None = None


@router.put("/products/{code}/media/{media_id}/cover", status_code=204, response_class=Response,
            summary="Establece una imagen como portada de la pieza para un color específico")
async def set_product_media_cover(
    code: str,
    media_id: int,
    body: SetCoverIn = SetCoverIn(),
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
):
    async with db.admin(actor.audit_name) as conn:
        await catalog_service.set_cover_product_media(conn, code, media_id, body.color_code)
    return Response(status_code=204)
