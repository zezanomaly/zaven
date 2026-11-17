# Quickstart & Validation Guide: Auditoría y Persistencia Administrativa

**Feature**: `017-fix-admin-persistence-audit`  
**Date**: 2026-10-31  
**Spec Reference**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)  

---

## 1. Prerrequisitos de Ejecución

1. **Entorno Docker Activo**: Base de datos PostgreSQL en contenedor `zaven-db-1` en ejecución en puerto 5432.
2. **Servidor Backend**: FastAPI ejecutándose en `http://localhost:8000` o ejecutado mediante la suite de tests `pytest`.
3. **Credenciales Administrativas**: Sesión de operador administrativo activa o token mock en entorno de pruebas.

---

## 2. Escenarios de Validación Paso a Paso

### Escenario 1: Creación de Colección con Payload Heterogéneo (`title` vs `name`)
- **Objetivo**: Demostrar la erradicación del fallo SQLSTATE `42703` (`undefined_column`) y la resolución del alias semántico.
- **Acción**:
  ```bash
  curl -X POST http://localhost:8000/admin/v1/collections \
    -H "Content-Type: application/json" \
    -d '{
      "slug": "drop-auditoria-01",
      "title": "Drop Auditoría 01",
      "description": "Colección de prueba para verificación de persistencia",
      "status": "draft"
    }'
  ```
- **Resultado Esperado**:
  - Código HTTP `201 Created`.
  - El cuerpo retornado contiene `"name": "Drop Auditoría 01"`, `"slug": "drop-auditoria-01"`, `"status": "draft"`.
  - Cero registros de `db_error sqlstate=42703` en los logs del servidor.

---

### Escenario 2: Actualización de Colección con Atributo `title` (`PATCH`)
- **Objetivo**: Comprobar que `update_row` no inyecta `title` en la sentencia `UPDATE`.
- **Acción**:
  ```bash
  curl -X PATCH http://localhost:8000/admin/v1/collections/drop-auditoria-01 \
    -H "Content-Type: application/json" \
    -d '{
      "title": "Drop Auditoría 01 - Actualizado"
    }'
  ```
- **Resultado Esperado**:
  - Código HTTP `200 OK`.
  - La colección refleja `"name": "Drop Auditoría 01 - Actualizado"`.

---

### Escenario 3: Publicación con Restricción de Fecha de Lanzamiento
- **Objetivo**: Verificar el mapeo semántico de la restricción `ck_collections_published_requires_launch_at`.
- **Acción (Fallo esperado)**:
  ```bash
  curl -X PATCH http://localhost:8000/admin/v1/collections/drop-auditoria-01 \
    -H "Content-Type: application/json" \
    -d '{ "status": "published", "launch_at": null }'
  ```
- **Resultado Esperado**:
  - Código HTTP `422 Unprocessable Entity`.
  - Código de error semántico: `"code": "launch_at_required"`.
- **Acción (Éxito)**:
  ```bash
  curl -X PATCH http://localhost:8000/admin/v1/collections/drop-auditoria-01 \
    -H "Content-Type: application/json" \
    -d '{ "status": "published", "launch_at": "2026-11-15T18:00:00Z" }'
  ```
- **Resultado Esperado**: Código HTTP `200 OK`.

---

### Escenario 4: Persistencia Atómica de Prenda y Variantes
- **Objetivo**: Comprobar la integridad multi-tabla en el módulo de Piezas.
- **Acción**:
  1. Crear prenda:
     ```bash
     curl -X POST http://localhost:8000/admin/v1/products \
       -H "Content-Type: application/json" \
       -d '{
         "code": "AUD01",
         "slug": "camiseta-auditoria",
         "name": "Camiseta Auditoría",
         "collection_slug": "drop-auditoria-01",
         "price_cop": 85000
       }'
     ```
  2. Asociar variante:
     ```bash
     curl -X POST http://localhost:8000/admin/v1/products/AUD01/variants \
       -H "Content-Type: application/json" \
       -d '{ "color_code": "negro", "size_code": "M" }'
     ```
- **Resultado Esperado**:
  - Prenda creada con código HTTP `201`.
  - Variante creada con código HTTP `201` y SKU `AUD01-NEG-M`.

---

### Escenario 5: Registro de Movimiento en Libro Mayor de Inventario
- **Objetivo**: Verificar la persistencia append-only y la actualización reactiva de existencias.
- **Acción**:
  ```bash
  curl -X POST http://localhost:8000/admin/v1/inventory/movements \
    -H "Content-Type: application/json" \
    -d '{
      "sku": "AUD01-NEG-M",
      "quantity_delta": 25,
      "reason": "restock",
      "reference": "FAC-AUD-001",
      "notes": "Ingreso inicial de prueba de persistencia"
    }'
  ```
- **Resultado Esperado**:
  - Código HTTP `201 Created`.
  - `on_hand_after` refleja exactamente `25` unidades.
  - Registro inmutable generado en `zaven.inventory_movements`.

---

### Escenario 6: Supresión de Interesado y Trazabilidad en Bitácora
- **Objetivo**: Verificar la ejecución de `zaven.anonymize_lead` y la captura automática en `audit.change_log`.
- **Acción**:
  1. Ejecutar anonimización:
     ```bash
     curl -X POST http://localhost:8000/admin/v1/leads/<PUBLIC_ID>/anonymize
     ```
  2. Consultar eventos de auditoría:
     ```bash
     curl -X GET "http://localhost:8000/admin/v1/audit/events?table=leads&action=UPDATE"
     ```
- **Resultado Esperado**:
  - `anonymized: true` retornado con HTTP `200`.
  - Registro en `audit.change_log` reflejando el evento y las columnas afectadas.

---

## 3. Comandos de Verificación Automatizada

### Pruebas de Persistencia del Backend
```bash
# Ejecutar suite de pruebas de catálogo administrativo
pytest backend/api/app/routers/admin/catalog.test.py -v

# Ejecutar suite completa de routers administrativos
pytest backend/api/app/routers/admin/ -v
```

### Verificación de Contratos OpenAPI (Quality Gate QG-6)
```bash
# Exportar esquema formal de OpenAPI actualizado
python backend/api/scripts/export_openapi.py

# Ejecutar pruebas de contrato OpenAPI
pytest backend/api/tests/contract.test.py -v
```

### Verificación de Deriva de Esquema (Quality Gate QG-4)
```bash
# Comprobar que no existe deriva entre el esquema DB y el snapshot esperado
bash scripts/check_drift.sh
```
