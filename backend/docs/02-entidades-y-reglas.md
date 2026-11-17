# 02 · Inventario de entidades y reglas de negocio (entregable 2)

Cada regla indica dónde se impone y qué prueba la verifica. "Regla" aquí significa restricción técnica derivada de los requisitos; las que dependen de una decisión del negocio están marcadas como supuesto.

## 1. Inventario de entidades

| Entidad (negocio) | Tabla | Tipo | Fase 1 | Volumen esperado |
|---|---|---|---|---|
| Colección | `zaven.collections` | Núcleo | Sí | Unidades |
| Pieza | `zaven.products` | Núcleo | Sí | Decenas |
| Variante | `zaven.product_variants` | Núcleo | Sí | Cientos |
| Color | `zaven.colors` | Referencia | Sí | Decenas |
| Talla | `zaven.sizes` | Referencia | Sí | 6 |
| Corte | `zaven.fit_types` | Referencia | Sí | 2 |
| Técnica de impresión | `zaven.print_techniques` | Referencia | Sí | 2 |
| Guía de tallas | `zaven.size_charts` | Núcleo | Sí | Unidades |
| Medida de guía | `zaven.size_chart_measurements` | Detalle | Sí | Decenas |
| Imagen (metadatos) | `zaven.media_assets` | Núcleo | Sí | Cientos |
| Imagen de pieza | `zaven.product_media` | Asociación | Sí | Cientos |
| Existencia | `zaven.inventory_levels` | Estado derivado | Sí | = variantes |
| Movimiento de inventario | `zaven.inventory_movements` | Libro mayor | Sí | Miles |
| Interesado | `zaven.leads` | Datos personales | Sí | Decenas de miles |
| Suscripción / autorización | `zaven.subscriptions` | Evidencia legal | Sí | Decenas de miles |
| Cambio auditado | `audit.change_log` | Bitácora | Sí | Cientos de miles |

## 2. Reglas por entidad

### Catálogo

| ID | Regla | Se impone en | Prueba |
|---|---|---|---|
| R-01 | `slug` único y en minúsculas con guiones, para colecciones y piezas | UNIQUE + CHECK de formato | 01_constraints |
| R-02 | Estado de pieza y colección en un conjunto cerrado (`draft`, `published`, `archived`); una colección publicada exige fecha de lanzamiento | CHECK sobre texto, `ck_collections_published_requires_launch_at` | 01_constraints |
| R-03 | Precio entero y positivo; puede ser nulo mientras la pieza es borrador | CHECK `ck_products_price_cop_positive` | 01_constraints |
| R-04 | El SKU de una variante lo calcula el sistema: `ZVN-{PIEZA}-{COLOR}-{TALLA}` y no puede editarse | Trigger de cálculo + trigger de columnas inmutables | 01_constraints |
| R-05 | Una variante es única por (pieza, color, talla) | UNIQUE | 01_constraints |
| R-06 | Publicar una pieza exige: precio, corte, técnica de impresión, composición de tela, instrucciones de cuidado, ficha verificada (`specs_verified_at`) y guía de tallas (CHECK de una fila); además al menos una variante activa, una imagen de portada y medidas en la guía para cada talla de sus variantes activas (reglas entre tablas) | `ck_products_published_requires_datasheet` + triggers diferidos (0007) | 02_publication_integrity |
| R-07 | Una pieza publicada se valida al confirmar la transacción (no en cada sentencia), de modo que el backoffice puede reorganizar variantes, imágenes y medidas sin pasos intermedios inválidos; borrar la última portada o variante de una pieza publicada falla | Triggers de restricción diferidos sobre `products`, `product_variants`, `product_media`, `size_chart_measurements` | 02_publication_integrity |
| R-08 | Como máximo una imagen de portada por (pieza, color) | Índice único parcial `ux_product_media_cover_per_color` | 01_constraints |
| R-09 | Las imágenes no decorativas exigen texto alternativo (accesibilidad); tipos MIME permitidos: webp, avif, jpeg, png, svg; huella SHA-256 con formato válido | `ck_media_assets_alt_text_or_decorative`, `ck_media_assets_mime_type_allowed`, `ck_media_assets_checksum_sha256_format` | 01_constraints |
| R-10 | No se almacenan binarios; solo clave de almacenamiento, tipo MIME, dimensiones y huella SHA-256 | Diseño de tabla | Auditoría A9 |

### Inventario

| ID | Regla | Se impone en | Prueba |
|---|---|---|---|
| R-11 | Toda variante tiene exactamente una fila de existencia, creada automáticamente | Trigger SECURITY DEFINER | 03_inventory |
| R-12 | El stock nunca es negativo | CHECK en `inventory_levels` | 03_inventory |
| R-13 | El stock solo cambia insertando un movimiento; nadie actualiza la existencia a mano | Triggers + privilegios | 03_inventory, 06_security |
| R-14 | Los movimientos no se modifican ni se borran | Trigger `tg_prevent_mutation` | 03_inventory |
| R-15 | Dos movimientos simultáneos sobre la misma variante no corrompen el saldo | Bloqueo de fila en el trigger | concurrency.sh |
| R-16 | Cada movimiento tiene un motivo del conjunto `initial_stock`, `restock`, `adjustment`, `write_off`; la cantidad nunca es cero y su signo debe ser coherente con el motivo (entradas positivas, merma negativa). Los motivos de venta y devolución se añaden en la fase 2 | `ck_inventory_movements_reason_valid`, `ck_inventory_movements_reason_matches_sign`, `ck_inventory_movements_quantity_delta_non_zero` | 03_inventory |

### Interesados

| ID | Regla | Se impone en | Prueba |
|---|---|---|---|
| R-17 | Correo único, almacenado en minúsculas y con formato válido (máximo 254 caracteres) | `uq_leads_email` + `ck_leads_email_format` (la normalización la hace `register_lead`) | 04_leads |
| R-18 | Una suscripción activa siempre tiene fecha de confirmación; una pendiente siempre tiene huella de token y vencimiento, y solo las pendientes los conservan. El doble opt-in lo activa el backend al pasar el hash del token a `register_lead`; sin hash el alta es activa directa (uso administrativo) | `ck_subscriptions_active_requires_confirmed_at`, `ck_subscriptions_pending_requires_token`, `ck_subscriptions_token_only_when_pending` | 04_leads |
| R-19 | Cada suscripción guarda finalidad, versión de la política aceptada, fecha, origen y huella del token; el token en claro nunca se guarda | Columnas NOT NULL + `bytea` hash | 04_leads |
| R-20 | Un interesado no puede repetir la misma finalidad para la misma colección (ni dos veces el aviso general); finalidades válidas: `launch_notification` (exige colección) y `brand_news` (sin colección) | `uq_subscriptions_lead_purpose_collection` (`UNIQUE NULLS NOT DISTINCT`, PostgreSQL 15 o superior) + `ck_subscriptions_purpose_matches_collection` | 04_leads |
| R-21 | `register_lead` devuelve `active`, `pending_confirmation` o `already_active`. Para no revelar si un correo ya existe (enumeración), la API pública debe responder igual en los tres casos; esta decisión es del backend, la base solo entrega el estado | Función + contrato de API (ADR-07) | 04_leads |
| R-22 | El token se guarda como hash SHA-256 de 32 bytes, vence (48 h por defecto) y se invalida al confirmar | `ck_subscriptions_token_hash_length` + `confirm_subscription` | 04_leads |
| R-23 | La baja es inmediata e idempotente | `unsubscribe_lead(uuid)` | 04_leads |
| R-24 | La supresión anonimiza los datos personales y conserva la evidencia de consentimiento sin identificar a la persona | `anonymize_lead` | 04_leads |

### Seguridad y auditoría

| ID | Regla | Se impone en | Prueba |
|---|---|---|---|
| R-25 | La aplicación web no tiene acceso directo a ninguna tabla | Matriz de privilegios (0009) | 06_security |
| R-26 | Las vistas públicas solo exponen filas publicadas y columnas seguras | `security_barrier` | 07_views |
| R-27 | Cada cambio en las 14 tablas auditadas queda en la bitácora con actor, transacción y valores anterior y nuevo | Trigger genérico | 05_audit |
| R-28 | La bitácora no guarda datos personales ni huellas de token | Lista de columnas redactadas | 05_audit |
| R-29 | La bitácora es de solo inserción | Trigger + privilegios | 05_audit |
| R-30 | Toda función SECURITY DEFINER fija su `search_path` | Auditoría A8 | audit_schema |

## 3. Relaciones y cardinalidades

Ver `diagramas-er.html`. Resumen: colección 1:N pieza (S-01); pieza 1:N variante; variante N:1 color y N:1 talla; variante 1:1 existencia; variante 1:N movimiento; pieza N:1 guía de tallas (opcional) y guía 1:N medida; pieza 1:N imagen; interesado 1:N suscripción; suscripción N:1 colección (opcional: aviso general).
