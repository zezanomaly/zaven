# Feature Specification: HU-STYLES-001 - Modularizar global.css hacia una arquitectura CSS por capas

**Feature Branch**: `refactor/css-global-modular`

**Created**: 2026-10-28

**Status**: Draft

**Input**: User description: "Historia de Usuario: HU-STYLES-001 - Modularizar global.css hacia una arquitectura CSS por capas. Como Desarrollador Frontend del proyecto ZAVEN quiero refactorizar el archivo frontend/src/styles/global.css dividiéndolo en módulos CSS organizados por responsabilidad y convirtiéndolo en un simple orquestador de imports para reducir su tamaño, mejorar la legibilidad, facilitar el mantenimiento y permitir escalar el sistema de estilos sin inflarlo con nuevas reglas en un único archivo."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Modularización Estructural y Orquestación por Capas (Priority: P1)

Como Desarrollador Frontend del proyecto ZAVEN, quiero que los estilos globales de la aplicación estén divididos en módulos independientes según su responsabilidad (`base/`, `typography/`, `components/`, `utilities/`) y orquestados mediante capas nativas de cascada (`@layer`), para que el archivo `global.css` actúe exclusivamente como punto de entrada limpio, predecible y fácil de mantener sin colisiones de especificidad.

**Why this priority**: Es la necesidad estructural fundamental del refactor. Centralizar más de 400 líneas en un solo archivo monolítico aumenta la deuda técnica, eleva el riesgo de colisiones de especificidad involuntarias y dificulta la evolución ágil del sistema de diseño.

**Independent Test**: Puede validarse de forma autónoma inspeccionando que `frontend/src/styles/global.css` contenga exclusivamente declaraciones de capas e importaciones de fuentes y módulos secundarios, sumando menos de 80 líneas de código, y confirmando que la aplicación compila y enlaza todas las reglas de estilo en el orden de cascada correcto.

**Acceptance Scenarios**:

1. **Given** el archivo `frontend/src/styles/global.css` en el proyecto, **When** un desarrollador lo abre para inspección o mantenimiento, **Then** comprueba que no contiene declaraciones directas de selectores o propiedades de componentes, sino únicamente la definición de `@layer` (`reset`, `base`, `tokens`, `typography`, `components`, `utilities`, `overrides`) y los `@import` correspondientes a cada capa.
2. **Given** los estilos base, tipográficos, de componentes y utilidades del sistema, **When** se organizan en el árbol de archivos bajo `frontend/src/styles/`, **Then** se distribuyen sin duplicaciones en sus módulos asignados (`base/reset.css`, `base/focus.css`, `base/a11y.css`, `typography/typography.css`, `components/buttons.css`, `components/forms.css`, `components/cards.css`, `components/tables.css`, `components/badges.css`, `components/alerts.css`, `components/dialog.css`, `utilities/loaders.css`).
3. **Given** un nuevo componente o ajuste de estilo en desarrollo, **When** se modifica un módulo específico (por ejemplo, `components/buttons.css`), **Then** el cambio queda acotado a dicho archivo sin alterar la precedencia de cascada de las capas base ni de utilidades.

---

### User Story 2 - Preservación Visual Idéntica y Compatibilidad de Temas (Priority: P1)

Como Operador o Administrador del Backoffice de ZAVEN, quiero que la apariencia visual de todas las pantallas administrativas (`/admin/dashboard`, `/admin/login`, `/admin/products`, etc.) conserve con absoluta exactitud sus dimensiones, tipografías, colores, contrastes, espaciados y estados interactivos (*hover*, *active*, *disabled*) en ambos modos (Dark Mode y Light Mode), para continuar operando la plataforma con total familiaridad y sin regresiones visuales.

**Why this priority**: Un refactor arquitectónico no debe introducir cambios perceptuales accidentales ni alterar la experiencia visual o funcional del usuario final.

**Independent Test**: Puede verificarse navegando por todas las pantallas del panel administrativo en temas claro y oscuro, realizando pruebas de regresión visual frente a la versión previa y certificando que no existen discrepancias cromáticas, de espaciado o alineación.

**Acceptance Scenarios**:

1. **Given** cualquier vista del panel administrativo (`/admin/dashboard`, `/admin/products`, `/admin/login`), **When** se visualiza en modo oscuro (*Dark Mode*), **Then** los botones, tablas de datos, tarjetas métricas, campos de formulario y banners mantienen exactamente el mismo esquema de color, radio de borde, tipografía y espaciado que antes del refactor.
2. **Given** la misma vista en modo claro (*Light Mode*), **When** se conmuta el tema visual mediante el control interactivo o preferencia del sistema, **Then** todos los componentes adaptan sus tonos respetando los tokens semánticos correspondientes sin fugas de estilos oscuros ni parpadeos.
3. **Given** los estados interactivos de controles (.btn, campos de formulario, filas de tablas), **When** el cursor pasa sobre ellos (*hover*), se accionan o presionan (*active*) o se desactivan (*disabled*), **Then** responden con las transiciones, cambios de color y opacidades definidas originalmente en el sistema de diseño (garantizando cobertura explícita para estados *hover*, *active* y *disabled*).

---

### User Story 3 - Preservación Estricta de Accesibilidad y Preferencias del Usuario (Priority: P2)

Como usuario que interactúa mediante tecnologías de asistencia o navegación exclusiva por teclado, o que tiene sensibilidad al movimiento, quiero que el anillo de enfoque accesible (`:focus-visible`) y el soporte para `prefers-reduced-motion` sigan funcionando de forma idéntica e ininterrumpida, para que la interfaz siga siendo inclusiva y cumpla los estándares WCAG AA.

**Why this priority**: Las reglas de accesibilidad global protegen a usuarios con necesidades específicas de navegación. Su desacoplamiento modular en archivos dedicados no debe alterar su eficacia global ni su prioridad en cascada.

**Independent Test**: Puede validarse navegando por teclado (tecla Tab) a lo largo de formularios y botones para verificar el contorno de enfoque visible de 2px con desfase de 2px, y simulando en el navegador la preferencia `prefers-reduced-motion: reduce` para constatar que todas las animaciones y transiciones se anulan instantáneamente.

**Acceptance Scenarios**:

1. **Given** un operador navegando con teclado a través de la pantalla de inicio de sesión o tablas administrativas, **When** el foco recae sobre cualquier botón, enlace o campo de entrada, **Then** se proyecta con nitidez el contorno `:focus-visible` reglamentario con color `--color-focus` y separación de 2px.
2. **Given** un entorno de usuario con la opción de sistema operativo `prefers-reduced-motion: reduce` habilitada, **When** se ejecutan transiciones o se muestra un elemento con animación (como `.skeleton`), **Then** la duración de las animaciones y transiciones se reduce a un umbral imperceptible (0.01ms) y el comportamiento de desplazamiento es inmediato.

---

### Edge Cases

- ¿Qué ocurre si un navegador o entorno antiguo no soporta `@layer` nativo?
  Los navegadores modernos soportados por el proyecto (Chromium, Firefox, Safari modernos) soportan `@layer` de manera nativa (disponible en todos los motores desde marzo de 2022). En herramientas de compilación como Vite/Astro, los `@import` y `@layer` se procesan y empaquetan según el estándar CSS sin requerir polyfills invasivos.
- ¿Qué sucede con la resolución de `@import` anidados dentro de `@layer` en herramientas de compilación?
  El pipeline de compilación de Vite y Astro analiza y deduplica automáticamente las directivas `@import` anidadas dentro de `@layer` durante el build de producción, garantizando que no se generen declaraciones redundantes ni reglas duplicadas en las hojas de estilo empaquetadas finales.
- ¿Qué sucede si un estilo específico de componente necesita sobrescribir una regla de un módulo de componentes global?
  La arquitectura define explícitamente el orden de capas donde `overrides` y los estilos locales de componentes (`<style>` en archivos `.astro`) tienen mayor precedencia de cascada que la capa `components`, permitiendo personalizaciones puntuales sin recurrir a `!important`.
- ¿Qué ocurre si se agrega un nuevo archivo modular de estilos y no se declara en la capa correspondiente dentro de `global.css`?
  El sistema exige que toda regla global esté encapsulada dentro de su `@layer` declarado en `global.css` para evitar que reglas no asignadas a capas compitan de forma impredecible con las capas explícitas.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El archivo `frontend/src/styles/global.css` DEBE funcionar exclusivamente como orquestador de estilos, limitando su contenido a la definición de capas `@layer`, la importación de tipografía web externa (`Montserrat`) y las directivas `@import` hacia los submódulos, sin contener declaraciones de reglas de selectores directas. Como criterio de exclusión arquitectónico, toda regla exclusiva de una vista o componente individual debe encapsularse en el bloque `<style scoped>` del componente `.astro` correspondiente, reservando la arquitectura global exclusivamente para componentes y estilos transversales compartidos.
- **FR-002**: El archivo `global.css` DEBE tener una extensión máxima de 80 líneas de código limpio y estructurado.
- **FR-003**: El sistema DEBE definir un orden de precedencia de capas explícito mediante la directiva `@layer reset, base, tokens, typography, components, utilities, overrides;`, asegurando predictibilidad en la cascada.
- **FR-004**: Se DEBE crear la estructura de directorios en `frontend/src/styles/` compuesta por `base/`, `typography/`, `components/` y `utilities/`, sin eliminar ni renombrar `tokens.css`.
- **FR-005**: Las reglas de reseteo universal (`*`, `html`, `body`), enfoque visible accesible (`:focus-visible`) y preferencia de reducción de movimiento (`@media (prefers-reduced-motion: reduce)`) DEBEN migrarse a `base/reset.css`, `base/focus.css` y `base/a11y.css` respectivamente, asignándose a las capas `reset` y `base`.
- **FR-006**: Las reglas de encabezados (`h1`-`h6`), párrafos (`p`) y enlaces básicos (`a`, `a:hover`) DEBEN migrarse a `typography/typography.css`, asignándose a la capa `typography`.
- **FR-007**: Los componentes reutilizables globales DEBEN dividirse en módulos dedicados dentro de `components/`, asignándose a la capa `components`:
  - `buttons.css`: `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-danger`, `.btn:disabled`; preservando obligatoriamente `min-height: var(--min-touch-target)` y `min-width: var(--min-touch-target)` para `.btn` y campos interactivos, conforme al estándar de accesibilidad para área táctil mínima de 44px de WCAG 2.1 AA.
  - `forms.css`: `.form-group`, `.form-label`, `.form-control`, `.form-input`, `.form-select`, `.form-textarea`, `.field-hint`, `.form-error-msg` (preservando `min-height: var(--min-touch-target)` en controles de entrada interactivos).
  - `cards.css`: `.admin-card`, `.card-header`, `.card-title`, `.card-subtitle`.
  - `tables.css`: `.table-responsive`, `.data-table`, `th`, `td`, `tr:hover`.
  - `badges.css`: `.badge`, `.code-badge`.
  - `alerts.css`: `.banner`, `.alert` (incluyendo variantes `-error`, `-warning`, `-success`).
  - `dialog.css`: `dialog`, `dialog::backdrop`.
- **FR-008**: La clase utilitaria de carga (`.skeleton`) y su animación (`@keyframes skeletonPulse`) DEBEN migrarse a `utilities/loaders.css`, asignándose a la capa `utilities`.
- **FR-009**: El archivo `frontend/src/styles/tokens.css` DEBE permanecer inmutable en su contenido, estructura de variables semánticas y lógica de conmutación Light/Dark Mode.
- **FR-010**: Todo el código migrado DEBE abstenerse de introducir valores cromáticos hexadecimales arbitrarios nuevos, consumiendo estrictamente los tokens del sistema (`var(--color-*)`, `var(--space-*)`, `var(--radius-*)`, etc.).
- **FR-011**: El proyecto DEBE compilar limpiamente tras la refactorización mediante `astro check` y `npm run build` sin errores, inconsistencias de resolución de módulos ni advertencias en la canalización de estilos.

### Key Entities *(structural modules)*

- **CSS Layer Order**: Jerarquía ordenada de cascada nativa que define la prioridad de evaluación: `reset` < `base` < `tokens` < `typography` < `components` < `utilities` < `overrides`.
- **Base Layer Modules**: Conjunto de reglas universales de bajo nivel para inicialización de caja, navegación con teclado y accesibilidad de movimiento (`reset.css`, `focus.css`, `a11y.css`).
- **Typography Layer Module**: Conjunto de reglas semánticas para textos de contenido y jerarquías tipográficas (`typography.css`).
- **Component Layer Modules**: Catálogo de bloques de interfaz gráfica compartidos y modulares (`buttons.css`, `forms.css`, `cards.css`, `tables.css`, `badges.css`, `alerts.css`, `dialog.css`).
- **Utility Layer Modules**: Clases auxiliares transversales de propósito único como animaciones y esqueletos de carga (`loaders.css`).
- **Style Orchestrator (`global.css`)**: Punto de entrada único que importa los tokens existentes, declara las capas y enlaza los módulos asignándolos a sus respectivas capas.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El archivo `frontend/src/styles/global.css` reduce su tamaño en más del 75%, pasando de ~400 líneas a menos de 80 líneas de código estructurado.
- **SC-002**: 100% de paridad visual y ausencia de regresiones perceptuales en las pantallas administrativas principales (`/admin/dashboard`, `/admin/login`, `/admin/products`) evaluadas tanto en Dark Mode como en Light Mode.
- **SC-003**: 100% de preservación de los requerimientos de accesibilidad WCAG AA, verificando el contorno `:focus-visible` de 2px, la desactivación completa de transiciones y animaciones bajo la preferencia de reducción de movimiento, y la preservación del área táctil mínima accesible mediante `var(--min-touch-target)` en botones y controles interactivos.
- **SC-004**: 0 errores y 0 advertencias reportados por `astro check` y `npm run build` en el frontend tras la reestructuración de archivos y capas de estilo.
- **SC-005**: 0 nuevos valores cromáticos hexadecimales introducidos en los estilos globales migrados, asegurando un uso del 100% de variables de diseño semánticas existentes.

## Assumptions

- **AS-001**: Los componentes Astro existentes continuarán importando `global.css` desde sus rutas actuales (`../styles/global.css` o `/src/styles/global.css`) sin requerir cambios en su lógica interna de importación.
- **AS-002**: La versión de Astro y Vite utilizada soporta la sintaxis estándar de CSS `@layer` e importaciones relativas dentro de la hoja de estilos global sin dependencias externas adicionales.
- **AS-003**: Formalización del criterio de exclusión Scoped vs. Global: cualquier regla de diseño que aplique únicamente a un componente o vista aislada debe ubicarse en su bloque `<style scoped>` local, limitando los archivos de `frontend/src/styles/` a utilidades y componentes transversales compartidos. Para la presente historia, no se requiere refactorizar componentes a `<style scoped>` si ya forman parte del catálogo global compartido (`.btn`, `.form-*`, `.admin-card`, etc.).
- **AS-004**: Las pruebas de verificación visual se realizarán directamente en el navegador sobre las pantallas activas del panel administrativo tanto con el tema claro como con el tema oscuro.
- **AS-005**: La implementación adoptará una estrategia de migración incremental por etapas para mitigar riesgos, iniciando por los módulos de bajo riesgo y alta estabilidad (`buttons.css`, `forms.css` y `tables.css`) para validar la orquestación de capas en cascada antes de transferir los componentes restantes y las utilidades.
