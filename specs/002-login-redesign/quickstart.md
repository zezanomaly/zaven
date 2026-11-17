# Quickstart & Validation Guide: Rediseño Editorial del Login ZAVEN

**Feature**: `002-login-redesign` | **Date**: 2026-10-27 | **Spec**: [spec.md](./spec.md)

---

## 1. Prerrequisitos y Entorno

- **Node.js**: v20+ o v22+ instalado.
- **Directorio de Trabajo**: `frontend/` en la raíz del proyecto ZAVEN.
- **Herramienta de Diseño**: OpenPencil CLI instalado (`openpencil`).

---

## 2. Puesta en Marcha del Servidor de Desarrollo

Inicia el entorno de desarrollo de Astro para visualizar la pantalla en caliente:

```bash
cd frontend
npm run dev
```

La interfaz de acceso estará disponible en:
👉 `http://localhost:4321/admin/login`

---

## 3. Escenarios de Validación Funcional y Visual

### Escenario 1: Inspección de Estética Editorial y Sistema de Diseño (FR-001, FR-002, FR-003)
1. Abre `http://localhost:4321/admin/login` en el navegador.
2. **Validar Paleta:** El fondo de página debe ser Asfalto puro (`#111110`), la tarjeta debe ser Asfalto suave (`#1A1A18`) y los textos deben estar en Marfil (`#F3EEE5`).
3. **Validar Tipografía:**
   - Logotipo/Encabezado: `Montserrat 700`, `40px` (desktop), `letter-spacing: -0.015em`.
   - Subtítulos: `Montserrat 700`, `24px`, `letter-spacing: -0.01em`.
   - Descripciones: `Montserrat 300`, `16px`, `line-height: 1.7`.
   - Microcopy: `Montserrat 300`, `14px`, `line-height: 1.65`.
4. **Validar Geometría:** El contenedor de la tarjeta no debe superar los `440px` de ancho y debe estar perfectamente centrado vertical y horizontalmente.

### Escenario 2: Activación del Modo Demostración (FR-005, User Story 2)
1. En la pantalla de login, localiza la sección "Entorno de Pruebas".
2. Pulsa el botón **"Activar Modo Demostración"** (`#btn-demo-mode`).
3. **Resultado Esperado:** 
   - El navegador navega inmediatamente a `/admin/dashboard` (o target URL).
   - Abre DevTools (`F12`) -> Application -> Session Storage.
   - Verifica la existencia de `zaven_session_token`, `zaven_demo_collections`, `zaven_demo_products`, etc.
   - Cero colisión con sesiones reales previas.

### Escenario 3: Acceso Técnico con Dev Token (FR-006, User Story 3)
1. Vuelve a `http://localhost:4321/admin/login`.
2. Haz clic en el elemento colapsable **"Acceso Manual con Token (Desarrollo)"** (`<details>`).
3. Deja el campo `#manual-token` vacío y haz clic en "Ingresar con Token".
4. **Resultado Esperado:**
   - Aparece el banner `#login-alert` con `role="alert"` y fondo semántico sutil.
   - Mensaje: *"Por favor ingresa un token Bearer válido."*.
5. Ingresa cualquier token de prueba (ej. `test-dev-token-123`) y pulsa ingresar.
6. **Resultado Esperado:** Redirección inmediata a `/admin/dashboard`.

### Escenario 4: Alerta de Sesión Caducada (Edge Cases, FR-008)
1. Visita directamente la URL con el parámetro de expiración:
   `http://localhost:4321/admin/login?expired=1`
2. **Resultado Esperado:**
   - El banner `#login-alert` se renderiza de inmediato visible en la parte superior del formulario.
   - Mensaje: *"Tu sesión ha caducado por inactividad o revocación. Por favor, vuelve a ingresar."*.
   - El centrado vertical y la estructura armónica de la tarjeta permanecen inalterados.

---

## 4. Escenarios de Validación de Accesibilidad (WCAG 2.1 AA)

### 4.1. Navegación Secuencial por Teclado y Foco Visible
1. Recarga la página y presiona la tecla `Tab` repetidamente.
2. **Resultado Esperado:**
   - El foco recorre ordenadamente: Botón Google -> Botón Modo Demo -> Resumen `<summary>` -> Inputs de token -> Botón de envío.
   - Cada control enfocado despliega un anillo de foco nítido (`outline: 2px solid #FF8A62` con `outline-offset: 2px`).

### 4.2. Superficies Táctiles Mínimas
1. En DevTools, inspecciona los elementos interactivos (`#btn-demo-mode`, `#manual-token`, `#manual-email`, `summary`).
2. **Resultado Esperado:** La caja computada de cada elemento tiene una altura mínima >= `44px`.

### 4.3. Emulación de Reducción de Movimiento
1. En DevTools (Menú contextual -> More tools -> Rendering), busca **"Emulate CSS media feature prefers-reduced-motion"** y selecciona `prefers-reduced-motion: reduce`.
2. Interactúa con los controles, hover y transiciones.
3. **Resultado Esperado:** Todas las animaciones y traslaciones se cancelan instantáneamente sin interpolaciones.

---

## 5. Verificación Estática

Para comprobar la ausencia de errores de tipado o sintaxis Astro:

```bash
cd frontend
npx astro check
```
Resultado esperado: `0 errors, 0 warnings`.
