# UI & Integration Contract: Rediseño del Login ZAVEN

**Feature**: `002-login-redesign` | **Date**: 2026-10-27 | **Spec**: [spec.md](../spec.md)

---

## 1. Contrato Invariable de Identificadores del DOM (DOM Hooks)

La maquetación en `frontend/src/pages/admin/login.astro` DEBE preservar exactamente los siguientes identificadores y selectores requeridos por la lógica de autenticación cliente (`src/scripts/login.ts`):

| Selector / ID | Etiqueta HTML | Tipo de Control | Contrato de Atributos Obligatorios | Evento / Manejador Asociado |
| :--- | :--- | :--- | :--- | :--- |
| `#login-alert` | `<div>` | Contenedor de Alerta | `role="alert"`, `aria-live="assertive"`, clase `.hidden` por defecto. | Manipulado vía `classList.remove('hidden')` y `textContent`. |
| `#g_id_onload` | `<div>` | Configuración GIS | `data-client_id="zaven-admin.apps.googleusercontent.com"`, `data-context="signin"`, `data-ux_mode="popup"`, `data-callback="handleGoogleCredentialResponse"`, `data-auto_prompt="false"` | Inicializado automáticamente por SDK Google Identity Services. |
| `.g_id_signin` | `<div>` | Render Botón GIS | `data-type="standard"`, `data-shape="rectangular"`, `data-theme="outline"` o `data-theme="filled_black"`, `data-text="signin_with"`, `data-size="large"`, `data-logo_alignment="left"`, `data-width="100%"` | Dispara el popup OIDC de Google. |
| `#btn-demo-mode` | `<button>` | Acción Secundaria | `type="button"`, clase base `.btn` | Evento `click` -> `SessionManager.setDemoSession('demo@zaven.co')`. |
| `<details>` | `<details>` | Bloque Técnico Dev | Semántico colapsable con `<summary>` accesible. | No recarga la página; interacción nativa del navegador. |
| `#form-manual-token` | `<form>` | Formulario Dev | Contiene campos de token y email más botón submit. | Evento `submit` -> interceptado con `e.preventDefault()`. |
| `#manual-token` | `<input>` | Entrada de Token | `type="password"`, `name="token"`, `autocomplete="off"`, `placeholder="eyJhbGciOi..."` | Leído con `.value.trim()`. |
| `#manual-email` | `<input>` | Entrada de Correo | `type="email"`, `name="email"`, valor por defecto `"operador@zaven.co"` | Leído con `.value.trim()`. |

---

## 2. Contrato de Diseño Editorial y Tokens CSS

Toda regla visual en el bloque `<style>` de `login.astro` debe derivarse de las variables CSS canónicas:

```css
/* Paleta Oficial ZAVEN */
--color-canvas-dark: #111110;        /* Fondo estructural de la página */
--color-canvas-dark-soft: #1A1A18;   /* Fondo de tarjeta / contenedor */
--color-brand-ivory: #F3EEE5;        /* Texto principal y encabezados */
--color-text-secondary: #BEB8AE;     /* Descripciones y microcopy */
--color-action: #F4511E;             /* Acentos primarios y CTA */
--color-action-hover: #D64016;       /* Hover en botones */
--color-focus: #FF8A62;              /* Anillo de foco accesible :focus-visible */
--color-border: #292926;             /* Líneas divisorias estructurales */
--color-border-subtle: #3A3935;      /* Bordes de tarjeta y campos */
--color-error-bg: rgba(244, 81, 30, 0.12); /* Fondo de alertas */

/* Escala Tipográfica Montserrat (FR-003) */
--font-headings: 'Montserrat', system-ui, -apple-system, sans-serif;
--font-body: 'Montserrat', system-ui, -apple-system, sans-serif;

/* Reglas Numéricas Tipográficas */
/* Encabezado / Logo: font-size: 40px (desktop) / 32px (mobile), weight: 700, line-height: 1.08, letter-spacing: -0.015em */
/* Títulos Secciones: font-size: 24px (desktop) / 20px (mobile), weight: 700, line-height: 1.12, letter-spacing: -0.01em */
/* Cuerpo Texto: font-size: 16px, weight: 300, line-height: 1.7, letter-spacing: 0 */
/* Microcopy/Labels: font-size: 14px, weight: 300, line-height: 1.65, letter-spacing: 0.01em */

/* Escala de Espaciado (FR-002) - Múltiplos de 4 */
/* 4px, 8px, 16px, 24px, 32px, 48px, 64px, 96px */

/* Dimensiones del Layout */
--login-card-max-width: 440px;
--login-min-touch-target: 44px;
--login-mobile-safe-margin: 16px;
```

---

## 3. Contrato de Accesibilidad Universal (WCAG 2.1 AA)

1. **Indicador de Foco (`:focus-visible`)**:
   ```css
   :focus-visible {
     outline: 2px solid var(--color-focus);
     outline-offset: 2px;
   }
   ```
2. **Dimensiones Táctiles**:
   Todo elemento con rol interactivo (`button`, `input`, `summary`, `a`) DEBE tener `min-height: 44px` y `min-width: 44px`.
3. **Respeto a Reducción de Movimiento (`prefers-reduced-motion`)**:
   ```css
   @media (prefers-reduced-motion: reduce) {
     *, *::before, *::after {
       animation-duration: 0.01ms !important;
       animation-iteration-count: 1 !important;
       transition-duration: 0.01ms !important;
       scroll-behavior: auto !important;
     }
   }
   ```

---

## 4. Contrato del Formato de Reporte de Entrega (SC-006)

Al finalizar la implementación, el reporte de entrega DEBE estructurarse bajo este esquema exacto:

```text
HERRAMIENTA_UTILIZADA: OpenPencil
PROPUESTA_SELECCIONADA: B
ARCHIVO_MODIFICADO: src/pages/login.astro
ESTILOS_MODIFICADOS: ninguno
LOGICA_MODIFICADA: NO
CAPTURA_REFERENCIA: [Propuesta B - Luxury FinTech Card exportada desde OpenPencil con tokens ZAVEN]
CAMBIOS_CLAVE:
- Sustitución de variables incorrectas por tokens canónicos (#111110, #F3EEE5, #F4511E, #3A3935).
- Aplicación de la escala tipográfica numérica exacta Montserrat (40/32px, 24/20px, 16px, 14px).
- Incorporación de la matriz de 4 estados interactivos y anulación total de animación bajo prefers-reduced-motion.
ACCESIBILIDAD_VERIFICADA: SI
RESPETA_PREFERS_REDUCED_MOTION: SI
LISTO_PARA_PRUEBA: SI

[Resumen de 3 a 4 líneas justificando la elevación estética sin comprometer usabilidad]
```
