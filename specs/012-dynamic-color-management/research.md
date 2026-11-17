# Phase 0 Research: Gestión Dinámica de Colores para Variantes de Prendas

**Feature**: `012-dynamic-color-management`
**Date**: 2026-10-30

## 1. Hallazgos de Ingeniería Inversa y Diagnóstico

### 1.1 Estado Previo en el Frontend
- En [`[code].astro`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/pages/admin/products/[code].astro#L129-L136) y [`detail.astro`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/pages/admin/products/detail.astro#L122-L129), el campo de selección de color para añadir variantes (`<select id="var-color-code">`) contenía opciones fijas en código HTML restringidas a 4 valores (`NEG`, `MAR`, `NAR`, `GRI`).
- El formulario de vinculación de fotografías en la galería (`<select id="media-color">`) duplicaba exactamente esta misma lista estática.
- En [`product-detail.ts`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/scripts/product-detail.ts#L525-L528), el nombre comercial del color se obtenía parseando la cadena de texto de la opción seleccionada mediante `split('(')[1]?.replace(')', '')`, una fragilidad técnica propensa a romperse ante variaciones tipográficas o nuevos colores sin paréntesis.
- No existía un módulo en la navegación lateral para administrar el catálogo cromático de la tienda.

### 1.2 Estado Previo en la Base de Datos y Backend
- La tabla de catálogo [`zaven.colors`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/db/migrations/0002_reference_tables.up.sql#L30-L54) ya fue creada en PostgreSQL con restricciones estrictas de integridad:
  - Clave primaria `id smallint GENERATED ALWAYS AS IDENTITY`.
  - Código único `code text` validado con `CHECK (code ~ '^[A-Z0-9]{2,4}$')` e inmutable mediante disparador `trg_colors_before_update_immutable_code`.
  - Nombre único `name text` validado con `CHECK (btrim(name) <> '')`.
  - Muestra visual `hex_code text` validada con `CHECK (hex_code ~ '^#[0-9A-F]{6}$')`.
  - Estado `is_active boolean NOT NULL DEFAULT true`.
- Las tablas dependientes `zaven.product_variants` y `zaven.product_media` ya cuentan con restricciones de clave foránea `CONSTRAINT fk_product_variants_color_id FOREIGN KEY (color_id) REFERENCES zaven.colors (id) ON DELETE RESTRICT`, garantizando que PostgreSQL bloquea la destrucción física de colores en uso.
- En [`backend/api/app/routers/admin/catalog.py`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api/app/routers/admin/catalog.py), existían endpoints para `POST /admin/v1/colors` y `PATCH /admin/v1/colors/{code}`, pero faltaba el endpoint específico de listado `GET /admin/v1/colors` (solo se exponía dentro del agregado `/reference`) y el endpoint de eliminación `DELETE /admin/v1/colors/{code}` con manejo tipado de conflictos `409 Conflict`.

---

## 2. Decisiones de Diseño y Arquitectura

### Decisión 1: Reutilización del Modelo de Base de Datos sin Migraciones Disruptivas
- **Decisión**: Conservar intacta la tabla `zaven.colors` y sus restricciones de integridad en PostgreSQL 16.
- **Razón**: El esquema preexistente cumple al 100% con los principios de la Constitución de ZAVEN (inmutabilidad, normalización, restricciones de motor y protección referencial `ON DELETE RESTRICT`). No es necesario alterar el DDL de base de datos.
- **Alternativas descartadas**: Crear una tabla nueva `tbl_product_colors` o un tipo ENUM (prohibido explícitamente por la Constitución de ZAVEN y ADR-006).

### Decisión 2: Endpoints REST Completos y Manejo Tipado de Excepciones
- **Decisión**: Enriquecer `backend/api/app/routers/admin/catalog.py` con:
  1. `GET /admin/v1/colors`: Listado ordenado alfabéticamente por nombre, con soporte de filtro query opcional `?is_active=true|false`.
  2. `DELETE /admin/v1/colors/{code}`: Eliminación física que captura `psycopg.errors.ForeignKeyViolation` y la traduce a HTTP `409 Conflict` bajo el formato canónico `ApiError` (`code="color_has_dependencies"`), sugiriendo la inactivación en lugar del borrado.
  3. `POST /admin/v1/colors` y `PATCH /admin/v1/colors/{code}`: Retornan respuestas tipadas y capturan colisiones de unicidad (`uq_colors_code`, `uq_colors_name`) traduciéndolas a HTTP `409 Conflict` (`color_already_exists`).
- **Razón**: Permite al cliente frontend administrar colores con total semántica REST sin recurrir a trucos de bajo nivel.

### Decisión 3: Componente Visual Color Picker con Swatches Accesibles y Modal Integrado
- **Decisión**: Crear un componente visual reutilizable para la selección de color con:
  - Muestras cromáticas (`swatches`) circulares o cuadradas con radio suave, borde delimitador de contraste de 1px (`--color-border-subtle`) para legibilidad en fondos idénticos, y etiqueta accesible.
  - Área táctil mínima de 44px (`--min-touch-target`) para cumplimiento estricto de WCAG 2.1 AA.
  - Estados visuales interactivos: `:hover` con elevación y realce de borde (`var(--color-action)`), seleccionado con anillo exterior de enfoque, y navegación completa por teclado con `:focus-visible`.
  - Estado de carga (`loading skeleton`) mientras se obtienen los datos asíncronos y estado controlado si no hay colores activos.
  - Botón de acceso rápido `+ Nuevo Color` que abre un diálogo modal (`ModalDialog`) ligero para dar de alta un color sin salir de la Ficha Técnica, seleccionándolo automáticamente al guardarse.
- **Razón**: Resuelve de forma ergonómica el requerimiento del usuario, erradicando menús desplegables estáticos y evitando pérdida de contexto durante la parametrización de prendas.

### Decisión 4: Módulo Administrativo Centralizado `/admin/colors`
- **Decisión**: Construir la página `frontend/src/pages/admin/colors.astro` siguiendo los patrones visuales y componentes estándar del backoffice (`AdminLayout`, `AdminPageHeader`, `AdminCard`, `AdminTable`, `ModalDialog`, `AdminBadge`, `AdminButton`):
  - Tabla de colores con columnas: Muestra (Swatch), Código, Nombre comercial, Código Hexadecimal, Estado (Activo/Inactivo) y Acciones.
  - Filtro por estado (Todos, Activos, Inactivos) y buscador por texto.
  - Modal para creación y edición de colores.
  - Botón de acción para conmutar estado (Activar/Inactivar) y eliminar físicamente si no tiene dependencias.
  - Incorporar enlace "Colores" en la barra de navegación lateral (`AdminLayout.astro`).
- **Razón**: Otorga al negocio el control administrativo pleno sobre el catálogo cromático sin requerir intervención en código fuente.

### Decisión 5: Resiliencia Offline y Modo Demostración
- **Decisión**: Extender `frontend/src/lib/demo-seeds.ts` y `frontend/src/lib/demo-storage.ts` para inicializar y gestionar la colección de colores aislada en `sessionStorage` (`zaven:demo:colors`).
- **Razón**: El backoffice de ZAVEN exige operatividad completa en Modo Demostración sin conectividad de red externa.

---

## 3. Conclusiones y Próximos Pasos
No quedan incertidumbres arquitectónicas pendientes (`NEEDS CLARIFICATION: 0`). El diseño satisface el 100% de los criterios del checklist y se procede a la Fase 1: Modelado de Datos y Contratos de Interfaz.
