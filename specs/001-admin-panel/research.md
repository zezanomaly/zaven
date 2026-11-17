# Research & Architectural Decisions: Panel Administrador ZAVEN

**Feature**: [spec.md](./spec.md) | **Branch**: `001-admin-panel` | **Date**: 2026-10-26

## 1. Contexto y Objetivos Técnicos

El panel administrador de ZAVEN requiere una arquitectura frontend desacoplada, rápida, estrictamente tipada y sin dependencias de frameworks de interfaz reactivos pesados (React, Vue, Svelte). Debe operar tanto enlazado a la API FastAPI (`/admin/v1`) como de manera autónoma en el navegador mediante un Modo Demostración completo con persistencia en `sessionStorage`.

---

## 2. Decisiones Arquitectónicas y Tecnológicas

### Decisión 1: Arquitectura Astro 5 con Salida Estática y Vanilla TypeScript
- **Decisión**: Utilizar Astro 5 (`output: 'static'`) con TypeScript en modo estricto (`strict: true`). Cada pantalla se implementará como una página `.astro` con un layout maestro compartido (`AdminLayout.astro`) para la navegación lateral y guarda de sesión, delegando la lógica reactiva y manipulación del DOM a módulos desacoplados en `src/scripts/*.ts`.
- **Justificación**:
  - Garantiza tiempos de carga inicial casi instantáneos (< 1s, superando holgadamente el criterio SC-001 de < 3s).
  - Cero sobrecarga de runtime de librerías externas de UI.
  - Separación limpia entre maquetación semántica y comportamiento de cliente.
- **Alternativas consideradas**:
  - *React / Next.js*: Rechazado por violación directa de la restricción ("sin framework de UI") y mayor complejidad de empaquetado.
  - *SvelteKit / Vue*: Rechazado por las mismas restricciones del requerimiento.
  - *HTML estático plano con Vite*: Rechazado porque Astro proporciona un sistema de layouts y plantillas altamente ergonómico sin costo de rendimiento en tiempo de ejecución.

---

### Decisión 2: Cliente API Unificado y Adaptador Dual en `src/lib/api.ts`
- **Decisión**: Concentrar el 100% de las comunicaciones HTTP y del contrato OpenAPI en un único archivo `src/lib/api.ts`. Este módulo expondrá funciones tipadas que implementan un patrón Adaptador:
  - Si el token en `sessionStorage` indica una sesión real o la bandera `isDemoMode()` es falsa, despacha peticiones `fetch` reales al backend `/admin/v1` inyectando cabecera `Authorization: Bearer <token>`.
  - Si el Modo Demostración está activo, redirige las operaciones a un motor de persistencia simulado en memoria/`sessionStorage` (`src/lib/demo-storage.ts`).
- **Justificación**:
  - Ninguna pantalla `.astro` ni script `src/scripts/*.ts` conoce si los datos provienen del servidor FastAPI o del simulador local.
  - Manejo uniforme de interceptores: detección de respuestas HTTP 401 para limpiar sesión y desplegar modal de reautenticación, y traducción uniforme de errores HTTP (404, 409, 422, 500) a estructuras `ApiError`.
- **Alternativas consideradas**:
  - *Mocks dispersos en cada script de pantalla*: Rechazado por riesgo de duplicación y desalineación con el contrato de la API.
  - *Service Worker con MSW (Mock Service Worker)*: Rechazado para evitar dependencias complejas de ciclo de vida de service workers en entornos restringidos de navegador o `file://`.

---

### Decisión 3: Arquitectura y Aislamiento del Modo Demostración (`sessionStorage`)
- **Decisión**: Estructurar la simulación del Modo Demostración en navegador aislando completamente las claves mediante el prefijo `zaven_demo_*` (ej. `zaven_demo_collections`, `zaven_demo_products`, `zaven_demo_inventory`, `zaven_demo_leads`), mientras la sesión real utiliza `zaven_session_*` (`zaven_session_token`, `zaven_session_operator`).
- **Comportamiento del Mock**:
  - Carga automática de un dataset representativo semilla con colecciones en los 4 estados (`draft`, `upcoming`, `published`, `archived`), piezas con variantes y portadas, un borrador incompleto para detonar el error 422 `publication_requirements_not_met`, y una variante con saldo bajo para detonar el error 409 `insufficient_stock`.
  - Prohibición de mutación directa de stock: los saldos se alteran solo calculando deltas de nuevos movimientos de inventario.
  - Derivación estricta de SKU: `ZVN-{PIEZA}-{COLOR}-{TALLA}`.
  - Botón visible en cabecera: "Restablecer datos demo" que purga `zaven_demo_*` y recarga el seed inicial.
- **Justificación**: Resuelve CHK030 y CHK031 garantizando independencia de entornos sin colisión de claves.
- **Alternativas consideradas**:
  - *Uso de `localStorage`*: Rechazado por violación de la regla de no persistir credenciales o sesiones en disco.
  - *Datos volátiles solo en memoria RAM*: Rechazado porque al recargar la página (F5) o navegar entre pantallas se perderían los cambios de prueba del evaluador.

---

### Decisión 4: Integración de Google Identity Services (OIDC) y Respaldo de Desarrollo
- **Decisión**:
  - Integrar la librería oficial de Google (`https://accounts.google.com/gsi/client`) en la pantalla de acceso (`/admin/login`).
  - El botón renderizado por GIS genera un `id_token` JWT firmado por Google; el script extrae el token y lo almacena en `sessionStorage.setItem('zaven_session_token', token)`.
  - En modo desarrollo o cuando la variable de entorno `PUBLIC_GOOGLE_CLIENT_ID` no esté definida, se despliega un formulario alternativo de "Token manual / Acceso de desarrollo" con toggle configurable.
  - Guarda de sesión: Las páginas administrativas verifican la existencia del token al cargar en cliente. Si no existe, suspenden la ejecución y redirigen a `/admin/login?next=<path_relativo>`.
  - Si un formulario activo recibe un 401 al enviar, se abre un diálogo modal `<dialog>` de reautenticación in-situ sin recargar ni destruir los campos modificados.
- **Justificación**: Cumple FR-001, FR-002 y el edge case de sesión caducada validado en la especificación.

---

### Decisión 5: Sistema de Diseño Nativo, Tokens Visuales y Accesibilidad WCAG 2.1 AA
- **Decisión**:
  - Cero dependencias de Tailwind o CSS-in-JS. Utilizar CSS nativo con variables personalizadas (`:root`) basadas exactamente en `data_zaven/identidad/ZAVEN_design_language.md`:
    - Fondo Asfalto: `#111110`, Canvas oscuro suave: `#1A1A18`.
    - Marfil marca: `#F3EEE5`, Texto secundario oscuro: `#BEB8AE`.
    - Naranja acción: `#F4511E`, Hover: `#D64016`, Focus: `#FF8A62`.
    - Tipografía: Montserrat Bold (700) para encabezados y Light (300) para lectura y datos numéricos.
    - Bordes rectos con radio sutil de 4 px, bordes divisorios `#292926` / `#3A3935`. Sin sombras ni gradientes decorativos.
  - Accesibilidad:
    - Diálogos modales nativos `<dialog>` con trampas de foco nativas (`showModal()`, `close()`).
    - Áreas táctiles con tamaño mínimo de 44 × 44 px en botones e interactivos.
    - Contraste de texto certificado superior a 4.5:1 (Marfil `#F3EEE5` sobre Asfalto `#111110` otorga un ratio > 15:1).
    - Media query `@media (prefers-reduced-motion: reduce)` para desactivar transiciones o animaciones.
- **Justificación**: Apego estricto a las directrices de marca y estándares internacionales de accesibilidad.

---

### Decisión 6: Sanitización Estricta de CSV Anti-Inyección de Fórmulas (CWE-1236)
- **Decisión**: La exportación de interesados a formato CSV en `src/scripts/leads.ts` implementará la regla de escape: si el primer carácter de cualquier campo de texto es `=`, `+`, `-`, `@`, `\t`, o `\r`, se antepondrá un apóstrofe `'` y el valor completo se encerrará entre comillas dobles con escape de comillas internas (`""`).
- **Columnas exportadas**: Exactamente las 5 requeridas en FR-013:
  1. `public_id`
  2. `email`
  3. `full_name`
  4. `consent_given_at`
  5. `consent_policy_version`
- **Justificación**: Previene ataques de ejecución arbitraria de comandos en hojas de cálculo (Microsoft Excel / Google Sheets).

---

### Decisión 7: Matriz de Pruebas Automatizadas y Verificación con Vitest
- **Decisión**: Incorporar `vitest` para ejecutar pruebas unitarias y de contrato de lógica cliente sin requerir navegador:
  - Pruebas del generador de SKU (`deriveSku`).
  - Pruebas del sanitizador CSV (inyección de fórmulas con payloads `=cmd|'...'`).
  - Pruebas de la máquina de estados del Modo Demo (rechazo 422 con formato `error.details.missing`, rechazo 409 con stock insuficiente, anonimización legal de lead).
  - `astro check` para verificación estática estricta de TypeScript.
- **Justificación**: Satisface el Quality Gate QG-2 de la constitución y las compuertas de verificación previa a entrega.
