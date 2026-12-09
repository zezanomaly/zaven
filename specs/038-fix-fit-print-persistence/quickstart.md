# Quickstart & Validation Guide: Persistencia de Corte / Fit y Técnica de Impresión Gráfica

**Feature**: `038-fix-fit-print-persistence`  
**Date**: 2026-12-08  
**References**: [spec.md](spec.md) · [data-model.md](data-model.md) · [contracts/admin-product-fit-print-api.md](contracts/admin-product-fit-print-api.md)

---

## 1. Prerrequisitos del Entorno

- **Backend**: Python 3.12+ con entorno virtual en `backend/api/.venv` y PostgreSQL 16 activo (o Docker Compose `db` saludable).
- **Frontend**: Node.js 20+ con dependencias instaladas en `frontend/node_modules`.
- **Esquema BD**: Sin nuevas migraciones; verificar que la base de datos tiene aplicadas hasta la migración vigente (`0011_reference_catalogs` o posterior).

---

## 2. Comandos de Verificación Automatizada (Quality Gates)

### 2.1 Backend — Pruebas Unitarias, Integración y Contrato (QG-2, QG-3)
```powershell
# Pruebas unitarias de servicio de catálogo y esquemas
pytest backend/api/tests/admin/test_catalog_service.py backend/api/tests/test_admin_catalogs.py -v

# Suite completa backend
pytest backend/api/tests -v

# Verificación estática de tipos
pyright backend/api/app
```

### 2.2 Frontend — Pruebas Unitarias, Build y Tipos (QG-2, QG-3)
```powershell
# Pruebas focalizadas de product-detail (state, catalogs, forms, render, demo-storage)
npm test --prefix frontend -- src/scripts/product-detail/state.test.ts src/scripts/product-detail/catalogs.test.ts src/scripts/product-detail.test.ts

# Suite completa Vitest
npm test --prefix frontend

# Verificación de tipos Astro y compilación
npm run check --prefix frontend
npm run build --prefix frontend
```

### 2.3 Compuerta Adversarial — 3 Corridas Consecutivas Limpias (QG-7 / SC-009)
```powershell
# Backend (Hypothesis) — ejecutar 3 corridas consecutivas
for ($i = 1; $i -le 3; $i++) {
  Write-Host "=== Backend Adversarial Run $i/3 ==="
  pytest tests/adversarial/catalog_write -v
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

# Frontend (fast-check) — ejecutar 3 corridas consecutivas
for ($i = 1; $i -le 3; $i++) {
  Write-Host "=== Frontend Adversarial Run $i/3 ==="
  npm test --prefix frontend -- src/tests/product-fit-print-adversarial.test.ts
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
```

### 2.4 Integridad de Esquema y OpenAPI (QG-4, QG-6)
- Confirmar 0 drift de esquema (`scripts/check_drift.sh` si aplica en entorno bash/WSL).
- Regenerar y verificar `backend/api/openapi.json` ejecutando `python backend/api/scripts/export_openapi.py` sincronizado con los esquemas actualizados de `ProductFields` / `ProductPatch` / `ProductCreate`.

---

## 3. Escenarios de Validación End-to-End (Manual / QA)

| Escenario | Pasos de Validación | Resultado Esperado | Trazabilidad |
|---|---|---|---|
| **E2E-1: Selección, persistencia y auditoría inmediata** | Abrir `/admin/products/detail?code=<PIEZA_BORRADOR>` con todos los requisitos excepto Corte / Fit y Técnica de Impresión. Seleccionar una opción activa en ambos desplegables y pulsar **Guardar datos generales**. | En red, `PATCH /admin/v1/products/{code}` incluye únicamente `fit_type_id` y `print_technique_id` (sin `*_code: null`), responde `200 OK`, actualiza el resumen de auditoría (`is_publishable = true`, `issues = []`) en `<= 2 s` sin recargar, habilita publicación y conserva ambos valores tras recargar `F5`. Flujo completo en `< 30 s`. | `SC-001`, `SC-002`, `SC-005` |
| **E2E-2: Guardado parcial y limpieza explícita en borrador** | En una pieza `draft`, guardar solo Corte / Fit dejando Técnica vacía; luego limpiar Corte / Fit eligiendo la opción vacía y guardar. | El primer guardado persiste Corte / Fit y deja solo Técnica como faltante en auditoría; la limpieza explícita persiste vacío (`null`) y vuelve a bloquear publicación indicando ambos faltantes. | `FR-001`, `FR-008`, `SC-006` |
| **E2E-3: Bloqueo de vaciado en pieza publicada** | En una pieza `published`, intentar seleccionar opción vacía en Corte / Fit o Técnica y guardar. | Rechazo atómico (`422`) con mensaje objetivo en español indicando que la pieza está publicada y nombrando el campo obligatorio afectado; la pieza permanece consistente y las selecciones siguen visibles. | `FR-009`, `SC-007` |
| **E2E-4: Defensa dual, conflicto, formato y vigencia** | Enviar vía API: (a) `{fit_type_id: <id>, fit_type_code: null}`, (b) `{fit_type_id: <id1>, fit_type_code: "<code2>"}`, (c) `{fit_type_id: 0}`, (d) `{fit_type_id: 99999}`, (e) opción inactiva nueva. | (a) `200 OK` persiste `<id1>`; (b) `422 reference_conflict`; (c) `422 validation_error`; (d) `404 fit_type_not_found`; (e) `422 fit_type_inactive`. Todos con mensaje en español nombrando el campo y 0 cambios parciales. | `FR-003`, `FR-005`, `SC-003` |
| **E2E-5: Catálogo caído / vacío y omisión parcial** | Simular fallo `500` al cargar `fit-types` en una pieza que ya tiene `fit_type_id` guardado; editar el título y pulsar **Guardar datos generales**. | `#detail-fit-type` muestra error en español con botón `Reintentar`, permanece deshabilitado y se omite del `PATCH`; el título se guarda y `fit_type_id` previo permanece intacto. | `FR-015`, `FR-016`, `SC-004` |
| **E2E-6: Timeout, doble clic, sesión expirada y Modo Demo** | (a) Simular demora `> 10 s` o desconexión al guardar; (b) pulsar doble clic rápido; (c) invalidar cookie de sesión y guardar; (d) repetir E2E-1 en Modo Demostración. | (a) Libera botón, conserva selecciones, alerta en español con foco accesible e idempotencia al reintentar; (b) 1 solo envío en vuelo; (c) rechazo seguro con aviso de sesión expirada; (d) Modo Demo persiste sin pérdida en `sessionStorage`. | `SC-008`, `Assumptions` |
