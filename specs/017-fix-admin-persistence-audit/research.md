# Phase 0: Research & Technical Architecture Findings

**Feature**: `017-fix-admin-persistence-audit`  
**Date**: 2026-10-31  
**Spec Reference**: [spec.md](./spec.md)  

---

## 1. Contexto y Análisis de Causa Raíz

### 1.1 El Error Reportado
- **Síntoma**: Petición `POST /admin/v1/collections` finaliza con código HTTP `500 Internal Server Error`.
- **Registro en Logs**: `db_error sqlstate=42703 constraint=None`.
- **Diagnóstico PostgreSQL**: El código SQLSTATE `42703` corresponde a `undefined_column` (columna indefinida). PostgreSQL aborta la ejecución porque una sentencia SQL intenta acceder o insertar en una columna inexistente en la tabla destino.

### 1.2 Mecanismo de Falla Identificado
1. En `frontend/src/scripts/collections.ts`, el formulario administrativo de creación/edición de colecciones envía un objeto con los campos:
   ```typescript
   const payload: CollectionCreateInput = {
     title,        // Capturado desde #collection-title
     slug,
     status,
     description,
     launch_at
   };
   ```
2. En `backend/api/app/schemas_admin.py`, el modelo de validación Pydantic `CollectionCreate` define:
   ```python
   class CollectionCreate(In):
       slug: str = Field(pattern=SLUG, max_length=80)
       name: str | None = Field(None, min_length=1, max_length=120)
       title: str | None = Field(None, min_length=1, max_length=120)
       description: str | None = Field(None, max_length=5000)
       status: Status = "draft"
       launch_at: datetime | None = None
       cover_media_id: int | None = None
       cover_mobile_media_id: int | None = None

       @model_validator(mode="after")
       def populate_name(self) -> CollectionCreate:
           if not self.name and self.title:
               self.name = self.title
           elif not self.name:
               raise ValueError("El nombre o título de la colección es obligatorio.")
           return self
   ```
3. En `backend/api/app/routers/admin/catalog.py`:
   ```python
   @router.post("/collections", status_code=201, response_model=AdminCollectionOut)
   async def create_collection(body: CollectionCreate, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
       async with db.admin(actor.audit_name) as conn:
           return await catalog_service.create_collection(conn, body.model_dump())
   ```
4. Al ejecutarse `body.model_dump()`, el diccionario resultante contiene tanto `name` como `title` (`{'slug': ..., 'name': 'Drop 01', 'title': 'Drop 01', ...}`).
5. En `backend/api/app/services/catalog_service.py`:
   ```python
   async def create_collection(conn: Any, data: dict[str, Any]) -> dict[str, Any]:
       return await insert_row(conn, "collections", data)
   ```
6. En `backend/api/app/sqlutil.py`:
   ```python
   async def insert_row(conn: AsyncConnection[Any], table: str, data: Mapping[str, Any]) -> dict[str, Any]:
       cols = sql.SQL(", ").join(sql.Identifier(c) for c in data)
       marks = sql.SQL(", ").join(sql.Placeholder() for _ in data)
       q = sql.SQL("INSERT INTO zaven.{} ({}) VALUES ({}) RETURNING *").format(sql.Identifier(table), cols, marks)
       row = await fetch_one(conn, q, list(data.values()))
   ```
   `insert_row` genera dinámicamente:
   `INSERT INTO zaven.collections (slug, name, title, description, status, launch_at, cover_media_id, cover_mobile_media_id) VALUES (...) RETURNING *`
7. En la tabla PostgreSQL `zaven.collections` (definida en `0003_catalog.up.sql`), las columnas reales son:
   `id`, `slug`, `name`, `description`, `status`, `launch_at`, `cover_media_id`, `cover_mobile_media_id`, `created_at`, `updated_at`.
   **NO EXISTE LA COLUMNA `title`**.
8. PostgreSQL arroja `psycopg.errors.UndefinedColumn` (`42703`).
9. En `backend/api/app/errors.py`, `map_db_error(e)` no tiene un caso para `UndefinedColumn`, cae en el fallback genérico (`log.error("db_error sqlstate=%s constraint=%s", state, constraint)`) y retorna `ApiError(500, "internal_error", "Error interno.")`.
10. La misma vulnerabilidad existe en `patch_collection` con `CollectionPatch`, donde si se envía `title`, `update_row` ejecuta `UPDATE zaven.collections SET title = %s ...` y falla con 42703.

---

## 2. Auditoría Transversal de los 5 Módulos Administrativos

| Módulo | Tablas / Vistas Involucradas | Operaciones de Escritura / Lectura | Estado de Integridad de Persistencia | Vulnerabilidades / Hallazgos |
|---|---|---|---|---|
| **1. COLECCIONES** | `zaven.collections` | `create_collection`, `patch_collection`, `list_collections` | **VULNERABLE** | Campo `title` presente en `CollectionCreate` / `CollectionPatch` pero ausente en `zaven.collections`. Falta saneamiento previo a `insert_row` / `update_row`. |
| **2. PIEZAS (PRODUCTOS)** | `zaven.products`, `zaven.product_variants`, `zaven.product_media`, `zaven.v_admin_product_readiness` | `create_product`, `patch_product`, `create_variant`, `patch_variant`, `add_product_media` | **PARCIALMENTE BLINDADO** | `_resolve_product_refs` extrae `collection_slug`, `fit_type_code`, `print_technique_code` y `specs_verified`. Sin embargo, `insert_row` no valida columnas contra lista blanca; cualquier campo extra en el modelo causaría 42703. Falta transacción multi-tabla explícita para producto + variantes + media. |
| **3. INVENTARIO** | `zaven.inventory_movements`, `zaven.inventory_levels`, `zaven.v_admin_inventory` | `create_movement`, `list_movements`, `list_inventory` | **SEGURO** | Consultas SQL explícitas estáticas con placeholders `%s` y `RETURNING`. No usa `insert_row` genérico; el movimiento es gobernado por triggers en PostgreSQL. |
| **4. INTERESADOS** | `zaven.leads`, `zaven.subscriptions` | `unsubscribe_lead`, `anonymize_lead`, `launch_list` | **SEGURO** | Escritura delegada exclusivamente a stored procedures `zaven.unsubscribe_lead(%s)` y `zaven.anonymize_lead(%s)` con `%s`. Lectura con consulta estática. |
| **5. AUDITORÍA** | `audit.change_log`, `zaven.v_admin_integrity_issues` | `record_history`, `price_timeline`, `activity`, `deletions`, `audit_events` | **SEGURO** | Módulo de solo lectura administrativa. Consultas estáticas con `%s` y filtrado con `ILIKE`. |

---

## 3. Decisiones de Diseño y Arquitectura

### Decisión 1: Saneamiento de Dominio en Capa de Servicio (`catalog_service.py`)
- **Decisión**: Implementar una función de normalización `_clean_collection_data(data)` que resuelva la equivalencia `title` -> `name`, elimine `title` del diccionario y retenga únicamente los atributos canónicos de `zaven.collections` (`slug`, `name`, `description`, `status`, `launch_at`, `cover_media_id`, `cover_mobile_media_id`).
- **Razón**: Respeta el principio de separación de responsabilidades: la capa de servicio comprende el dominio del catálogo y unifica la entrada heterogénea antes de la persistencia.
- **Alternativas consideradas**:
  - *Renombrar el campo en Pydantic y romper compatibilidad con frontend*: Rechazado porque Astro ya envía `title` en varios scripts (`collections.ts`, `demo-storage.ts`).
  - *Añadir una columna `title` generada a PostgreSQL*: Rechazado porque violaría la Constitución de ZAVEN (redundancia y violación de esquema normalizado).

### Decisión 2: Blindaje Defensivo en `sqlutil.py` (Lista Blanca de Columnas por Tabla)
- **Decisión**: Incorporar un diccionario inmutable `TABLE_COLUMNS: dict[str, set[str]]` en `backend/api/app/sqlutil.py` con las columnas legítimas de las tablas administradas mediante `insert_row` y `update_row`. Si `data` contiene claves que no pertenezcan a la tabla destino, se filtran de forma transparente (con logging en nivel warning si ocurre en desarrollo/test).
- **Razón**: Defensa en profundidad (Defense in Depth). Previene que futuras expansiones de esquemas Pydantic o adiciones de campos derivados provoquen de nuevo errores SQLSTATE 42703.
- **Alternativas consideradas**:
  - *Inspección dinámica de `information_schema.columns` en tiempo de ejecución*: Rechazado por penalización de latencia en cada inserción/actualización.
  - *No hacer nada en `sqlutil` y confiar solo en los routers*: Rechazado porque `sqlutil` es el generador directo de las sentencias SQL.

### Decisión 3: Matriz Exhaustiva de Mapeo de Excepciones en `errors.py`
- **Decisión**: Actualizar `map_db_error` en `backend/api/app/errors.py` para mapear explícitamente:
  - `psycopg.errors.UndefinedColumn` (`42703`): Retornar `ApiError(422, "undefined_column", "La solicitud incluye referencias a columnas no reconocidas por el esquema de datos.")` con detalle de la columna, evitando la degradación silenciosa a HTTP 500.
  - `psycopg.errors.UniqueViolation` (`23505`): HTTP 409 Conflict con códigos semánticos (`slug_taken`, `sku_taken`, `name_taken`).
  - `psycopg.errors.ForeignKeyViolation` (`23503`): HTTP 400 Bad Request o 404 Not Found.
  - `psycopg.errors.CheckViolation` (`23514`): HTTP 422 Unprocessable Entity.
  - `psycopg.errors.NotNullViolation` (`23502`): HTTP 422 Unprocessable Entity con la columna faltante.
  - Errores de conexión/pool (`08006`, `08001`, `57P01`, `PoolTimeout`): HTTP 503 con `Retry-After: 2`.
- **Razón**: Cumple estrictamente el principio III (Gestión explícita de excepciones) y el nuevo requisito funcional FR-012.

### Decisión 4: Manejo de Actualizaciones con Cero Filas Afectadas (Concurrencia)
- **Decisión**: En `update_row`, si la consulta `UPDATE ... WHERE ... RETURNING *` retorna `None` (0 filas afectadas), los enrutadores (`patch_collection`, `patch_product`, etc.) lanzan `not_found(entidad)` (HTTP 404) o `conflict` (HTTP 409), notificando al operador sobre la colisión sin fallos no controlados.
- **Razón**: Satisface el requisito funcional FR-016 y el caso de borde de concurrencia.

### Decisión 5: Persistencia Atómica Multi-Tabla en Creación de Prendas
- **Decisión**: Formalizar en `catalog_service.py` el flujo de persistencia atómica para prendas con variantes y galería multimedia bajo una sola transacción `async with db.admin(...)`, con rollback simétrico ante excepciones de claves foráneas.
- **Razón**: Satisface los requisitos funcionales FR-013 y US2 Escenario 4.

---

## 4. Estado de Verificación de Requisitos Técnicos

| Requisito / Dimensión | Estrategia Técnica | Validación |
|---|---|---|
| **Resolución 42703 Colecciones** | `_clean_collection_data` + Whitelist en `sqlutil.py` | Test unitario con `POST /collections` enviando `{"title": "..."}` |
| **Placeholders SQL** | Parámetros `%s` y `psycopg.sql.Identifier` | Cero `?` en consultas SQL |
| **Cláusulas RETURNING** | `RETURNING *` en `insert_row` y `update_row` | Cero `cursor.lastrowid` |
| **Sincronización OpenAPI** | Ejecución de `scripts/export_openapi.py` y validación con `contract.test.py` | QG-6 aprobado |
| **Deriva de Esquema** | Verificación con `scripts/check_drift.sh` | QG-4 aprobado con 0 diferencias |
