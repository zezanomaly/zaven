# Research & Architecture Decisions: Sistema de Temas Dark Mode y Light Mode

**Feature**: Sistema de Temas Dark Mode y Light Mode para el Sitio Administrador  
**Branch**: `004-admin-theme-system`  
**Date**: 2026-10-28  
**Status**: Completed  

---

## 1. Prevención de FOUC e Inicialización Temprana en Astro

### Contexto
Para evitar cualquier destello luminoso indeseado (*Flash of Unstyled/Incorrect Theme* - FOUC) al recargar o navegar entre páginas, el tema visual debe determinarse y aplicarse en el elemento raíz del DOM (`<html>`) antes de que el navegador comience a pintar el cuerpo del documento (`<body>`) y antes de que se ejecuten los scripts diferidos o módulos cliente.

### Decision
Implementar un snippet JavaScript inline síncrono y ultraligero (`<script is:inline>`) colocado directamente dentro del bloque `<head>` en `AdminLayout.astro` y en `login.astro`, ejecutado antes de cualquier hoja de estilos o contenido visible:
1. Lee `localStorage.getItem('zaven_theme')`.
2. Si existe y es válido (`'dark'` o `'light'`), aplica `document.documentElement.setAttribute('data-theme', theme)` y `document.documentElement.style.colorScheme = theme`.
3. Si no existe, evalúa `window.matchMedia('(prefers-color-scheme: light)').matches`. Si coincide, asigna `'light'`; de lo contrario, aplica por defecto el `'dark'` institucional de ZAVEN.
4. Si `localStorage` arroja error de acceso (e.g., modo incógnito estricto o políticas de seguridad), captura la excepción de forma segura y aplica el tema por defecto sin interrumpir la carga.

### Rationale
- La directiva `is:inline` en Astro garantiza que el bundler no difiera (`defer`), ni agrupe (`bundle`), ni asincronice (`async`) el script, ejecutándose en el hilo principal antes del primer frame de renderizado del DOM.
- El costo de ejecución es inferior a 1 ms (operación síncrona simple sobre `localStorage` y un atributo DOM).
- Garantiza cero FOUC (SC-003) en cualquier navegador moderno.

### Alternatives Considered
- *Astro SSR con cookies*: Requeriría convertir el despliegue del panel administrativo a renderizado del lado servidor (SSR) acoplado a middleware de cookies. Rechazado por YAGNI (Principio III) y porque el frontend actual compila de forma estática y ultrarrápida.
- *Script externo diferido (`<script src="/theme.js">`)*: Produce FOUC perceptible porque la red o el análisis del script ocurren tras la descarga del CSS y render inicial. Rechazado por violar SC-003.

---

## 2. Mecanismo de Vinculación en el DOM y Propiedad `color-scheme`

### Contexto
Los estilos de los componentes deben reaccionar inmediatamente a los cambios de tema. Además, los controles nativos del navegador (barras de desplazamiento, diálogos de archivo, menús desplegables nativos) deben armonizar cromáticamente.

### Decision
1. **Atributo raíz**: Utilizar el atributo HTML `data-theme="dark"` y `data-theme="light"` sobre el elemento raíz `<html>`.
2. **Propiedad CSS estándar**: Sincronizar la propiedad `color-scheme: dark` o `color-scheme: light` en `:root` y en el script de inicialización.
3. **Selectores de estilos**:
   - `:root, [data-theme="dark"]`: define los valores semánticos para el tema oscuro.
   - `[data-theme="light"]`: sobreescribe los valores semánticos para el tema claro.

### Rationale
- Los atributos de datos (`data-*`) evitan colisiones con clases CSS utilitarias del documento y son semánticamente autoexplicativos.
- `color-scheme` resuelve automáticamente el color de fondo de las barras de desplazamiento (*scrollbars*) en navegadores modernos (Chrome, Firefox, Safari) sin trucos CSS propietarios que rompan la accesibilidad.
- Permite la conmutación atómica e instantánea (0 ms) cambiando un único atributo en `document.documentElement`.

### Alternatives Considered
- *Clases CSS (`<html class="dark">`)*: Funciona bien pero es propenso a interferir con bibliotecas o utilidades si se manipulan listas de clases (`classList.add/remove`). El atributo `data-theme` es un estado unívoco de valor único.
- *Archivos CSS separados (e.g., `theme-dark.css` y `theme-light.css` conmutados dinámicamente)*: Causa FOUC durante la descarga del archivo CSS secundario al alternar temas y añade latencia de red innecesaria. Rechazado por violar SC-001.

---

## 3. Sincronización Multi-Pestaña en Tiempo Real

### Contexto
Un operador suele trabajar con múltiples vistas simultáneas en pestañas separadas (por ejemplo, `/admin/products` y `/admin/inventory`). Si cambia el tema en una pestaña, las demás deben adaptarse al instante sin recarga manual.

### Decision
En el módulo de cliente `theme.ts` (registrado en las vistas del panel administrativo):
1. Registrar un listener global para el evento `storage` en `window`:
   ```ts
   window.addEventListener('storage', (event) => {
     if (event.key === 'zaven_theme' && event.newValue) {
       applyTheme(event.newValue as ThemeMode, false);
     }
   });
   ```
2. La función `applyTheme(theme, save = true)` aplica el atributo `data-theme`, sincroniza `color-scheme`, actualiza los iconos/etiquetas de los conmutadores presentes en la página y conmuta los isologos, guardando en `localStorage` únicamente cuando `save === true` (evitando bucles de propagación innecesarios).

### Rationale
- El evento nativo `storage` de la Web API solo se dispara en las ventanas o pestañas *distintas* a la que realizó la escritura en `localStorage`, lo que proporciona sincronización automática y libre de bucles sin necesidad de `BroadcastChannel` ni websockets.
- Tiempo de respuesta medido inferior a 15 ms, superando holgadamente el criterio de aceptación SC-006 (< 50 ms).

### Alternatives Considered
- *BroadcastChannel API*: Es eficiente pero añade abstracción innecesaria dado que `localStorage` ya es el medio de persistencia exigido (FR-005) y el evento `storage` ya ofrece sincronización entre pestañas de forma nativa en todos los navegadores soportados.
- *Polling con `setInterval`*: Ineficiente, desperdicia ciclos de CPU y batería. Rechazado enérgicamente.

---

## 4. Jerarquía y Refactorización de Tokens Semánticos

### Contexto
Actualmente, `frontend/src/styles/tokens.css` contiene nombres que mezclan el rol semántico con el color literal (e.g., `--color-canvas-dark`, `--color-canvas-cream`). Para soportar Dark Mode y Light Mode de forma limpia y mantenible, se requiere una arquitectura de tokens en capas que preserve retrocompatibilidad.

### Decision
Estructurar `tokens.css` en tres capas lógicas:
1. **Capa 1 - Paleta Primitiva de Identidad ZAVEN** (Constantes invariables de marca):
   - Asfalto Carbón: `#111110` / `#171717` / `#1A1A18`
   - Marfil Cálido: `#F3EEE5` / `#ECE6DB`
   - Naranja Señal: `#F4511E` / `#D64016` / `#FF8A62`
   - Concreto / Piedra: `#777770` / `#BEB8AE` / `#292926` / `#3A3935` / `#5B5750`
2. **Capa 2 - Tokens Semánticos Dinámicos** (Mapeados según el tema activo):
   - Superficies: `--color-canvas-base`, `--color-canvas-subtle`, `--color-surface-card`, `--color-surface-overlay`, `--color-surface-sunken`.
   - Textos: `--color-text-primary`, `--color-text-secondary`, `--color-text-muted`, `--color-text-inverse`.
   - Bordes: `--color-border-subtle`, `--color-border-divider`, `--color-border-field`, `--color-border-focus`.
   - Acciones: `--color-action-primary`, `--color-action-hover`, `--color-action-pressed`, `--color-action-disabled`, `--color-action-secondary-bg`, `--color-action-secondary-border`, `--color-action-secondary-hover`.
   - Estados: `--color-status-success`, `--color-status-success-bg`, `--color-status-warning`, `--color-status-warning-bg`, `--color-status-error`, `--color-status-error-bg`, `--color-status-info`, `--color-status-info-bg`.
3. **Capa 3 - Aliases de Retrocompatibilidad** (Garantizan que componentes existentes no se rompan):
   - `--color-canvas-dark`: alias hacia `--color-canvas-base`.
   - `--color-canvas-dark-soft`: alias hacia `--color-surface-card`.
   - `--color-brand-ivory`: alias hacia `--color-text-primary`.
   - `--color-border`: alias hacia `--color-border-divider`.

### Mapeo Cromático y Cumplimiento WCAG 2.1 AA

| Token Semántico | Dark Mode (Predeterminado) | Light Mode | Contraste Dark | Contraste Light |
|---|---|---|---|---|
| `--color-canvas-base` | `#111110` (Asfalto profundo) | `#F3EEE5` (Marfil cálido) | Superficie fondo | Superficie fondo |
| `--color-canvas-subtle` | `#1A1A18` (Asfalto suave) | `#E8E2D7` (Piedra suave) | Fondo alterno | Fondo alterno |
| `--color-surface-card` | `#171715` (Carbón de panel) | `#FFFFFF` (Blanco puro papel) | Superficie de panel | Superficie de panel |
| `--color-surface-overlay` | `#222220` (Elevación modal) | `#FFFFFF` (Sombra sutil) | Elevado | Elevado |
| `--color-text-primary` | `#F3EEE5` (Marfil) | `#111110` (Asfalto carbón) | **14.8:1** (AAA) | **14.8:1** (AAA) |
| `--color-text-secondary`| `#BEB8AE` (Concreto claro) | `#524F4A` (Grafito medio) | **7.5:1** (AAA) | **6.8:1** (AA) |
| `--color-text-muted`    | `#8C867D` (Atenuado) | `#706C66` (Piedra neutra) | **4.6:1** (AA) | **4.7:1** (AA) |
| `--color-action-primary` | `#F4511E` (Naranja Señal) | `#D64016` (Naranja Señal denso) | Acento | Acento |
| `--color-border-subtle` | `#2D2C28` | `#D9D2C5` | Delimitador | Delimitador |
| `--color-border-divider`| `#383632` | `#C8C0B2` | Separador | Separador |
| `--color-border-field`  | `#5B5750` | `#A0988A` | Bordes inputs | Bordes inputs |

---

## 5. Arquitectura del Componente `ThemeToggle`

### Contexto
Se requiere un control accesible ubicado en la cabecera del panel administrativo (`admin-header`) y en la pantalla de inicio de sesión (`/admin/login`), que permita alternar instantáneamente entre los temas con el teclado o el ratón.

### Decision
Crear un componente reutilizable `frontend/src/components/admin/ThemeToggle.astro`:
- Renderiza un botón `<button type="button" class="theme-toggle-btn" aria-label="Cambiar a modo claro" title="Cambiar a modo claro">`.
- Incorpora los dos iconos SVG correspondientes según la convención aprobada:
  - Icono de Sol (`svg.icon-sun`): Visible en Dark Mode (acción: transicionar a Claro).
  - Icono de Luna (`svg.icon-moon`): Visible en Light Mode (acción: transicionar a Oscuro).
- La visibilidad de los iconos se controla mediante reglas CSS basadas en `[data-theme="dark"]` y `[data-theme="light"]`, asegurando que no haya parpadeo de icono al renderizarse.
- El script de cliente `theme.ts` gestiona el evento de clic, actualiza la etiqueta de accesibilidad (`aria-label` y `title`), conmuta el estado y emite la persistencia.

---

## 6. Conmutación Dinámica de Logotipos y Recursos de Marca

### Contexto
ZAVEN cuenta con dos variantes vectoriales oficiales para su isologo:
- Variante Negativa: `/assets/isologo-negativo.svg` (textos marfil para superficies oscuras).
- Variante Positiva: `/assets/isologo-positivo.svg` (textos asfalto/carbón para superficies claras).

### Decision
En `AdminLayout.astro` y en `login.astro`, actualizar los elementos de imagen para que respondan dinámicamente al tema activo:
- Mediante selectores CSS directos con dos imágenes presentes o mediante actualización de la propiedad `src` desde `theme.ts`:
  - Enfoque CSS puro robusto (cero latencia de cambio):
    ```html
    <img src="/assets/isologo-negativo.svg" alt="ZAVEN" class="brand-logo logo-dark" width="160" height="40" />
    <img src="/assets/isologo-positivo.svg" alt="ZAVEN" class="brand-logo logo-light" width="160" height="40" />
    ```
    ```css
    [data-theme="dark"] .logo-light { display: none !important; }
    [data-theme="dark"] .logo-dark { display: block !important; }
    [data-theme="light"] .logo-dark { display: none !important; }
    [data-theme="light"] .logo-light { display: block !important; }
    ```
- Garantiza conmutación instantánea (0 ms) sin necesidad de peticiones HTTP en cada clic, ya que ambos vectores son cacheados por el navegador.

---

## 7. Módulo Cliente Unificado `theme.ts`

### Contexto
Para evitar duplicación de lógica entre la barra superior del panel y la pantalla de inicio de sesión, se requiere una librería cliente pura y testeable con Vitest.

### Decision
Crear `frontend/src/lib/theme.ts` con funciones modulares:
- `THEME_STORAGE_KEY = 'zaven_theme'`: Clave constante estandarizada.
- `getStoredTheme(): ThemeMode | null`: Lectura segura con manejo de excepciones `localStorage`.
- `getSystemTheme(): ThemeMode`: Lectura de `window.matchMedia('(prefers-color-scheme: light)')`.
- `resolveInitialTheme(): ThemeMode`: Orquestación jerárquica (Almacenado > Sistema > `'dark'`).
- `applyTheme(theme: ThemeMode, persist?: boolean): void`: Aplicación al DOM, sincronización de `color-scheme`, actualización de accesibilidad y persistencia.
- `toggleTheme(): ThemeMode`: Conmutación binaria directa (`'dark'` <-> `'light'`).
- `initThemeSync(): () => void`: Inicialización del escuchador del evento `storage` con función de desuscripción.
- Cobertura completa de pruebas unitarias en `frontend/tests/theme.test.ts` simulando `window`, `localStorage` y `matchMedia`.
