# Research & Technical Decisions: Persistencia de Corte / Fit y Técnica de Impresión Gráfica

**Feature**: `038-fix-fit-print-persistence`  
**Date**: 2026-12-08  
**Spec**: [spec.md](spec.md)

## 1. Diagnóstico Verificado en Código Base (Causa Raíz y Vectores Asociados)

La inspección directa del flujo completo confirmó la causa raíz principal y seis brechas técnicas secundarias que deben resolverse de forma coordinada para satisfacer `FR-001`–`FR-020`:

1. **Colisión destructiva en frontend (`frontend/src/scripts/product-detail/forms.ts:166-171` y `state.ts:57-77`)**:
   - Los `<select>` `#detail-fit-type` y `#detail-print-technique` almacenan el ID numérico (`item.id`) en `option.value`.
   - `forms.ts` construye `fitTypeCode = fitTypeIdRaw ? null : ...`, forzando `fitTypeCode = null` cada vez que existe una selección válida.
   - `buildProductPatchPayload` en `state.ts` serializa `{ fit_type_id: 42, fit_type_code: null }` (y análogo para `print_technique_*`).
2. **Sobrescritura destructiva en backend (`backend/api/app/services/catalog_service.py:119-124`)**:
   - `_resolve_product_refs` evalúa `if "fit_type_code" in out:`, extrae `code = None` y asigna `out["fit_type_id"] = None`, sobrescribiendo el `fit_type_id` válido antes del `UPDATE`.
   - Además, no valida existencia ni vigencia (`is_active`) cuando llega `fit_type_id` o `print_technique_id` directo, ni detecta conflictos cuando llegan ambos valores no nulos apuntando a registros distintos.
3. **Validación incompleta en esquemas Pydantic (`backend/api/app/schemas_admin.py:230-233`)**:
   - `fit_type_id` y `print_technique_id` no restringen `ge=1` ni rechazan booleanos/decimales con mensajes en español específicos por campo; `fit_type_code` y `print_technique_code` no acotan longitud `2..30` ni normalizan cadenas solo de espacios antes del patrón.
4. **Riesgo de borrado con catálogos sin cargar o vacíos (`frontend/src/scripts/product-detail/catalogs.ts:174-180` y `forms.ts:166-171`)**:
   - En estado `empty`, `renderCatalogStatus` deja `selectEl.disabled = false`. Si el catálogo falló (`error`), está cargando (`loading`) o está vacío (`empty`), `forms.ts` igual lee `select.value === ""` y puede emitir `null`, borrando silenciosamente un valor previamente persistido.
5. **Sincronización de auditoría y preservación en pantalla (`frontend/src/scripts/product-detail/forms.ts:214-235`, `render.ts:87-120`, `detail.astro:24-33`)**:
   - `PATCH /admin/v1/products/{code}` ya devuelve `ProductOut` con `is_publishable` e `issues` leídos tras `COMMIT` desde `zaven.v_admin_product_readiness` (0 ms de retardo lógico). Sin embargo, `detail.astro` y `renderHeader()` no muestran un resumen inmediato de preparación/auditoría ni actualizan el estado visual de habilitación de publicación en la misma vista, y `forms.ts` silencia con `catch {}` cualquier error al recargar `getProductByCode`.
6. **Timeout de red, permisos `403` y Modo Demostración (`frontend/src/lib/api.ts:67-119`, `demo-storage.ts:399-450`)**:
   - `ApiClient.request()` no aplica un `AbortController` con timeout de `10 segundos`.
   - `DemoStorage.updateProduct()` hace spread directo de `updates` sin replicar precedencia dual, validación de vigencia ni protección de piezas publicadas.

---

## 2. Decisiones Técnicas Consolidadas

### Decisión 1: Resolución unificada y segura de referencias en backend (`catalog_service.py`)
- **Decision**: Centralizar la resolución de `fit_type_*` y `print_technique_*` en una función pura auxiliar `_resolve_ref_field(...)` invocada dentro de `_resolve_product_refs(conn, data, *, current_product=None)` y reutilizada por `patch_product` y `create_product`.
- **Rationale**: Un único punto de verdad garantiza comportamiento idéntico para edición (`PATCH`), creación (`POST`) y cualquier cliente/importación administrativa (`FR-003`, `FR-004`, `FR-005`, `FR-007`, `FR-008`). Evaluar contra `current_product` permite conservar una referencia históricamente asignada cuya opción pasó luego a `is_active = false` (`FR-005`, `FR-006`) mientras rechaza asignaciones nuevas de opciones inactivas.
- **Alternatives considered**:
  - *Corregir únicamente el frontend*: Rechazado porque deja expuesto el backend a cualquier cliente que envíe `{ fit_type_id: X, fit_type_code: null }` o combinaciones conflictivas.
  - *Ignorar silenciosamente `*_code` si `*_id` está presente*: Rechazado porque ocultaría inconsistencias reales cuando `*_id` y `*_code` válidos apuntan a registros distintos (`FR-003(c)`).

### Decisión 2: Reglas exactas de representación dual, omisión y limpieza explícita
- **Decision**: Implementar la siguiente tabla determinista de resolución por atributo (`fit_type` y `print_technique`):
  1. **Ni `*_id` ni `*_code` presentes en `exclude_unset` (`FR-007`)**: No incluir columna en el `UPDATE`; conserva valor previo.
  2. **`*_id` presente (`int >= 1`) y `*_code` ausente o `None` (`FR-003(a)`)**: Validar existencia y vigencia (`is_active OR id == current_id`), descartar `*_code`, persistir `*_id`.
  3. **`*_id` presente (`int >= 1`) y `*_code` presente no vacío (`FR-003(b)-(c)`)**: Validar ambos; si resuelven al mismo `id` vigente (o `current_id`), persistir; si resuelven a registros distintos, rechazar con `ApiError(422, "reference_conflict", ...)` nombrando el campo afectado.
  4. **`*_code` presente no vacío y `*_id` ausente o `None` (`FR-004`)**: Validar existencia y vigencia (`is_active OR id == current_id`), asignar `*_id` resuelto, descartar `*_code`.
  5. **Al menos una clave presente y ambas `None` (`FR-008`, `FR-009`)**: Interpretar como limpieza explícita (`*_id = None`). En estado `draft` o `archived` se persiste `NULL`; en estado `published` (o si el estado objetivo es `published`) se rechaza atómicamente con `ApiError(422, "published_mandatory_field", ...)` nombrando el estado publicado y el campo obligatorio afectado.
- **Rationale**: Cero ambigüedad entre actualización parcial, selección activa, conflicto y limpieza explícita; mantiene intacta la restricción de integridad en PostgreSQL (`ck_products_published_requires_datasheet`) como segunda línea de defensa.
- **Alternatives considered**: Usar valores centinela textuales (p. ej. `"__CLEAR__"`) en lugar de `null` explícito con `exclude_unset=True`. Rechazado por innecesario y contrario al contrato REST/Pydantic existente en ZAVEN (`model_dump(exclude_unset=True)` ya distingue campo ausente de campo `null`).

### Decisión 3: Concurrencia serializada y cero migraciones SQL
- **Decision**: En `patch_product`, ejecutar `SELECT id, status, fit_type_id, print_technique_id FROM zaven.products WHERE code = %s FOR UPDATE` dentro de la transacción `async with db.admin(actor.audit_name) as conn` y no crear nuevas migraciones SQL.
- **Rationale**:
  - `FOR UPDATE` serializa escrituras concurrentes sobre la misma pieza aplicando política de última escritura atómica sin mezcla parcial de operaciones fallidas (`FR-017`).
  - El esquema PostgreSQL actual ya posee todas las restricciones necesarias (`zaven.fit_types.is_active`, `zaven.print_techniques.is_active`, `ck_products_status_valid` con `('draft','published','archived')`, `ck_products_published_requires_datasheet`, `v_admin_product_readiness` y los triggers de `audit.change_log` alimentados por `set_config('zaven.actor', ...)`). Cero cambios de esquema = cero riesgo de drift (`QG-4`).
- **Alternatives considered**: Introducir una columna `version` para optimistic locking (ETag/If-Match). Rechazado por Principio III (KISS/YAGNI) y porque `spec.md` (`FR-017`) establece explícitamente la política de última escritura atómica serializada.

### Decisión 4: Validación estricta Pydantic y mensajes objetivos en español (`schemas_admin.py` y `errors.py`)
- **Decision**:
  - En `ProductFields`, validar `fit_type_id` / `print_technique_id` (rechazar `bool`, no enteros y `<= 0`) y `fit_type_code` / `print_technique_code` (trim de espacios, cadena vacía -> `None`, formato estricto `^[a-z][a-z0-9_]{1,29}$`).
  - Traducir errores de validación de Pydantic en `errors.py` para estos 4 campos a mensajes objetivos en español que cumplan las 3 reglas de `FR-005` y `FR-009`: (1) nombrar "Corte / Fit" o "Técnica de Impresión Gráfica", (2) indicar causa exacta (formato inválido, referencia inexistente, opción inactiva, conflicto identificador/código o restricción de pieza publicada) y (3) cero nombres internos de columnas, regex o trazas.
- **Rationale**: Cumple `FR-004`, `FR-005`, `FR-009`, `SC-003` y `SC-007` sin delegar el formato de errores al cliente.
- **Alternatives considered**: Dejar los mensajes por defecto en inglés de Pydantic v2. Rechazado porque viola `FR-005`, `SC-003` y Principio III de la Constitución.

### Decisión 5: Higiene de payload, tracking de estado de catálogos y degradación segura en frontend
- **Decision**:
  - Trackear en `product-detail/state.ts` el estado de carga de cada catálogo de referencia (`loading | success | empty | error`).
  - Actualizar `renderCatalogStatus` en `catalogs.ts` para deshabilitar el `<select>` en estados `loading`, `error` y **`empty`** (corrigiendo el estado actual donde `empty` lo dejaba habilitado), con atributos accesibles `role="status"` / `role="alert"` y `aria-live`.
  - En `forms.ts`, si el estado del catálogo de `fit-types` o `print-techniques` no es `success` (o el `<select>` está `disabled`), omitir el atributo (`undefined`) al llamar a `buildProductPatchPayload` para impedir borrados destructivos (`FR-016`). Si el estado es `success`, enviar únicamente `fitTypeId: Number(raw)` cuando hay selección o `fitTypeId: null` cuando el usuario eligió la opción vacía, siempre con `fitTypeCode: undefined` (`FR-002`, `FR-008`).
  - En `state.ts` (`buildProductPatchPayload`), emitir `payload.fit_type_id = null` ante `fitTypeId === null` (limpieza explícita), `payload.fit_type_id = fitNum` ante entero positivo, y emitir `payload.fit_type_code` únicamente cuando no exista `fitTypeId` y `fitTypeCode` sea string no vacío (o ambos si un consumidor externo de pruebas envía ambos intencionalmente).
- **Rationale**: Elimina la causa raíz en origen, protege contra catálogos caídos o vacíos y mantiene funciones puras 100% testeables en Vitest + `fast-check`.
- **Alternatives considered**: Enviar `fit_type_code` en lugar de `fit_type_id` desde los `<select>`. Rechazado porque todos los catálogos normalizados del formulario (`categories`, `fit-types`, `print-techniques`, `fabric-compositions`) utilizan `item.id` de forma uniforme.

### Decisión 6: Sincronización inmediata de auditoría, timeout `10 s`, accesibilidad WCAG 2.1 AA y Modo Demostración
- **Decision**:
  - En `detail.astro` y `render.ts`: agregar indicador accesible `#product-readiness-summary` (`role="status"`, `aria-live="polite"`) mostrando estado publicable (`is_publishable`) o cantidad/lista de faltantes (`issues`), y actualizar estado visual/atributos de `#btn-publish-flow` inmediatamente al aplicar el `ProductOut` devuelto por `PATCH` (`<= 2 s` sin recarga manual, `FR-010`). Si la reconsulta adicional falla tras un `PATCH` exitoso, mantener el producto actualizado, confirmar guardado y mostrar advertencia en español con acción de recarga de auditoría (`FR-010`).
  - En `detail.astro`: asegurar área táctil mínima `44px` (`var(--min-touch-target)`), textos descriptivos asociados (`aria-describedby`) indicando que `*` señala obligatoriedad para publicación, y alerta accesible en formulario (`#form-datos-alert`, `role="alert"`, `tabindex="-1"`) que recibe foco ante rechazo sin limpiar las selecciones visibles del operador (`FR-014`, `FR-019`).
  - En `api.ts`: añadir timeout configurable por defecto de `10_000 ms` vía `AbortController` traduciendo `AbortError` de timeout a código `timeout_error` con mensaje claro en español, y diferenciar `401` (sesión expirada) y `403` (permisos revocados) con mensajes claros en español (`FR-015`, `FR-018`).
  - En `demo-storage.ts`: replicar las reglas de precedencia dual, vigencia (`is_active`), protección en estado `published` y recálculo de `is_publishable`/`issues` dentro de `DemoStorage.updateProduct` (`Assumptions`).
- **Rationale**: Cierra todas las brechas de UX, accesibilidad, resiliencia, sesión y paridad en Modo Demostración con cambios mínimos y cohesivos.
- **Alternatives considered**: Redirigir automáticamente a `/admin/products/publish` tras guardar. Rechazado porque interrumpe al operador si desea seguir editando variantes, imágenes o guía de tallas en la misma ficha.
