# Feature Specification: HU-STYLES-002 - Modularizar tokens.css en módulos por capas del Design System

**Feature Branch**: `refactor/css-tokens-modular`

**Created**: 2026-10-28

**Status**: Draft

**Input**: User description: "Historia de Usuario: HU-STYLES-002 - Modularizar tokens.css en módulos por capas del Design System. Como Desarrollador Frontend del proyecto ZAVEN quiero dividir frontend/src/styles/tokens.css en módulos independientes por capa (primitivas, semánticos dark/light, aliases) manteniendo el mismo archivo tokens.css como orquestador para mejorar la navegabilidad del sistema de tokens, facilitar futuras ampliaciones sin inflar un único archivo y mantener un contrato de variables claro y trazable."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Modularización Estructural de Tokens y Orquestador Limpio (Priority: P1)

Como Desarrollador Frontend del proyecto ZAVEN, quiero que el sistema de variables de diseño esté dividido en módulos independientes organizados por capa de abstracción (`tokens/_primitives.css`, `tokens/_semantic-dark.css`, `tokens/_semantic-light.css`, `tokens/_aliases.css`) y orquestado centralizadamente desde `frontend/src/styles/tokens.css`, para que la gestión de tokens sea modular, fácil de navegar y extensible sin sobrecargar un archivo monolítico.

**Why this priority**: El archivo `tokens.css` es la fuente única de verdad para el diseño y la tematización de la plataforma. Mantener más de 230 líneas centralizadas en un solo archivo incrementa la dificultad de mantenimiento, eleva el riesgo de modificaciones cruzadas accidentales y complica la incorporación de nuevas paletas temáticas o colecciones.

**Independent Test**: Puede verificarse inspeccionando que `frontend/src/styles/tokens.css` contenga únicamente directivas de ordenamiento de capas e importación (`@import`) hacia el subdirectorio `tokens/`, alcanzando una longitud menor a 25 líneas, y confirmando que la aplicación compila y enlaza todas las capas de tokens en el orden de precedencia establecido.

**Acceptance Scenarios**:

1. **Given** el archivo `frontend/src/styles/tokens.css`, **When** un desarrollador lo abre para inspección o mantenimiento, **Then** constata que actúa exclusivamente como orquestador mediante directivas `@import` hacia `_primitives.css`, `_semantic-dark.css`, `_semantic-light.css` y `_aliases.css` asignadas a la capa `@layer(tokens)`, sin contener definiciones directas de variables en la raíz del archivo.
2. **Given** las capas arquitectónicas del Design System de ZAVEN, **When** se organizan los archivos bajo `frontend/src/styles/tokens/`, **Then** las declaraciones se dividen estrictamente respetando el agrupamiento del contrato (Capa 1 en `_primitives.css`, Capa 2 oscura en `_semantic-dark.css`, Capa 2 clara en `_semantic-light.css` y Capa 3 en `_aliases.css`).
3. **Given** la arquitectura de estilos general del proyecto, **When** `global.css` enlaza la hoja de tokens dentro de la cascada, **Then** las variables de todos los módulos quedan disponibles universalmente para componentes y utilidades respetando el slot de cascada correspondiente.

---

### User Story 2 - Integridad Absoluta del Contrato de Variables y Cero Pérdidas (Priority: P1)

Como Desarrollador Frontend y Diseñador de ZAVEN, quiero certificar que todas y cada una de las variables CSS existentes conserven con precisión matemática sus nombres, selectores y valores originales durante la migración, para garantizar que ningún componente sufra pérdidas de estilo ni alteraciones visuales inesperadas.

**Why this priority**: Un refactor arquitectónico no debe alterar bajo ninguna circunstancia el valor de las propiedades visuales. Si una sola variable se pierde o renombra, se producen fallos silenciosos de interfaz y roturas en cascada en botones, formularios o tarjetas.

**Independent Test**: Puede validarse mediante una auditoría automatizada que compare el inventario completo de variables declaradas antes y después del desacoplamiento, confirmando la paridad del 100% en las 156 declaraciones de propiedades existentes.

**Acceptance Scenarios**:

1. **Given** el inventario original de 156 declaraciones de variables en `tokens.css`, **When** se verifica la suma de declaraciones en los 4 nuevos submódulos (`_primitives.css`: 80, `_semantic-dark.css`: 30, `_semantic-light.css`: 30, `_aliases.css`: 16), **Then** el número total y los nombres de las propiedades coinciden de manera exacta sin omisiones ni adiciones arbitrarias.
2. **Given** cualquier componente del catálogo (`.btn`, `.admin-card`, tablas o campos de formulario), **When** se renderiza consumiendo variables semánticas o primitivas (como `--color-canvas-base`, `--font-family-headings` o `--space-4`), **Then** los estilos calculados en el navegador permanecen idénticos a los previos a la modularización.
3. **Given** los estilos que aún consumen aliases históricos de compatibilidad (como `--color-marfil`, `--color-asfalto` o `--color-naranja`), **When** se evalúan en tiempo de ejecución, **Then** continúan resolviendo de forma transparente a sus tokens canónicos sin errores de propiedad indefinida.

---

### User Story 3 - Continuidad Operativa de Temas y Desacoplamiento de Lógica de Cliente (Priority: P2)

Como Operador o Administrador del sistema ZAVEN, quiero alternar entre los modos visuales oscuro (*Dark Mode*) y claro (*Light Mode*) de forma continua e instantánea en todas las pantallas del panel, sin que la reestructuración de hojas de estilo afecte el comportamiento de persistencia ni los scripts de inicialización de temas.

**Why this priority**: La experiencia de usuario de conmutación de temas debe ser robusta, instantánea y libre de destellos (*FOUC*). La modularización de estilos debe ser ortogonal y desacoplada de la lógica de JavaScript que gestiona el estado en el navegador.

**Independent Test**: Puede probarse cambiando interactivamente el selector de tema entre Dark y Light en la barra de navegación del panel administrativo, comprobando que los selectores del DOM activan instantáneamente las paletas correspondientes sin modificar los archivos de inicialización ni de control de tema.

**Acceptance Scenarios**:

1. **Given** un usuario navegando por cualquier vista del panel administrativo (`/admin/dashboard`, `/admin/login`, `/admin/products`), **When** se conmuta entre el tema oscuro y el claro, **Then** todas las superficies, textos, bordes y acentos cromáticos actualizan sus valores respetando las definiciones de `_semantic-dark.css` y `_semantic-light.css`.
2. **Given** los mecanismos de inicialización de tema (`theme-init.js`, `ThemeToggle.astro`), **When** se auditan tras el refactor, **Then** se certifica que no han sufrido modificaciones en su código fuente ni en su interacción con el atributo `data-theme`.
3. **Given** una preferencia almacenada de tema claro (`data-theme="light"`), **When** se recarga la página, **Then** los tokens claros se aplican desde el primer renderizado sin desajustes visuales transitorios.

---

### Edge Cases

- ¿Qué ocurre si un navegador procesa importaciones anidadas con `@layer`?
  La orquestación de tokens debe formularse para asegurar compatibilidad total con la especificación CSS de `@layer` y la canalización de compilación de Vite/Astro, garantizando que los módulos importados hereden la capa `tokens` sin desordenar la cascada global.
- ¿Qué sucede con la concurrencia de selectores `:root` entre primitivas, semánticos oscuros y aliases?
  El orden de importación en el archivo orquestador resuelve la prioridad: primero se importan las primitivas (`_primitives.css`), luego los valores semánticos por defecto y oscuros (`_semantic-dark.css`), luego los claros (`_semantic-light.css`) y finalmente los aliases (`_aliases.css`), garantizando que cualquier referencia cruzada (`var(...)`) se resuelva de forma predecible.
- ¿Qué sucede si se requiere añadir un nuevo tema o paleta en el futuro (ej. modo alto contraste o drop temático de colección)?
  La arquitectura modular permite agregar un nuevo archivo dedicado (ej. `_semantic-contrast.css`) bajo `tokens/` y enlazarlo en el orquestador con su selector correspondiente sin necesidad de modificar ni arriesgar los temas existentes.
- ¿Qué ocurre si un componente intenta importar directamente un submódulo individual (ej. `_semantic-dark.css`)?
  La convención de prefijo guión bajo (`_*.css`) y las pautas arquitectónicas señalan que los submódulos son parciales internos, debiendo consumirse siempre a través del punto de entrada común `tokens.css` o `global.css`.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El archivo `frontend/src/styles/tokens.css` DEBE funcionar exclusivamente como orquestador de variables de diseño, reduciendo su contenido a directivas `@import` hacia los submódulos de tokens dentro de la capa `@layer(tokens)`, sin albergar declaraciones directas de propiedades CSS (`--*`) en su cuerpo principal.
- **FR-002**: El archivo orquestador `tokens.css` DEBE tener una extensión máxima de 25 líneas de código estructurado, limpio y comentado.
- **FR-003**: Se DEBE crear el directorio `frontend/src/styles/tokens/` para alojar los módulos desacoplados por capa del Design System.
- **FR-004**: Se DEBE crear el módulo `frontend/src/styles/tokens/_primitives.css` conteniendo íntegramente la Capa 1 de Tokens de Diseño:
  - Paletas invariables de Identidad ZAVEN (Asfalto, Marfil, Naranja Señal, Concreto).
  - Tipografía (familias y pesos tipográficos).
  - Radios de borde.
  - Dimensiones y accesibilidad (área táctil mínima, anchos de barra lateral, alturas de cabecera).
  - Espaciado modular (escala base 4px).
  - Escala tipográfica, *tracking* (espaciado entre letras) y *leading* (alturas de línea).
  - Sombras, capas (*z-index*), transiciones y puntos de interrupción (*breakpoints*).
  - Todas bajo el selector `:root`.
- **FR-005**: Se DEBE crear el módulo `frontend/src/styles/tokens/_semantic-dark.css` conteniendo íntegramente la Capa 2 para Dark Mode:
  - Tokens semánticos de superficies, textos, bordes, acciones y estados/feedback.
  - La directiva `color-scheme: dark;`.
  - Definidas bajo los selectores `:root, [data-theme="dark"]`.
- **FR-006**: Se DEBE crear el módulo `frontend/src/styles/tokens/_semantic-light.css` conteniendo íntegramente la Capa 2 para Light Mode:
  - Tokens semánticos de superficies, textos, bordes, acciones y estados/feedback adaptados al tema claro.
  - La directiva `color-scheme: light;`.
  - Definidas bajo el selector `[data-theme="light"]`.
- **FR-007**: Se DEBE crear el módulo `frontend/src/styles/tokens/_aliases.css` conteniendo íntegramente la Capa 3:
  - Aliases de retrocompatibilidad obligatorios y aliases históricos en español.
  - Definidas bajo el selector `:root`.
- **FR-008**: El archivo orquestador `tokens.css` DEBE importar los módulos respetando el orden estricto de precedencia:
  1. `_primitives.css` (Capa 1: Primitivas base).
  2. `_semantic-dark.css` (Capa 2: Tema oscuro por defecto).
  3. `_semantic-light.css` (Capa 2: Sobrescritura para tema claro).
  4. `_aliases.css` (Capa 3: Aliases de retrocompatibilidad).
- **FR-009**: Las importaciones DEBEN integrarse explícitamente con la capa nativa de cascada `tokens` (`@layer(tokens)`), garantizando total armonía con la orquestación global definida en `global.css`.
- **FR-010**: Queda estrictamente PROHIBIDO renombrar, eliminar o modificar los valores asignados a cualquiera de las variables personalizadas existentes; el total agregado de declaraciones en los 4 submódulos DEBE ser exactamente igual a 156 propiedades.
- **FR-011**: Queda estrictamente PROHIBIDO modificar los componentes y scripts de soporte de tematización, incluidos `frontend/src/scripts/theme-init.js` y `frontend/src/components/ThemeToggle.astro`.
- **FR-012**: El contrato arquitectónico de tokens (`specs/004-admin-theme-system/contracts/theme-tokens.md`) DEBE mantenerse como referencia canónica y permanecer 100% alineado con las declaraciones modularizadas.
- **FR-013**: La aplicación DEBE compilar y empaquetarse de manera limpia y sin fallos mediante las herramientas de verificación estática del proyecto (`astro check` y `npm run build`).

### Key Entities *(design token structure)*

- **Token Orchestrator (`tokens.css`)**: Punto de entrada canónico que declara la capa `@layer tokens` e importa los módulos de tokens en el orden de resolución requerido.
- **Primitives Module (`_primitives.css`)**: Contrato de valores invariables y universales (colores puros, tipografías, dimensiones fijas y escalas espaciales) que no cambian con el tema.
- **Semantic Dark Module (`_semantic-dark.css`)**: Contrato dinámico que asigna roles de uso (fondos, textos, estados) a las primitivas para el esquema oscuro predeterminado.
- **Semantic Light Module (`_semantic-light.css`)**: Contrato dinámico homólogo que redefine los roles semánticos para el esquema claro.
- **Aliases Module (`_aliases.css`)**: Capa de compatibilidad que mapea identificadores preexistentes a los nuevos tokens semánticos dinámicos para evitar roturas de componentes heredados.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El archivo orquestador `frontend/src/styles/tokens.css` reduce su extensión en más del 85%, pasando de 237 líneas a un archivo de orquestación de menos de 25 líneas.
- **SC-002**: 100% de paridad cuantitativa y cualitativa en las propiedades CSS, certificando exactamente 156 declaraciones de custom properties distribuidas entre los 4 nuevos módulos (`_primitives.css`: 80, `_semantic-dark.css`: 30, `_semantic-light.css`: 30, `_aliases.css`: 16) con cero pérdidas, reasignaciones o cambios de nombre.
- **SC-003**: 0 regresiones visuales o de contraste cromático en las pantallas operativas del panel administrativo (`/admin/dashboard`, `/admin/login`, `/admin/products`), conservando el 100% de cumplimiento de los niveles de contraste WCAG 2.1 AA.
- **SC-004**: 0 alteraciones en los archivos de lógica y scripts de cliente relacionados con la persistencia o cambio de tema (`theme-init.js`, `ThemeToggle.astro`).
- **SC-005**: 0 errores y 0 advertencias reportados por el verificador de tipos y el empaquetador del proyecto (`astro check` y `npm run build`).

## Assumptions

- **AS-001**: La herramienta de construcción del frontend (Vite/Astro) soporta la concatenación y resolución de directivas `@import` con prefijo guión bajo (`_*.css`) dentro de capas nativas de CSS `@layer(tokens)`.
- **AS-002**: Los navegadores destinatarios resuelven de forma estándar las variables CSS interdependientes (`var(...)`) evaluadas en cascada a través de archivos importados.
- **AS-003**: La arquitectura de estilos global (`global.css`) ya cuenta con la capa `tokens` declarada formalmente en su jerarquía (`@layer reset, base, tokens, typography, components, utilities, overrides;`), garantizando la inserción natural de este orquestador.
- **AS-004**: No se requiere crear nuevos temas ni alterar la paleta cromática en el alcance de esta historia; cualquier extensión de temas o drops se gestionará en historias subsecuentes.
- **AS-005**: Las pruebas de verificación de integridad se realizarán comparando el inventario de variables mediante herramientas automatizadas de análisis textual antes de aprobar la integración.
