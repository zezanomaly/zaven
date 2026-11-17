# Research & Architectural Decisions: Corrección Integral del Proceso de Auditoría y Ficha Técnica

**Feature**: `022-piece-audit-remediation`
**Status**: Completed

Este documento consolida los hallazgos de ingeniería inversa, las decisiones arquitectónicas adoptadas y el análisis de alternativas para la remediación integral del proceso de auditoría y ficha técnica.

---

## Decisión 1: Reutilización del Modelo de Datos Existente en PostgreSQL

- **Decisión**: No crear tablas nuevas ni alterar el esquema existente de `zaven.products`. Reutilizar directamente las columnas nativas de la tabla: `fit_type_id`, `print_technique_id`, `fabric_composition`, `fabric_weight_gsm`, `care_instructions`, `specs_verified_at` y `size_chart_id`.
- **Racionalidad**: La inspección técnica demostró que la migración base `0003_catalog.up.sql` ya contemplaba todas las columnas necesarias con sus restricciones `CHECK` y claves foráneas correspondientes. Introducir nuevas columnas o tablas auxiliares generaría duplicidad, inconsistencia con los triggers de publicación diferida (`ctg_products_published_integrity`) y violación del Principio III (Simplicidad y KISS) de la Constitución.
- **Alternativas Evaluadas**:
  - *Alternativa A (Rechazada)*: Crear una tabla separada `product_datasheet` (1:1 con `products`). Se descartó porque dispersa la integridad referencial y rompe la vista nativa `v_admin_product_readiness`.
  - *Alternativa B (Rechazada)*: Almacenar los datos técnicos en un campo `metadata jsonb`. Se descartó porque anula las restricciones tipadas en motor de BD y complica las consultas SQL directas.

---

## Decisión 2: Consumo Unificado de Referencias Técnicas (`GET /admin/v1/reference`)

- **Decisión**: Implementar el método `api.getReference()` en [`frontend/src/lib/api.ts`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/lib/api.ts) para consumir el endpoint ya existente `GET /admin/v1/reference`, el cual entrega de forma centralizada `sizes`, `colors`, `fit_types` y `print_techniques`.
- **Racionalidad**: El backend FastAPI ya expone este endpoint en [`routers/admin/catalog.py`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api/app/routers/admin/catalog.py). Consumirlo directamente en una sola petición HTTP evita round-trips innecesarios y garantiza la regla de gobernanza de no duplicar endpoints.
- **Alternativas Evaluadas**:
  - *Alternativa A (Rechazada)*: Crear endpoints dedicados `GET /admin/v1/fit-types` y `GET /admin/v1/print-techniques`. Se descartó porque duplicaría lógica ya resuelta en `catalog_service.get_reference_data`.
  - *Alternativa B (Rechazada)*: Hardcodear las opciones de corte y técnica en el HTML/TypeScript del frontend. Se descartó taxativamente porque violaría la autoridad de base de datos y causaría errores 422 si la BD evoluciona.

---

## Decisión 3: Estructura de Captura, Validación y Persistencia en Datos Generales

- **Decisión**:
  1. En [`detail.astro`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/pages/admin/products/detail.astro): Añadir dos selectores dinámicos (`#detail-fit-type` y `#detail-print-technique`), dos inputs para composición y gramaje (`#detail-fabric` y `#detail-weight`), un textarea para cuidados (`#detail-care`) y un interruptor accesible con checkbox (`#detail-specs-verified`).
  2. En [`state.ts`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/scripts/product-detail/state.ts): Extender `buildProductPatchPayload` para validar rangos numéricos: `price_cop >= 1000`, `fabric_weight_gsm BETWEEN 1 AND 1000`, `care_instructions.length <= 1000`.
  3. En [`forms.ts`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/scripts/product-detail/forms.ts): Enviar el payload a `api.updateProduct(code, payload)` y rehidratar el formulario tras el guardado.
- **Racionalidad**: Los esquemas Pydantic v2 `ProductPatch` y `ProductOut` en FastAPI ya mapean `fit_type_code`, `print_technique_code`, `fabric_composition`, `fabric_weight_gsm`, `care_instructions` y la conversión booleana de `specs_verified` hacia `specs_verified_at = now()`.
- **Alternativas Evaluadas**:
  - *Alternativa A (Rechazada)*: Formulario multi-paso modal. Se descartó porque fragmenta la experiencia de edición en la pestaña de Datos Generales.

---

## Decisión 4: Orquestación Asíncrona Concurrente en la Auditoría (`publish/init.ts`)

- **Decisión**: Modificar `loadData()` en [`frontend/src/scripts/publish/init.ts`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/scripts/publish/init.ts) para consultar concurrentemente mediante `Promise.allSettled`:
  ```ts
  const [productRes, collectionsRes, chartsRes, variantsRes, mediaRes] = await Promise.allSettled([
    api.getProductByCode(currentCode),
    api.getCollections(),
    api.getSizeCharts(),
    api.getVariants(currentCode),
    api.getProductMedia(currentCode)
  ]);
  ```
- **Racionalidad**: La causa raíz técnica primordial de que los criterios 7, 8 y 9 fallaran con '✗' era que `loadData` nunca consultaba las variantes ni el multimedia de la prenda, dejando `product.variants` y `product.media` como `undefined`. Al cargarlos en paralelo, la auditoría obtiene la fotografía completa de la prenda en un solo ciclo de red (< 1s).
- **Alternativas Evaluadas**:
  - *Alternativa A (Rechazada)*: Modificar el backend para que `GET /products/{code}` devuelva variantes y media anidadas. Se descartó porque violaría el diseño REST desacoplado de la API de ZAVEN y afectaría el rendimiento de los listados y la caché.

---

## Decisión 5: Lógica de Evaluación Definitiva de los Nueve Criterios (`evaluateRequirements`)

- **Decisión**: Refactorizar la función pura `evaluateRequirements(product, sizeCharts, variants, media)` en [`publish/init.ts`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/scripts/publish/init.ts) con las siguientes condiciones estrictas:
  1. **Precio Comercial**: `typeof product.price_cop === 'number' && product.price_cop >= 1000`.
  2. **Corte / Fit**: `Boolean(product.fit_type_id || product.fit_type_code)`.
  3. **Técnica de Impresión**: `Boolean(product.print_technique_id || product.print_technique_code)`.
  4. **Composición y Gramaje**: `Boolean(product.fabric_composition?.trim()) && typeof product.fabric_weight_gsm === 'number' && product.fabric_weight_gsm > 0`.
  5. **Instrucciones de Cuidado**: `Boolean(product.care_instructions?.trim())`.
  6. **Verificación Humana**: `Boolean(product.specs_verified_at)`.
  7. **Variantes Activas con SKU**: `activeVariants.length > 0 && activeVariants.every(v => typeof v.sku === 'string' && /^ZVN-[A-Z0-9]{2,8}-[A-Z0-9]{2,4}-[A-Z0-9]{1,4}$/.test(v.sku))`.
  8. **Portada por Cada Color**: Identificar el conjunto de `activeColorCodes` de las variantes activas. Requiere `activeColorCodes.size > 0` y que cada color de dicho conjunto tenga al menos una imagen en `media` con `role === 'cover'` (o `is_cover === true`) vinculada a dicho color.
  9. **Guía de Tallas Completa**: Requiere `product.size_chart_id` asignado y que la guía correspondiente contenga medidas de ancho y largo válidos (`width_cm > 0` y `length_cm > 0`) para todas las tallas presentes en las variantes activas (`activeSizes.every(size => measuredSizes.has(size))`).
- **Racionalidad**: Cada regla se alinea exactamente con la especificación de negocio y con la función en motor de base de datos `product_publication_issues()`.

---

## Decisión 6: Navegación Correctiva Asistida mediante Anclas Hash

- **Decisión**: Los enlaces de acción correctiva en el checklist de auditoría (`.req-action-link`) dirigirán con precisión a la pestaña correspondiente de la Ficha Técnica utilizando fragmentos de ancla hash:
  - Criterios 1 a 6 -> `/admin/products/detail?code={CODE}#datos`
  - Criterio 7 -> `/admin/products/detail?code={CODE}#variantes`
  - Criterio 8 -> `/admin/products/detail?code={CODE}#imagenes`
  - Criterio 9 -> `/admin/products/detail?code={CODE}#guia-tallas`
- **Racionalidad**: Permite al catalogador saltar directamente a la sección que requiere subsanación, mejorando drásticamente el flujo de trabajo editorial y evitando desorientación.

---

## Decisión 7: Estrategia de Pruebas Unitarias y de Integración

- **Decisión**:
  - Crear [`frontend/src/scripts/publish.test.ts`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/scripts/publish.test.ts) testeando unitariamente `evaluateRequirements` con una matriz exhaustiva de 15 casos de prueba (cubriendo escenarios aprobados, pendientes, bordes de gramaje, colores sin portada y guías incompletas).
  - Extender [`frontend/src/scripts/product-detail.test.ts`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/scripts/product-detail.test.ts) para verificar la captura y persistencia de los 5 campos y `specs_verified`.
  - Extender [`backend/api/app/routers/admin/catalog.test.py`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api/app/routers/admin/catalog.test.py) verificando el `PATCH` completo de especificaciones técnicas y la confirmación diferida de publicación.
