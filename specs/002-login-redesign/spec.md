# Feature Specification: Rediseño Editorial y Minimalista del Login ZAVEN

**Feature Branch**: `002-login-redesign`

**Created**: 2026-10-27

**Status**: Draft

**Input**: User description: "Rediseñar la pantalla de login del Panel Administrador ZAVEN mediante OpenPencil (auditar, conceptualizar propuestas A/B, iterar y exportar), manteniendo toda su lógica intacta y elevando drásticamente su estética editorial y minimalista bajo los tokens de ZAVEN (Asfalto #111110, Marfil #F3EEE5, Naranja Óxido #F4511E, tipografía Montserrat 700/300) y accesibilidad WCAG 2.1 AA."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Autenticación Corporativa con Experiencia Editorial (Priority: P1)

Como operador del backoffice o gestor de lanzamientos de ZAVEN, quiero ingresar a la plataforma a través de Google Identity Services en una pantalla visualmente pulcra, minimalista y de alta gama, para acceder de manera segura a las herramientas administrativas con una experiencia acorde al lujo contemporáneo de la marca.

**Why this priority**: Es la vía principal y obligatoria de acceso corporativo en producción. Constituye el primer punto de contacto con el panel y establece el estándar estético de toda la experiencia de gestión.

**Independent Test**: Puede probarse de forma autónoma abriendo `/admin/login`, verificando la disposición visual sobria y armónica (espaciado en múltiplos de 4, fondo Asfalto, tipografía Montserrat), la correcta inicialización del widget de Google Identity Services y comprobando que tras autenticarse se preserva el ID token en `sessionStorage` bajo `zaven_session_*` redirigiendo al panel.

**Acceptance Scenarios**:

1. **Given** que un operador no autenticado navega a `/admin/login`, **When** la página termina de renderizar, **Then** visualiza una composición editorial centrada, con el logotipo de ZAVEN equilibrado, tipografía Montserrat con peso 700 en encabezados y 300 en microcopy, fondo Asfalto (`#111110`), y el contenedor de Google Identity Services como acción prioritaria con respiro perimetral generoso.
2. **Given** que el operador interactúa con el botón de Google y completa la autenticación OIDC, **When** el handler procesa la credencial exitosamente, **Then** el token y el correo se almacenan en `sessionStorage` (`zaven_session_token`, `zaven_session_operator`) y se efectúa la redirección al panel administrativo de forma inmediata.

---

### User Story 2 - Acceso Rápido al Modo Demostración Autónomo (Priority: P2)

Como evaluador técnico, diseñador o stakeholder que examina la plataforma sin credenciales corporativas activas, quiero contar con un acceso secundario claro y elegante para habilitar el Modo Demostración en un solo clic, para explorar el catálogo y las operaciones sin requerir conexión con el backend.

**Why this priority**: Fundamental para pruebas funcionales, presentaciones de diseño y validación de flujos sin depender de infraestructura de red ni credenciales de producción.

**Independent Test**: Puede validarse pulsando directamente el botón secundario del Modo Demostración y certificando que se inicializan las claves `zaven_demo_*` en `sessionStorage` y se navega hacia el tablero de control administrativo.

**Acceptance Scenarios**:

1. **Given** que un evaluador observa la pantalla de acceso, **When** examina las opciones secundarias delimitadas por un separador sutil de línea fina, **Then** identifica el botón secundario de "Modo Demostración" con etiqueta legible, área táctil mínima de 44px y estilo sobrio en contraste armónico con la acción principal.
2. **Given** que el evaluador activa el Modo Demostración, **When** se desencadena el evento, **Then** se inicializa el estado demo sin alterar claves de sesión real y se redirige al panel administrativo.

---

### User Story 3 - Acceso Técnico por Token para Desarrollo Local (Priority: P3)

Como desarrollador de software o especialista de QA en entorno local, quiero disponer de un panel colapsable discreto para ingresar un token Bearer manual y correo de operador, para validar servicios y depurar flujos sin alterar la limpieza visual del acceso general.

**Why this priority**: Imprescindible para desarrollo y depuración local automatizada, pero debe mantenerse visualmente subordinado para no generar sobrecarga cognitiva ni degradar la atmósfera editorial.

**Independent Test**: Puede probarse expandiendo el contenedor colapsable `<details>`, completando o modificando el token y correo, y confirmando el registro en `sessionStorage` y redirección.

**Acceptance Scenarios**:

1. **Given** que un desarrollador requiere acceso manual, **When** observa el pie de la tarjeta de login, **Then** encuentra un sumario colapsable discreto que solo al expandirse revela los campos de texto estilizados con bordes finos e indicadores de foco accesibles.
2. **Given** que se intenta enviar el formulario manual sin ingresar un token, **When** se procesa la validación, **Then** se muestra un mensaje claro en el banner de alerta accesible (`role="alert"`) indicando la necesidad de un token Bearer válido, sin desestructurar la maquetación.

---

### Edge Cases

- **Sesión caducada (`?expired=1`)**: Cuando un operador es redirigido tras una expiración de token o respuesta HTTP 401, la pantalla debe presentar de inmediato el banner accesible (`role="alert"`, `aria-live="assertive"`, ID `login-alert`) con texto informativo claro, fondo semántico sutil de advertencia y contraste WCAG 2.1 AA, sin desfasar el centrado armónico del formulario.
- **Preferencia de movimiento reducido (`prefers-reduced-motion`)**: Si el usuario tiene configurada la preferencia de accesibilidad para reducir el movimiento en su sistema operativo, todas las micro-animaciones (desvanecimientos, transiciones de foco y traslaciones espaciales) deben anularse instantáneamente (`transition: none; animation: none`).
- **Fallo de carga o inicialización del SDK de Google Identity Services**: Si el script `accounts.google.com/gsi/client` no carga, es bloqueado o `google.accounts.id.initialize` lanza un error, la interfaz DEBE mostrar inmediatamente un mensaje accesible en el contenedor con `id="login-alert"` con `role="alert"` y `aria-live="assertive"`. El mensaje DEBE ser informativo y orientado a acción, por ejemplo: *"No se ha podido cargar el servicio de autenticación de Google. Puedes acceder con el Modo Demostración o mediante el acceso con token manual."*. Las vías alternativas (`btn-demo-mode` y el formulario colapsable `form-manual-token`) DEBEN permanecer totalmente operativas y accesibles. El centrado y la maquetación de la tarjeta de login NO DEBEN romperse.
- **Visualización en dispositivos móviles estrechos (320px) y pantallas ultra-anchas (4K)**: La maquetación debe preservar márgenes mínimos seguros de 16px en pantallas compactas y limitar su ancho máximo a 440px en pantallas amplias, evitando desbordamientos horizontales o pérdida de foco visual.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: La interfaz de acceso DEBE rediseñarse bajo una dirección de arte editorial, minimalista y premium, respetando estrictamente los tokens del sistema visual de ZAVEN: Asfalto (`#111110`), Marfil (`#F3EEE5`), Naranja Óxido (`#F4511E`) y sus variables de superficie y bordes.
- **FR-002**: La disposición espacial y la escala de márgenes/rellenos DEBEN regirse por múltiplos de 4 (4, 8, 16, 24, 32, 48, 64, 96px), enfatizando el respiro visual y la ausencia de saturación o elementos decorativos artificiales.
- **FR-003**: La tipografía DEBE emplear exclusivamente la familia `Montserrat`. 
  - **Logotipo / Encabezado principal:** `Montserrat`, peso `700`, `font-size: 40px` (desktop) / `32px` (móvil), `line-height: 1.08`, `letter-spacing: -0.015em`.
  - **Títulos secundarios / Secciones:** `Montserrat`, peso `700`, `font-size: 24px` / `20px`, `line-height: 1.12`, `letter-spacing: -0.01em`.
  - **Cuerpo de texto / Descripciones:** `Montserrat`, peso `300`, `font-size: 16px`, `line-height: 1.7`, `letter-spacing: 0`.
  - **Microcopy, labels y ayudas:** `Montserrat`, peso `300`, `font-size: 14px`, `line-height: 1.65`, `letter-spacing: 0.01em`.
- **FR-004**: El sistema DEBE preservar íntegramente los identificadores de integración del cliente para Google Identity Services (`g_id_onload`, `g_id_signin`) y el callback global `handleGoogleCredentialResponse`, manteniendo la lógica de autenticación OIDC sin alteraciones.
- **FR-005**: El sistema DEBE conservar el identificador del botón de activación del Modo Demostración (`btn-demo-mode`), garantizando que la carga del dataset ficticio en `sessionStorage` bajo `zaven_demo_*` opere sin regresiones.
- **FR-006**: El sistema DEBE mantener el formulario de acceso técnico para desarrollo (`form-manual-token`, `manual-token`, `manual-email`) alojado en un elemento colapsable semántico que no contamine la jerarquía editorial principal.
- **FR-007**: El sistema DEBE proveer y estilar de manera explícita los cuatro estados de interfaz: *reposo* (`idle`), *interacción/carga* (`loading`), *error* (`error`) y *deshabilitado* (`disabled`). 
  | Control | idle | loading | error | disabled | Requisitos comunes |
  | :-- | :-- | :-- | :-- | :-- | :-- |
  | Botón Google Identity Services (`g_id_signin`) | Visible, clickeable, borde/superficie acorde a tokens ZAVEN. | Indicar estado de carga (texto o indicador), sin permitir reenvío. | No forzar estilos destructivos; el error se comunica en `#login-alert`. | Opacidad reducida, `pointer-events: none`, `aria-disabled="true"`. | Área táctil >= 44x44px, `:focus-visible` claramente distinguible. |
  | Botón Modo Demostración (`btn-demo-mode`) | Estilo secundario sobrio, legible sobre fondo Asfalto. | Bloqueado durante inicialización, sin doble clic. | Gestionado vía `#login-alert` si procede. | `aria-disabled="true"`, foco visible omitido solo si deshabilitado. | Área táctil >= 44x44px, jerarquía subordinada al CTA principal. |
  | Input `manual-token` | Borde fino, placeholder legible, foco accesible. | Deshabilitado o bloqueado mientras se procesa. | Borde/estado semántico coherente con validación. | `disabled`, `aria-disabled="true"`. | Área táctil >= 44x44px, etiqueta asociada, `:focus-visible`. |
  | Input `manual-email` | Borde fino, foco accesible. | Deshabilitado o bloqueado mientras se procesa. | Reflejado en validación accesible. | `disabled`, `aria-disabled="true"`. | Área táctil >= 44x44px, etiqueta asociada, `:focus-visible`. |
  | Formulario manual (`form-manual-token`) | Reposo dentro de `<details>` colapsable. | Submit deshabilitado hasta finalización. | Errores mostrados en `#login-alert` con `role="alert"`. | No aplicable salvo por estado de campos. | Debe permanecer funcional y accesible en todos los estados. |
- **FR-008**: Los avisos de estado y notificaciones de error DEBEN presentarse en un contenedor accesible con `role="alert"` y `aria-live="assertive"` (ID `login-alert`), con visibilidad condicional y contraste cromático adecuado.
- **FR-009**: Todos los elementos interactivos DEBEN asegurar una zona táctil mínima de 44x44 px y proveer estilos visibles para el foco de teclado mediante `:focus-visible` conforme a las directrices WCAG 2.1 AA.
- **FR-010**: Las transiciones y micro-animaciones deben ser extremadamente sutiles (duración <= 200ms, desplazamientos <= 4px) y DEBEN desactivarse obligatoriamente bajo la directiva `@media (prefers-reduced-motion: reduce)`.
- **FR-011**: El proceso de conceptualización DEBE ejecutarse mediante la herramienta OpenPencil, evaluando dos propuestas estéticas contrastadas (Propuesta A: Máximo minimalismo y pureza editorial tipográfica vs. Propuesta B: Estructura premium con mayor jerarquía de tarjetas y acentos sutiles), seleccionando una de ellas para su exportación al marcado Astro con base en los siguientes criterios objetivos ponderados:
  1. **Legibilidad y Contraste WCAG (35%):** Relación de contraste comprobable >= 4.5:1 en textos y visibilidad de microcopy/alertas.
  2. **Jerarquía Visual y Foco en CTA (35%):** Dominancia visual clara del acceso Google sobre fondo Asfalto sin elementos distractores.
  3. **Alineación con Identidad Editorial ZAVEN (30%):** Adherencia estricta a la escala de múltiplos de 4, aire perimetral y ausencia de decoraciones superfluas.

### Key Entities

- **Credencial de Sesión Real**: Parámetros de autorización (Bearer ID token y correo electrónico del operador) gestionados en `sessionStorage` bajo el prefijo `zaven_session_*`.
- **Estado de Modo Demostración**: Variables de prueba almacenadas en `sessionStorage` bajo el prefijo `zaven_demo_*` para evaluar las vistas operativas sin backend.
- **Notificación de Estado / Error**: Mensaje circunstancial renderizado en el contenedor accesible ante fallos de token o expiración de sesión.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100% de los operadores y evaluadores pueden discernir la jerarquía visual e interactuar con la opción de acceso deseada en un tiempo inferior a 3 segundos tras la carga de la página.
- **SC-002**: Cumplimiento del 100% de los requisitos de accesibilidad WCAG 2.1 AA: relación de contraste mínima de 4.5:1 en textos y 3:1 en componentes visuales interactivos, foco por teclado claramente distinguible y áreas táctiles de al menos 44 px.
- **SC-003**: Cero fallos o regresiones en el flujo funcional de autenticación: tanto el ingreso por Google Identity Services como la activación del Modo Demostración y el ingreso por token manual completan su redirección en menos de 2 segundos.
- **SC-004**: Supresión total (100%) de micro-animaciones y desplazamientos cuando el navegador o sistema reporta `@media (prefers-reduced-motion: reduce)`.
- **SC-005**: 100% de adherencia al sistema de diseño de ZAVEN: sin adición de bibliotecas externas, sin degradados llamativos ni colores ajenos a la paleta oficial (Asfalto, Marfil, Naranja Óxido).
- **SC-006**: Evidencia documentada del diseño y contraste de dos propuestas conceptuales (Propuesta A y Propuesta B) en OpenPencil evaluadas bajo los criterios de FR-011 previa a la exportación del código fuente, y verificación del 100% de adherencia al formato de reporte final estructurado mediante el siguiente esquema obligatorio:
  - `HERRAMIENTA_UTILIZADA`: OpenPencil
  - `PROPUESTA_SELECCIONADA`: A | B
  - `ARCHIVO_MODIFICADO`: `src/pages/login.astro` (mapeado a `frontend/src/pages/admin/login.astro`)
  - `ESTILOS_MODIFICADOS`: ninguno | ruta_del_archivo
  - `LOGICA_MODIFICADA`: NO
  - `CAPTURA_REFERENCIA`: ruta o descripción técnica de la propuesta exportada
  - `CAMBIOS_CLAVE`: 3 viñetas con cambios visuales específicos
  - `ACCESIBILIDAD_VERIFICADA`: SI
  - `RESPETA_PREFERS_REDUCED_MOTION`: SI
  - `LISTO_PARA_PRUEBA`: SI
  - Resumen ejecutivo de 3 a 4 líneas justificando la elevación estética sin comprometer usabilidad.

## Assumptions

- No se realizarán alteraciones en `src/scripts/login.ts` ni en `src/lib/session.ts` para salvaguardar la integridad de la lógica de sesión y sanitización de URLs.
- La pantalla intervenida corresponde al archivo canónico `frontend/src/pages/admin/login.astro` (referenciado en el proyecto para el acceso al panel administrativo).
- Los estilos necesarios para la presentación premium se implementarán en bloques CSS scoped o en la hoja de estilos compartida sin introducir frameworks adicionales.
- Se mantendrán vigentes las directivas de seguridad de cabecera como `<meta name="robots" content="noindex, nofollow">` requeridas en el panel administrativo.
