# Data Model: Persistencia de Corte / Fit y Técnica de Impresión Gráfica

**Feature**: `038-fix-fit-print-persistence`  
**Date**: 2026-12-08  
**Spec**: [spec.md](spec.md)

> **Nota de Esquema**: Esta funcionalidad **NO requiere migraciones de base de datos**. Todas las tablas, claves foráneas, columnas `is_active`, restricciones `CHECK`, vista `zaven.v_admin_product_readiness` y triggers de auditoría (`audit.change_log`) ya existen en PostgreSQL 16.

---

## 1. Entidades y Relaciones Existentes

### 1.1 `zaven.products` (Pieza del Catálogo)
- **Identificadores**: `id` (`bigint`, PK), `code` (`text`, `UNIQUE`, inmutable, `^[A-Z0-9]{2,8}$`), `slug` (`text`, `UNIQUE`).
- **Ciclo de vida cerrado (`status`)**: `draft` | `published` | `archived` (`ck_products_status_valid`).
- **Referencias objeto de esta especificación**:
  - `fit_type_id` (`smallint`, nullable, FK `fk_products_fit_type_id` → `zaven.fit_types(id) ON DELETE RESTRICT`).
  - `print_technique_id` (`smallint`, nullable, FK `fk_products_print_technique_id` → `zaven.print_techniques(id) ON DELETE RESTRICT`).
- **Integridad de publicación (`ck_products_published_requires_datasheet`)**:
  - Cuando `status = 'published'`, `fit_type_id IS NOT NULL` y `print_technique_id IS NOT NULL` (junto con `price_cop`, `size_chart_id`, `fabric_composition`, `care_instructions`, `specs_verified_at`).
- **Trazabilidad automática**:
  - `created_at`, `updated_at` (`trg_products_before_update_set_updated_at`).
  - Registro inmutable en `audit.change_log` mediante triggers del esquema `audit`, leyendo `current_setting('zaven.actor', true)` fijado por `async with db.admin(actor.audit_name)`.

### 1.2 `zaven.fit_types` (Catálogo Maestro: Corte / Fit)
- `id` (`smallint`, PK, entero positivo `>= 1`).
- `code` (`text`, `UNIQUE`, inmutable por `trg_fit_types_before_update_immutable_code`, formato `^[a-z][a-z0-9_]{1,29}$`).
- `name` (`text`, nombre visible).
- `is_active` (`boolean`, `NOT NULL DEFAULT true`):
  - `true`: opción vigente/activa, elegible para cualquier pieza nueva o existente.
  - `false`: baja lógica (inactiva/fuera de vigencia), prohibida para asignaciones nuevas; conservable solo si la pieza ya la tenía asignada previamente.

### 1.3 `zaven.print_techniques` (Catálogo Maestro: Técnica de Impresión Gráfica)
- `id` (`smallint`, PK, entero positivo `>= 1`).
- `code` (`text`, `UNIQUE`, inmutable por `trg_print_techniques_before_update_immutable_code`, formato `^[a-z][a-z0-9_]{1,29}$`).
- `name` (`text`, nombre visible).
- `is_active` (`boolean`, `NOT NULL DEFAULT true`): mismas reglas de vigencia y conservación histórica que `zaven.fit_types`.

### 1.4 `zaven.v_admin_product_readiness` (Auditoría de Preparación de Publicación)
- Vista consultada en tiempo real (sin caché intermedia) dentro de `PRODUCT_SELECT` tras el `COMMIT` de cada escritura.
- Campos expuestos en `ProductOut`:
  - `is_publishable` (`bool`): `true` únicamente cuando `issues` está vacío.
  - `issues` (`list[str]`): hallazgos faltantes (incluye falta de `fit_type_id` y de `print_technique_id`).

---

## 2. Reglas de Validación y Transformación de Entrada (`ProductFields` / `_resolve_product_refs`)

### 2.1 Validación de Formato (Capa Pydantic — antes de consultar BD)
| Campo | Tipo Aceptado | Regla de Formato | Rechazo en Español |
|---|---|---|---|
| `fit_type_id` | `int \| None` | Si no es `None`: entero estricto (no `bool`, no `float`) `>= 1`. | `422`: nombra `"Corte / Fit"`, indica formato de identificador inválido, sin tecnicismos. |
| `fit_type_code` | `str \| None` | Recorte de espacios; `""` tras trim → `None`; si no es `None`, debe cumplir `^[a-z][a-z0-9_]{1,29}$` (minúsculas, sin espacios ni caracteres especiales). | `422`: nombra `"Corte / Fit"`, indica formato de código inválido, sin tecnicismos. |
| `print_technique_id` | `int \| None` | Si no es `None`: entero estricto (no `bool`, no `float`) `>= 1`. | `422`: nombra `"Técnica de Impresión Gráfica"`, indica formato de identificador inválido, sin tecnicismos. |
| `print_technique_code` | `str \| None` | Recorte de espacios; `""` tras trim → `None`; si no es `None`, debe cumplir `^[a-z][a-z0-9_]{1,29}$`. | `422`: nombra `"Técnica de Impresión Gráfica"`, indica formato de código inválido, sin tecnicismos. |

### 2.2 Matriz de Precedencia y Resolución Dual (por par `*_id` / `*_code`)
Se aplica sobre `data = body.model_dump(exclude_unset=True)` con conocimiento del estado actual de la pieza (`current_status`, `current_fit_type_id`, `current_print_technique_id`) bloqueado con `FOR UPDATE` en `patch_product`:

| `*_id` en payload | `*_code` en payload | Acción de Resolución | Resultado en `zaven.products` |
|---|---|---|---|
| Ausente | Ausente | Omisión parcial (`FR-007`) | Conserva valor previo sin cambios |
| Entero `>= 1` | Ausente o `None` | Valida existencia + vigencia (`is_active OR id == current_id`), descarta `*_code` (`FR-003(a)`) | Persiste `*_id` |
| Entero `>= 1` | Código válido | Resuelve ambos; si coinciden en `id` y es vigente/histórico → persiste (`FR-003(b)`); si difieren → `ApiError(422, "reference_conflict")` (`FR-003(c)`) | Persiste `*_id` o rollback atómico |
| Ausente o `None` | Código válido | Resuelve `id` por `code`, valida existencia + vigencia (`is_active OR id == current_id`), descarta `*_code` (`FR-004`) | Persiste `id` resuelto |
| `None` (y/o `*_code = None`) | Ausente o `None` (al menos una clave presente) | Limpieza explícita (`FR-008`, `FR-009`): permitida en `draft`/`archived`; rechazada atómicamente (`422`) si estado actual o destino es `published` | `NULL` (en `draft`/`archived`) o rollback atómico (`422` en `published`) |

### 2.3 Reglas de Vigencia (`is_active`)
- **Opción inexistente**: `ApiError(404, "<field>_not_found", ...)` nombrando `"Corte / Fit"` o `"Técnica de Impresión Gráfica"` y señalando que la referencia no existe.
- **Opción existente con `is_active = false` y `id != current_id`**: `ApiError(422, "<field>_inactive", ...)` nombrando el campo afectado e indicando que la opción se encuentra inactiva o fuera de vigencia.
- **Opción existente con `is_active = false` y `id == current_id`** (solo edición de pieza que ya la tenía asignada): permitida para conservar el valor histórico sin pérdida silenciosa (`FR-005`, `FR-006`).

---

## 3. Modelo de Estado en Frontend (`product-detail/state.ts`)

### 3.1 Estado de Carga de Catálogos de Referencia
```text
CatalogLoadState = 'loading' | 'success' | 'empty' | 'error'
```
Mapa en el store reactivo por slug (`categories`, `fit-types`, `print-techniques`, `fabric-compositions`):
- Inicializa en `'loading'`.
- Pasa a `'success'` cuando la consulta retorna al menos 1 opción activa (o una opción inactiva ya vinculada a la pieza).
- Pasa a `'empty'` cuando el catálogo retorna 0 opciones activas y ninguna opción histórica vinculada; el `<select>` queda `disabled = true`.
- Pasa a `'error'` cuando falla la red o el servidor; el `<select>` queda `disabled = true` y se muestra botón de reintento manual.

### 3.2 Transición de Construcción de Payload (`GeneralDataFormValues` → `PATCH` body)
- Si `catalogLoadState !== 'success'` o `select.disabled`: `fitTypeId = undefined`, `fitTypeCode = undefined` → **clave omitida** del payload (`FR-016`).
- Si `catalogLoadState === 'success'` y `select.value` es entero positivo: `fitTypeId = Number(value)`, `fitTypeCode = undefined` → envía únicamente `fit_type_id` (`FR-002`).
- Si `catalogLoadState === 'success'` y `select.value === ""`: `fitTypeId = null`, `fitTypeCode = undefined` → envía únicamente `fit_type_id: null` (`FR-008`).
- Reglas idénticas para `print-techniques` → `print_technique_id`.

### 3.3 Paridad en Modo Demostración (`DemoStorage`)
- `DemoStorage.updateProduct(code, updates)` valida `fit_type_*` y `print_technique_*` contra `KEYS.FIT_TYPES` y `KEYS.PRINT_TECHNIQUES` aplicando la misma matriz de precedencia, conflicto, vigencia y bloqueo en `status === 'published'`, y recalcula `is_publishable` e `issues` de forma determinista en `sessionStorage`.
