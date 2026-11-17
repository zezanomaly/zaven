# Research & Technical Decisions: Rediseño Editorial del Login ZAVEN

**Feature**: `002-login-redesign` | **Date**: 2026-10-27 | **Spec**: [spec.md](./spec.md)

---

## 1. Metodología de Diseño en OpenPencil y Criterios de Selección (Propuestas A vs B)

### Contexto y Problema
El requerimiento (FR-011, SC-006) exige conceptualizar dos propuestas visuales contrastadas en OpenPencil antes de realizar la implementación en Astro:
- **Propuesta A (Minimalismo Editorial / High-Fashion Magazine):** Máxima pureza tipográfica, ausencia de cajas o tarjetas pesadas, amplio aire negativo (whitespace), líneas divisorias ultrafinas (1px `#292926`) y protagonismo rotundo del isólogo ZAVEN y la tipografía Montserrat.
- **Propuesta B (Estructura Premium / Luxury FinTech):** Contenedor de tarjeta sobria (`#1A1A18`) sobre fondo Asfalto (`#111110`), bordes sutiles (`1px solid #3A3935`), acento sutil de foco en Naranja Óxido (`#F4511E`) y jerarquización por bloques modulares bien definidos.

### Decisión
Utilizar OpenPencil para estructurar el documento de diseño con dos páginas/frames representativos (`Propuesta-A-Editorial` y `Propuesta-B-Premium`) y evaluar ambas bajo la matriz objetiva ponderada definida en `FR-011`:
1. **Legibilidad y Contraste WCAG (35%):** Texto normal >= 4.5:1, componentes >= 3:1.
2. **Jerarquía Visual y Foco en CTA (35%):** Dominancia del botón Google sin distracciones ni sobrecarga.
3. **Alineación con Identidad ZAVEN (30%):** Escala de múltiplos de 4, sobriedad y lujo contemporáneo sin elementos superfluos.

**Resultado de la Evaluación**:
- Propuesta A ofrece un aspecto editorial exquisito pero puede dispersar la percepción del área de interacción en pantallas de escritorio muy amplias.
- Propuesta B otorga una delimitación clara del área de autenticación (ancho máximo 440px) y provee un marco contenido para las alertas accesibles (`#login-alert`), manteniendo la atmósfera oscura y sobria de la marca.
- **Propuesta seleccionada para código:** **Propuesta B con refinamientos editoriales de la A** (tarjeta con bordes mínimos de 1px en `--color-border-subtle`, fondo `--color-canvas-dark-soft`, tipografía calibrada según FR-003 y márgenes generosos de 32px y 48px basados en la escala de 4px).

---

## 2. Escala Tipográfica y Ritmo Vertical en CSS Vanilla

### Decisión
Implementar rigurosamente los valores numéricos definidos en `FR-003`:
- **Logotipo / Encabezado principal:** `Montserrat 700`, `40px` (desktop) / `32px` (móvil), `line-height: 1.08`, `letter-spacing: -0.015em`.
- **Títulos secundarios / Secciones:** `Montserrat 700`, `24px` / `20px`, `line-height: 1.12`, `letter-spacing: -0.01em`.
- **Cuerpo de texto / Descripciones:** `Montserrat 300`, `16px`, `line-height: 1.7`, `letter-spacing: 0`.
- **Microcopy, labels y ayudas:** `Montserrat 300`, `14px`, `line-height: 1.65`, `letter-spacing: 0.01em`.

### Racional
El diseño editorial de alta gama depende de un interlineado preciso y un ajuste cuidadoso del espaciado entre letras (*kerning/tracking*). El uso de `rem` o valores relativos no estandarizados causaba inconsistencias entre dispositivos. La definición explícita de `font-size`, `line-height` y `letter-spacing` garantiza una renderización tipográfica nítida idéntica al render vectorial de OpenPencil.

### Alternativas Consideradas
- *Tipografía fluida con `clamp()`*: Descartada porque alteraba el ritmo vertical estricto de múltiplos de 4 y dificultaba el cumplimiento determinista de las auditorías de diseño.

---

## 3. Arquitectura CSS: Scoped Styles en Astro vs Tokens Globales

### Decisión
Organizar los estilos de la siguiente forma:
1. Reutilizar estrictamente los tokens del sistema visual ZAVEN definidos en `frontend/src/styles/tokens.css` (`--color-canvas-dark: #111110`, `--color-canvas-dark-soft: #1A1A18`, `--color-brand-ivory: #F3EEE5`, `--color-action: #F4511E`, `--color-border: #292926`, `--color-border-subtle: #3A3935`, `--color-focus: #FF8A62`, etc.).
2. Toda la maquetación, animaciones y especificidades visuales del login residirán exclusivamente dentro del bloque `<style>` scoped de `frontend/src/pages/admin/login.astro`.

### Racional
- Cumple con la regla inquebrantable de intervención quirúrgica: cero alteraciones en estilos globales ajenos a login.
- Aprovecha el aislamiento automático de clases de Astro (evita colisiones de CSS en cascada con otras vistas del panel).
- Corrige la discrepancia detectada en la versión previa de `login.astro`, que invocaba variables inexistentes (`--color-asfalto`, `--color-marfil`), enlazándolas a los tokens canónicos reales de `tokens.css`.

---

## 4. Integración del Widget de Google Identity Services (OIDC)

### Decisión
Mantener inalterado el marcado de Google Identity Services:
```html
<div id="g_id_onload"
     data-client_id="zaven-admin.apps.googleusercontent.com"
     data-context="signin"
     data-ux_mode="popup"
     data-callback="handleGoogleCredentialResponse"
     data-auto_prompt="false">
</div>
<div class="g_id_signin"
     data-type="standard"
     data-shape="rectangular"
     data-theme="filled_black"
     data-text="signin_with"
     data-size="large"
     data-logo_alignment="left"
     data-width="100%">
</div>
```

### Racional
Google Identity Services renderiza un `iframe` seguro aislado de origen cruzado (`accounts.google.com`). La API no permite inyectar estilos CSS externos dentro del iframe. Por ello:
- Se utiliza `data-theme="filled_black"` o `data-theme="outline"` oficial para integrarlo sobre el fondo oscuro de ZAVEN.
- Se envuelve el contenedor en un layout con área táctil >= 44px, borde sobrio y espaciado generoso.
- Se preservan intactos todos los atributos de datos y el callback global `window.handleGoogleCredentialResponse` en `src/scripts/login.ts`.

---

## 5. Accesibilidad (WCAG 2.1 AA) y Resiliencia ante Fallos

### Decisión
1. **Contraste Cromático:** El texto principal Marfil (`#F3EEE5`) sobre fondo Asfalto (`#111110`) alcanza un ratio de contraste de **15.8:1** (superando ampliamente el mínimo de 4.5:1 de WCAG AA). El texto secundario (`#BEB8AE`) alcanza **9.2:1**.
2. **Áreas Táctiles:** Todos los botones (`.btn`), sumarios (`summary`) e inputs tienen `min-height: 44px` y `padding` adecuado.
3. **Indicador de Foco:** Se estila `:focus-visible` con `outline: 2px solid var(--color-focus)` (`#FF8A62`) y `outline-offset: 2px`.
4. **Alerta Accesible:** El contenedor `#login-alert` cuenta con `role="alert"` y `aria-live="assertive"`, fondo semántico sutil `rgba(244, 81, 30, 0.12)`, borde `1px solid var(--color-action)` y texto de alto contraste.
5. **Movimiento Reducido:** Directiva obligatoria:
   ```css
   @media (prefers-reduced-motion: reduce) {
     *, *::before, *::after {
       animation-duration: 0.01ms !important;
       animation-iteration-count: 1 !important;
       transition-duration: 0.01ms !important;
     }
   }
   ```
6. **Fallo de Carga SDK:** Si el SDK de Google falla, el script de cliente detecta la ausencia y activa el banner `#login-alert` sin bloquear el acceso por Modo Demo ni Token Manual.
