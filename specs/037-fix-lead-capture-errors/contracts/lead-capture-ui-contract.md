# Contrato de Interfaz y Cliente: Formulario "Únete al Acceso Prioritario"

**Feature**: `037-fix-lead-capture-errors`  
**Date**: 2026-12-06  
**Referencias**: `spec.md` (`FR-003`..`FR-007`, `FR-010`, `FR-012`..`FR-015`), `contracts/lead-capture-api.yaml`

---

## 1. Construcción del Payload (`LeadCaptureForm.astro` → `publicApi.registerLead`)

| Propiedad del Componente | Regla de Mapeo al Payload `POST /v1/leads` |
|---|---|
| `emailInput.value` | Normalizado en cliente con `.trim().toLowerCase()` antes de validar y enviar. |
| `consentCheckbox.checked` | Enviado como `consent: true` (nunca `consent_privacy_policy`). Si es `false`, bloquea el envío en cliente. |
| `data-collection` (`collectionSlug`) | Si está presente y no vacío → `purpose: 'launch_notification'`, `collection_slug: collectionSlug`. Si está vacío/ausente (p. ej. `FinalCtaSection.astro` en Home) → `purpose: 'brand_news'` y omitir `collection_slug`. |
| `data-source` (`source`) | Enviado como `source` (`^[a-z0-9_]{1,60}$`, p. ej. `home_final_cta`, `storefront_footer`). |
| `input[name="website"]` | Campo señuelo oculto (`aria-hidden="true"`, `tabindex="-1"`, `autocomplete="off"`). Si tiene valor, se envía en `website`; si está vacío, se omite. |

---

## 2. Catálogo Cerrado de Mensajes Literales en Español

Todos los mensajes se inyectan exclusivamente mediante `textContent` (prohibido `innerHTML` con datos de red):

| Escenario | Categoría / Origen | Texto Literal Exacto Obligatorio |
|---|---|---|
| Éxito (correo nuevo, existente en cualquiera de los 5 estados, o señuelo) | `202 Accepted` (`FR-004`, `FR-010`) | `"¡Gracias! Si tu correo aún no está confirmado, revisa tu bandeja de entrada o carpeta de spam para completar tu acceso prioritario."` |
| Correo vacío o con formato inválido | Validación cliente (`FR-003`) | `"Ingresa un correo electrónico válido."` |
| Política de privacidad no marcada | Validación cliente (`FR-003`) | `"Debes aceptar la política de privacidad para suscribirte."` |
| Cuota de frecuencia excedida | `RATE_LIMITED` / HTTP `429` (`FR-005`) | `"Demasiados intentos seguidos. Intenta nuevamente en unos segundos."` *(estrictamente fijo; nunca interpolar `Retry-After`)* |
| Indisponibilidad temporal / atributo no editable inválido / fallo de red / timeout `10 s` / respuesta malformada / código desconocido | `TEMPORARY_UNAVAILABLE` / fallback (`FR-003`, `FR-006`, `FR-015`) | `"No podemos procesar tu solicitud en este momento. Intenta nuevamente en 5 minutos."` |

---

## 3. Reglas de Cliente HTTP (`publicApi.registerLead`)

1. **Timeout determinista**: `AbortController` con `timeoutMs = 10_000` (10 segundos). Al expirar, aborta la petición y lanza `PublicLeadApiError({ category: 'TEMPORARY_UNAVAILABLE', status: 0 })`.
2. **Parseo defensivo**: Si `response.json()` falla o el cuerpo no cumple la forma esperada, lanza `PublicLeadApiError({ category: 'TEMPORARY_UNAVAILABLE', status: response.status })`.
3. **Mapeo cerrado de errores**:
   - `status === 429` o `body.error === 'rate_limited'` o `body.code === 'RATE_LIMITED'` o `body.error?.code === 'RATE_LIMITED'` → `category: 'RATE_LIMITED'`.
   - `status === 422` o `status === 404` o `body.error?.code === 'VALIDATION_ERROR'` → `category: 'VALIDATION_ERROR'` (cuando proviene de servidor tras pasar validación de email y consentimiento en cliente, indica fallo en atributo no editable o desfase de contrato → la UI muestra el mensaje seguro de `FR-006`).
   - Cualquier `5xx`, error de red (`TypeError`), abort/timeout o código desconocido → `category: 'TEMPORARY_UNAVAILABLE'`.

---

## 4. Estados de Interfaz, Doble Clic y Accesibilidad WCAG 2.1 AA (`FR-012`..`FR-014`)

| Requisito | Comportamiento Verificable |
|---|---|
| **Estados explícitos** | `data-form-state="idle \| loading \| success \| error"` en el elemento `<form>`. |
| **Limpieza / conservación de datos** | En `success`: limpia `emailInput.value = ''` y `consentCheckbox.checked = false`. En `error`: conserva `emailInput.value` y `consentCheckbox.checked`. |
| **Limpieza de avisos previos** | Editar `email` o cambiar `consent` limpia inmediatamente el aviso de validación activo. Iniciar un nuevo `submit` limpia inmediatamente cualquier aviso previo de éxito o error antes de pasar a `loading`. |
| **Prevención de doble clic** | Bandera `inFlight` + `submitBtn.disabled = true` + `submitBtn.setAttribute('aria-busy', 'true')` al enviar; reactivación garantizada en `finally` (respuesta final, error de red, respuesta malformada o timeout de `10 s`). |
| **Lectores de pantalla (ARIA)** | En `error`: `feedbackEl.setAttribute('role', 'alert')` y `aria-live="assertive"`. En `success`: `feedbackEl.setAttribute('role', 'status')` y `aria-live="polite"`. Retroalimentación multimodal: icono decorativo (`aria-hidden="true"`) + texto + borde/color. |
| **Foco de teclado** | Ante fallo de validación de correo → `emailInput.focus()`; ante fallo de consentimiento → `consentCheckbox.focus()`. Preservar `:focus-visible` y no atrapar foco ante errores de servicio. |
| **Área táctil y contraste** | Mínimo `44×44 px` en campo de correo, área clickeable de consentimiento y botón (`--min-touch-target`); contraste `≥ 4.5:1` texto normal y `≥ 3:1` componentes en temas claro y oscuro; respetar `@media (prefers-reduced-motion: reduce)`. |
| **Aislamiento de fallos** | Ninguna excepción del envío se propaga fuera del listener del formulario; el resto de la navegación y catálogo continúa operativo sin degradación. |
