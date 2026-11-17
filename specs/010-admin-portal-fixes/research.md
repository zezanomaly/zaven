# Technical Research & Architectural Decisions: Auditoría Funcional y Mejoras del Sitio Administrador

**Feature Branch**: `010-admin-portal-fixes` | **Date**: 2026-10-29 | **Status**: Completed

Este documento consolida las decisiones técnicas, patrones de diseño y alternativas evaluadas para resolver las novedades identificadas en el Sitio Administrador y garantizar las mejoras funcionales y de experiencia de usuario.

---

## 1. Resolución Dinámica de Ficha Técnica de Piezas (Eliminación del 404)

### Contexto y Causa Raíz
En la pantalla de catálogo de piezas, al hacer clic en "Ficha Técnica" sobre prendas con códigos creados en base de datos o con códigos como `DIST`, el sistema devolvía:
`404: Not found - Path: /admin/products/DIST`
Esto ocurría porque `astro.config.mjs` utiliza `output: 'static'`, y la ruta dinámica `frontend/src/pages/admin/products/[code].astro` tenía una función `getStaticPaths()` con solo 4 códigos fijos (`DRP01-TEE01`, `DRP01-TEE02`, `DRP02-HD01`, `DRP03-JK01`). Cualquier otro código provocaba un error 404 a nivel de servidor Astro antes de ejecutar cualquier script cliente.

### Decisión Técnica
1. Crear una página estática universal dedicada: `frontend/src/pages/admin/products/detail.astro`.
   - Esta página no requiere `getStaticPaths()`.
   - Extrae el código de la prenda desde el parámetro de búsqueda `?code=...` (patrón probado y funcional en `publish.astro?code=...`) con fallback a pathname.
2. Actualizar los enlaces en `frontend/src/pages/admin/products/index.astro` y `frontend/src/scripts/products.ts` para que apunten a `/admin/products/detail?code=${encodeURIComponent(product.code)}`.
3. Crear `frontend/src/pages/404.astro` con script de enrutamiento que intercepte cualquier petición a `/admin/products/:code` y la redirija limpiamente a `/admin/products/detail?code=:code`, garantizando que si un usuario ingresa directamente `/admin/products/DIST` en el navegador, la ficha técnica cargue de forma transparente.
4. Validar en `product-detail.ts` el patrón del código `^[A-Z0-9_-]{3,30}$` y, si la pieza no existe en la base de datos o en el almacenamiento demo, desplegar un estado controlado de "Pieza no encontrada" con botón de retorno al catálogo.

### Rationale
- Garantiza soporte para el 100% de los códigos dinámicos presentes y futuros sin listas cerradas.
- Mantiene la arquitectura de generación estática de Astro 5 sin introducir dependencias de servidor Node (`@astrojs/node`) ni costos operativos adicionales.

### Alternativas Consideradas
- **Migrar Astro a SSR completo (`output: 'server'`)**: Rechazado por complejidad innecesaria, requerir reconfigurar contenedores de producción y aumentar la superficie de ataque.
- **Consultar la base de datos dentro de `getStaticPaths()`**: Rechazado porque en producción estática `getStaticPaths` solo se ejecuta durante el build y no resolvería prendas añadidas en tiempo de ejecución.

---

## 2. API de Eventos y Modal Comparativo de Diferencias (Diff) en Auditoría

### Contexto y Causa Raíz
Al presionar el botón "Ver Diff" en la bitácora de auditoría, no ocurría ninguna acción.
La causa raíz identificada es que `frontend/src/lib/api.ts` invocaba el endpoint `/audit/activity`, el cual ejecuta una consulta de agregación (`Q32_activity_by_actor`) que agrupa por operador y tabla devolviendo conteos de cambios, pero sin identificador individual (`entry.id`), sin `record_id`, sin `old_values` ni `new_values`. En consecuencia, el script `audit.ts` generaba botones con `data-id=""` y la búsqueda en memoria fallaba.

### Decisión Técnica
1. En `backend/api/app/routers/admin/ops.py`, crear el endpoint administrativo:
   `GET /audit/events`
   - Parámetros de consulta: `table` (opcional), `action` (opcional, pattern `^(INSERT|UPDATE|DELETE)$`), `actor` (opcional), `limit` (10-100, default 50), `offset` (default 0).
   - Consulta SQL:
     ```sql
     SELECT id, changed_at, actor, table_name, record_id, action, changed_columns,
            old_data AS old_values, new_data AS new_values
       FROM audit.change_log
      WHERE (%s::text IS NULL OR table_name = %s)
        AND (%s::text IS NULL OR action = %s)
        AND (%s::text IS NULL OR actor ILIKE '%' || %s || '%')
      ORDER BY changed_at DESC, id DESC
      LIMIT %s OFFSET %s;
     ```
2. En `backend/api/app/schemas_admin.py`, formalizar el esquema `ChangeLogEntryOut` con campos `id`, `changed_at`, `actor`, `table_name`, `record_id`, `action`, `changed_columns`, `old_values` y `new_values`.
3. En `frontend/src/lib/api.ts`, actualizar `getAuditLog()` para invocar `/audit/events`.
4. En `frontend/src/lib/demo-storage.ts`, asegurar que `getAuditLog()` devuelva los registros con `id`, `old_values` y `new_values` estructurados.
5. En `frontend/src/scripts/audit.ts`, enlazar el botón `btn-view-diff` con delegación de eventos y desplegar el modal `#modal-audit-detail` presentando la comparación lado a lado:
   - Para `UPDATE`: tabla de diferencias destacando solo las columnas mutadas (`changed_columns`), mostrando el valor anterior vs. el valor nuevo.
   - Para `INSERT`: ficha de datos creados indicando "Registro inicial (sin valores previos)".
   - Para `DELETE`: ficha de datos suprimidos con aviso de eliminación.
   - Aplicar la función `maskSensitiveRecord()` sobre ambos estados para enmascarar correos personales (`[redacted]` y ofuscación), salvaguardando la Ley 1581 (Habeas Data).

### Rationale
- Brinda a los administradores trazabilidad forense real y transparente.
- Protege la privacidad de datos personales en cumplimiento con el Principio IV de la Constitución.

### Alternativas Consideradas
- **Invocar `GET /audit/records/{table}/{record_id}` bajo demanda al hacer clic**: Descartado por requerir una petición de red adicional por cada apertura de modal y generar latencia innecesaria.

---

## 3. Control de Movimiento de Inventario Unificado (Cabecera y Fila)

### Contexto y Causa Raíz
Al presionar `+ MOVIMIENTO` en inventario, no ocurría ninguna acción.
Causas identificadas:
- La cabecera `AdminPageHeader` de `inventory.astro` carecía del botón `+ Movimiento` (a diferencia de Colecciones y Piezas).
- En la tabla de existencias, si el listado estaba vacío o tardaba en sincronizarse, el operador no disponía de ningún control para registrar entradas iniciales de taller.
- El modal requería obligatoriamente un `variant_id` precargado y carecía de selector de variante cuando se abría de forma global.

### Decisión Técnica
1. Añadir el botón principal en la cabecera de `frontend/src/pages/admin/inventory.astro`:
   ```astro
   <AdminPageHeader title="CONTROL DE INVENTARIO" description="...">
     <AdminButton id="btn-open-create-movement" variant="primary">
       + Movimiento
     </AdminButton>
   </AdminPageHeader>
   ```
2. En el modal `#modal-movement`, incorporar un selector desplegable de variante `#mov-variant-select` que se active cuando se abre desde la cabecera. Al abrirse desde una fila específica de la tabla, dicho selector se fija automáticamente en la variante de la fila.
3. Implementar delegación de eventos en `frontend/src/scripts/inventory.ts` sobre el contenedor de la tabla para capturar clics en `.btn-open-mov` de forma infalible, incluso tras búsquedas y re-renderizados.
4. Robustecer el cálculo reactivo en cliente:
   - `saldo_proyectado = on_hand + delta`
   - Bloquear el botón de envío y alertar con mensaje asertivo:
     - Si `delta == 0`: "La variación de unidades no puede ser igual a 0."
     - Si `saldo_proyectado < 0`: "Rechazado: La baja solicitada excede las existencias físicas en bodega."
     - Si no se selecciona motivo: "Debe seleccionar un motivo contable justificado."

### Rationale
- Cumple con la regla inquebrantable de saldos no negativos del Principio I de la Constitución.
- Facilita la operación continua de bodega tanto por referencia directa como por entrada global.

---

## 4. Gestión Integral de Imágenes en Catálogo y Formularios

### Contexto y Causa Raíz
El administrador no disponía de controles visuales en los listados de prendas, ni en el modal de nueva prenda rápida, ni en colecciones, limitando la gestión multimedia únicamente a la pestaña interna de la ficha técnica.

### Decisión Técnica
1. **Miniatura en Tabla de Piezas**:
   - Incorporar la columna "Foto" en `AdminTable` de `products/index.astro`.
   - Renderizar una miniatura de 44x44px con la imagen de portada (`is_cover=true`) o un placeholder armónico si la prenda no posee fotos asociadas aún.
2. **Carga en Modal de Registro Rápido**:
   - Enriquecer el modal `#modal-create-product` con controles opcionales para:
     - Selector de archivo de imagen (WebP, AVIF, JPEG, PNG, SVG; máx. 10 MB = 10,485,760 bytes).
     - Selector de color de variante asociada (`NEG`, `MAR`, `NAR`, `GRI`).
     - Campo de texto alternativo descriptivo obligatorio (o casilla de verificación decorativa).
   - Tras crear la prenda vía API, el script sube automáticamente el archivo mediante `POST /admin/v1/media/upload` y lo vincula como portada del color seleccionado.
3. **Manejo de Fallos Parciales en Lotes**:
   - En la Ficha Técnica (pestaña Galería), cuando se cargan múltiples archivos y uno resulta rechazado (por formato o peso >10 MB), los archivos válidos se persisten y se emite un reporte individualizado de los archivos fallidos sin abortar la operación.

### Rationale
- Elimina la desconexión visual del catálogo.
- Cumple estrictamente con la restricción de almacenamiento de binarios fuera de PostgreSQL (Cloudinary) y la accesibilidad obligatoria de `alt_text`.

---

## 5. Arquitectura del Controlador de Tablas Reutilizable (`TableController`)

### Decisión Técnica
Crear el módulo TypeScript `frontend/src/lib/table-controller.ts` para orquestar de manera unificada y testeable todas las tablas del panel administrativo (`products`, `inventory_levels`, `inventory_movements`, `audit`, `collections`, `leads`).

Funcionalidades del controlador:
1. **Paginación**:
   - Tamaños configurables: 10, 25, 50 (predeterminado: 10 registros por página).
   - Navegación: Primera, Anterior, Siguiente, Última.
   - Indicador accesible: "Mostrando X-Y de Z registros" con atributos `aria-label="Paginación"` y `aria-current="page"`.
2. **Scroll Responsivo y Encabezados Fijos**:
   - Contenedor `.table-scroll-container` con `overflow-x: auto` y `overflow-y: auto` (hasta `max-height: 65vh`).
   - Encabezados con `position: sticky; top: 0; z-index: 10; background-color: var(--color-superficie-elevada)`.
3. **Ordenamiento Interactivo**:
   - Clic en encabezados con atributo `data-sort-key`.
   - Alternancia cíclica: ascendente (▲) -> descendente (▼) -> neutro.
   - Actualización del atributo ARIA: `aria-sort="ascending"` o `aria-sort="descending"`.
4. **Filtros y Búsqueda Reactiva**:
   - Búsqueda en texto libre con ejecución reactiva menor a 200 ms.
   - Reinicio automático a página 1 al modificar cualquier filtro o criterio de búsqueda.
   - Sincronización bidireccional con `window.location.search` (`URLSearchParams`) para que los filtros persistan al recargar la pantalla.
5. **Los 4 Estados de Interfaz**:
   - `loading`: Filas animadas tipo skeleton (`.skeleton-row`).
   - `success`: Celdas de datos con formateadores de texto, moneda y badges.
   - `empty`: Mensaje descriptivo con botón para "Limpiar filtros".
   - `error`: Banner de alerta no intrusivo con botón "Reintentar".

### Rationale
- Reutilización DRY: evita duplicar lógica de ordenamiento y paginación en 6 scripts independientes.
- Facilidad de prueba: Vitest puede probar el `TableController` de forma 100% aislada sin depender del DOM del navegador.

---

## 6. Sistema de Tooltips Accesibles Anti-Desbordamiento

### Decisión Técnica
1. Implementar la utilidad `frontend/src/lib/tooltip.ts` activada mediante atributos de datos `data-tooltip="Mensaje contextual"`.
2. Detección de activación:
   - Puntero: eventos `mouseenter` y `mouseleave`.
   - Teclado: eventos `focus` y `blur` sobre cualquier elemento interactivo (`button`, `a`, `input`, `select`).
3. Algoritmo de posicionamiento inteligente anti-desbordamiento:
   - Calcula las coordenadas del elemento disparador mediante `getBoundingClientRect()`.
   - Por defecto se ubica centrado en la parte superior.
   - Si la distancia al borde superior del viewport es menor a 40px, conmuta automáticamente a la parte inferior.
   - Si desborda lateralmente hacia la derecha o izquierda, ajusta el desplazamiento para mantenerse dentro de los márgenes de la ventana con al menos 12px de holgura.
4. Accesibilidad:
   - Inyecta `role="tooltip"` y enlaza `aria-describedby` con el ID temporal del tooltip generado.

---

## 7. Paleta Cromática y Normalización de Badges Semánticos

### Decisión Técnica
Definir estilos semánticos en `frontend/src/styles/components/` integrados en `@layer components` y mapeados con tokens de `_semantic-dark.css` y `_semantic-light.css`:

| Estado / Operación | Clase CSS | Fondo | Borde / Texto | Ratio Contraste (WCAG AA) | Módulos Donde Aplica |
|---|---|---|---|:---:|---|
| Activo / Publicado / Normal / INSERT | `.badge-success` | `--color-exito-bg` | `--color-exito` | ≥ 4.5:1 | Colecciones (`published`), Piezas (`published`), Inventario (`Normal / Óptimo`), Leads (`confirmed`), Auditoría (`INSERT`) |
| Próximo / Borrador / Crítico / UPDATE | `.badge-warning` | `--color-alerta-bg` | `--color-naranja` | ≥ 4.5:1 | Colecciones (`upcoming`, `draft`), Piezas (`draft`), Inventario (`Stock Crítico`), Leads (`pending`), Auditoría (`UPDATE`) |
| Archivado / Inactivo | `.badge-neutral` | `--color-gris-850` | `--color-gris-300` | ≥ 4.5:1 | Colecciones (`archived`), Piezas (`archived`), Leads (`unsubscribed`, `anonymized`) |
| Agotado / Suprimido / DELETE | `.badge-danger` | `--color-error-bg` | `--color-error` | ≥ 4.5:1 | Inventario (`Agotado`), Auditoría (`DELETE`) |

Regla matemática objetiva para inventario:
- `saldo == 0` -> `.badge-danger` ("Agotado")
- `0 < saldo <= low_stock_threshold` -> `.badge-warning` ("Stock Crítico")
- `saldo > low_stock_threshold` -> `.badge-success` ("Normal")
