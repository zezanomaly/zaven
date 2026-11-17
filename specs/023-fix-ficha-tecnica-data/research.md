# Technical Research & Architecture Decisions: Corrección y Gestión Dinámica de Ficha Técnica

**Feature**: `023-fix-ficha-tecnica-data`  
**Date**: 2026-11-01  
**Status**: Completed  

---

## 1. Persistencia y Asociación Fiel de Colección de Pertenencia

### Contexto y Causa Raíz
Al guardar los Datos Generales en la ficha técnica, la colección seleccionada se perdía. La ingeniería inversa identificó una triple desconexión:
1. **Frontend (`state.ts`)**: `buildProductPatchPayload()` recibía `collectionId` y buscaba su slug en la lista `collections`. Si `collections` venía vacía o desincronizada, omitía tanto `collection_slug` como `collection_id`. Además, nunca adjuntaba la clave explícita `collection_id`.
2. **Backend (`schemas_admin.py`)**: `ProductPatch` no contemplaba `collection_id: int | None`, solo admitía `collection_slug`.
3. **Backend (`catalog_service.py`)**: `PRODUCT_SELECT` no seleccionaba `p.collection_id`, retornando únicamente `collection_slug`. Como consecuencia, al cargar la ficha técnica en `render.ts`, `currentProduct.collection_id` era `undefined`, impidiendo seleccionar el `<option>` correcto en el selector.

### Decisión de Diseño
- **Payload Dual y Explícito**: Modificar `buildProductPatchPayload` en `frontend/src/scripts/product-detail/state.ts` para enviar explícitamente `collection_id: Number(values.collectionId)` en el cuerpo del `PATCH /admin/v1/products/{code}`.
- **Validación Backend & Retrocompatibilidad**: Actualizar `ProductPatch` en `backend/api/app/schemas_admin.py` para aceptar `collection_id: int | None = None` y `collection_slug: str | None = None`. En `catalog_service._resolve_product_refs`:
  - Si `collection_id` viene en el payload, verificar su existencia en `zaven.collections` vía `SELECT id FROM zaven.collections WHERE id = %s`. Si no existe, elevar `ApiError(404, "collection_not_found", "La colección especificada no existe.")`.
  - Si viene `collection_slug` (y no `collection_id`), resolver el id como antes.
  - Si no viene ninguno de los dos en una actualización parcial (`PATCH`), no alterar `p.collection_id`.
- **Inclusión en Lectura**: Incorporar `p.collection_id` en `PRODUCT_SELECT` en `backend/api/app/services/catalog_service.py` y en el modelo `ProductOut`.

### Alternativas Consideradas
- *Solo `collection_slug`*: Se descartó porque los slugs pueden cambiar por renombrado editorial, mientras que `id` (entero autonumérico) es inmutable e inmune a discrepancias de texto.
- *Reemplazo destructivo*: Se descartó forzar `collection_id` obligatorio en `PATCH`, ya que violaría la semántica de actualización parcial de otros campos (como precio o cuidados) sin tocar la colección.

---

## 2. Catálogos Dinámicos de Atributos Técnicos

### Contexto y Causa Raíz
Los atributos de Categoría, Corte/Fit, Técnica de Impresión y Composición Textil presentaban inconsistencias de modelado:
1. `categories`: Opciones quemadas (`<option>`) en `detail.astro`. Sin tabla en PostgreSQL.
2. `fabric_compositions`: Texto libre `varchar(200)` en `products.fabric_composition`. Sin tabla en PostgreSQL ni validación relacional.
3. `fit_types` y `print_techniques`: Tablas existentes en `0002_reference_tables.up.sql`, pero carecían de columna `is_active` para soportar bajas lógicas, y no contaban con endpoints para su actualización vía backoffice.

### Decisión de Diseño
- **Migración DDL (`0011_reference_catalogs.up.sql`)**:
  - Crear `zaven.categories` con `(id smallint GENERATED ALWAYS AS IDENTITY, code text NOT NULL, name text NOT NULL, sort_order smallint NOT NULL DEFAULT 0, is_active boolean NOT NULL DEFAULT true, created_at, updated_at)`.
  - Crear `zaven.fabric_compositions` con `(id smallint GENERATED ALWAYS AS IDENTITY, code text NOT NULL, name text NOT NULL, is_active boolean NOT NULL DEFAULT true, created_at, updated_at)`.
  - Añadir columna `is_active boolean NOT NULL DEFAULT true` a `zaven.fit_types` y `zaven.print_techniques`.
  - Añadir `category_id smallint REFERENCES zaven.categories(id) ON DELETE RESTRICT` y `fabric_composition_id smallint REFERENCES zaven.fabric_compositions(id) ON DELETE RESTRICT` a `zaven.products`.
  - Triggers de auditoría: `tg_set_updated_at()` y disparador de inmutabilidad `tg_immutable_columns('code')` en las 4 tablas.
  - Reglas de unicidad: `uq_{catalog}_code` y `uq_{catalog}_name`.
- **Estrategia de Semillas y Backfill**:
  - Sembrar registros estándar para categorías (`camisetas`, `buzos_hoodies`, `chaquetas`), cortes (`regular`, `oversize`, `boxy_fit`), técnicas (`screen_print`, `dtf`, `embroidery`) y composiciones (`100_cotton`, `80_20_cotton_poly`, `french_terry`).
  - Ejecutar backfill en `products`:
    - Categorías: inferir por código de producto (`TEE`/`DIST` -> `camisetas`, `HD` -> `buzos_hoodies`, `JK` -> `chaquetas`, fallback `camisetas`).
    - Composición: extraer textos existentes en `products.fabric_composition`, normalizar e insertar dinámicamente si no existen para preservar el 100% de la historia con 0 registros huérfanos.
- **Contratos REST Unificados**:
  - `GET /admin/v1/reference/{catalog}`: lista opciones (con filtro `?is_active=`).
  - `POST /admin/v1/reference/{catalog}`: crea nueva opción (`code` inmutable regex `^[a-z][a-z0-9_]{1,29}$`, `name` 1..100).
  - `PATCH /admin/v1/reference/{catalog}/{id}`: actualiza `name`, `is_active`, `sort_order` (`code` inmutable).
  - Bajas lógicas estrictas: prohibido `DELETE` físico si existen productos asociados.
- **Frontend Dinámico**:
  - Reemplazar el `<select id="detail-category">` estático y el `<input id="detail-fabric-composition">` por selectores dinámicos alimentados por la API.
  - Implementar los 4 estados ZAVEN: `loading` (skeleton), `success` (opciones renderizadas), `empty` (aviso sin registros) y `error` (banner con reintento).
  - Opciones inactivas se presentan con el distintivo `[Inactivo]` y atributo `disabled` para evitar nuevas asignaciones.

### Alternativas Consideradas
- *ENUMs en PostgreSQL*: Rechazado por la Constitución (ADR-006). Los ENUMs requieren DDL para agregar valores y complican la adición dinámica desde la interfaz administrativa.
- *Micro-endpoints separados por catálogo*: Rechazado. Un enrutador genérico parametrizado (`/admin/v1/reference/{catalog}`) con una lista blanca (`categories`, `fit-types`, `print-techniques`, `fabric-compositions`) reduce duplicación de código y simplifica el cliente.

---

## 3. Plantilla Asistida de Instrucciones de Cuidado y Lavado

### Contexto y Causa Raíz
Actualmente, el campo `detail-care` en `render.ts` se inicializa con `currentProduct.care_instructions || ''`. No existía una plantilla editorial por defecto, provocando fichas técnicas vacías o redacciones dispares. Además, se debía evitar que una plantilla automática borrara textos personalizados existentes.

### Decisión de Diseño
- **Definición de Plantilla Estándar**:
  ```text
  - Lavar con agua fría (máx. 30°C) en ciclo delicado.
  - Lavar y planchar la prenda al revés para proteger estampados y fibras.
  - No usar blanqueador clorado ni detergentes abrasivos.
  - Secar a la sombra en superficie plana; no usar secadora automática.
  - No planchar directamente sobre gráficos, bordados o apliques.
  ```
- **Lógica de Inyección Condicional**:
  - Al abrir una prenda: Si `care_instructions` en base de datos es `null` o cadena estrictamente vacía (o al inicializar la creación de una nueva pieza), se rellena el campo con la plantilla estándar.
  - Si el campo ya tiene contenido (personalizado), se respeta con fidelidad absoluta.
  - Si el usuario borra voluntariamente el texto y guarda, se almacena `null` o vacío y no se reactiva la plantilla arbitrariamente.
  - Validación de longitud: máximo 1.000 caracteres UTF-8 en cliente y backend (`ck_products_care_instructions_length`).

---

## 4. Auditoría de Publicación (Criterio 8: Portada por Cada Color)

### Contexto y Causa Raíz
El Criterio 8 exhibía un falso negativo ("X" roja) en piezas que aparentemente tenían imágenes. La ingeniería inversa descubrió tres causas:
1. **Desacoplamiento de `color_id` en Backend**: En `catalog_service.set_cover_product_media()`, la consulta de actualización ejecutaba:
   `UPDATE zaven.product_media SET role = 'cover' WHERE id = %s AND product_id = %s`
   **Omitía actualizar `color_id`**. Si la imagen subida tenía `color_id = NULL`, se convertía en portada genérica sin vincularse al color especificado.
2. **Semillas Históricas**: En `dev_sample_data.sql`, las portadas fueron sembradas con `color_id = NULL`.
3. **Discrepancia en Modo Demo**: En `frontend/src/lib/api.ts`, `getProductMedia(productCodeOrId)` llamaba a `DemoStorage.getProductMedia(Number(productCodeOrId))`. Al recibir `'DIST'`, `Number('DIST')` evaluaba a `NaN`, retornando un arreglo vacío `[]`.
4. **Desincronización con PostgreSQL**: La función `zaven.product_publication_issues` en `0007_publication_integrity.up.sql` solo evaluaba `cover_image_missing` general, mientras que el cliente evaluaba `activeColors.every(...)`.

### Decisión de Diseño
- **Corrección en `catalog_service.set_cover_product_media`**:
  ```python
  async def set_cover_product_media(conn: Any, product_code: str, media_id: int, color_code: str | None = None) -> None:
      product_id = await lookup_id(conn, "products", "code", product_code, "la pieza")
      color_id = None if not color_code else await lookup_id(conn, "colors", "code", color_code, "el color")
      await conn.execute(
          "UPDATE zaven.product_media SET role = 'gallery' WHERE product_id = %s AND (color_id IS NOT DISTINCT FROM %s) AND role = 'cover'",
          [product_id, color_id],
      )
      cur = await conn.execute(
          "UPDATE zaven.product_media SET role = 'cover', color_id = COALESCE(%s, color_id) WHERE id = %s AND product_id = %s",
          [color_id, media_id, product_id],
      )
      if cur.rowcount == 0:
          raise not_found("Imagen de la pieza")
  ```
- **Corrección en `DemoStorage` y `api.ts`**:
  En `api.ts`: Resolver el ID numérico de la prenda si estamos en Demo antes de llamar a `DemoStorage.getProductMedia(prod.id)`.
- **Actualización de Semillas (`dev_sample_data.sql`)**:
  Vincular las portadas de muestra con los IDs de color correspondientes a las variantes activas de `'DIST'`, `'INST'`, `'FDE'`, `'PROX'`.
- **Armonización en Motor PostgreSQL (`0011_reference_catalogs.up.sql`)**:
  Actualizar `zaven.product_publication_issues` para incorporar la regla de cobertura de portadas por color activo:
  ```sql
  IF EXISTS (
    SELECT 1 FROM zaven.product_variants v
     WHERE v.product_id = p.id AND v.is_active
       AND NOT EXISTS (
         SELECT 1 FROM zaven.product_media m
          WHERE m.product_id = p.id AND m.role = 'cover' AND m.color_id = v.color_id
       )
  ) THEN
    v := array_append(v, 'cover_image_missing_per_color'::text);
  END IF;
  ```
  Garantizando que la restricción diferida al `COMMIT` (`DEFERRABLE INITIALLY DEFERRED`) sea idéntica a la evaluación en frontend.

---

## Matriz de Decisiones Arquitectónicas

| Componente | Decisión | Justificación |
|---|---|---|
| **Colección** | Envío de `collection_id: int` en `PATCH` | Inmutabilidad de claves primarias, soporte de relaciones relacionales limpias. |
| **Catálogos** | Tablas relacionales dedicadas + endpoints parametrizados `/admin/v1/reference/{catalog}` | Bajas lógicas (`is_active = false`), 0 pérdida de historial, extensibilidad sin migraciones. |
| **Cuidados** | Plantilla asistida condicional editable (max 1000 caracteres) | Estandarización de calidad sin sobreescritura destructiva de datos preexistentes. |
| **Auditoría Criterio 8** | Persistencia atómica de `color_id` al hacer portada + chequeo idéntico en cliente y DB | Elimina falsos negativos y garantiza integridad al `COMMIT`. |