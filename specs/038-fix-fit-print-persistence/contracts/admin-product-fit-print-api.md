# Contracts: Edición Administrativa de Piezas (Corte / Fit y Técnica de Impresión Gráfica)

**Feature**: `038-fix-fit-print-persistence`  
**Date**: 2026-12-08  
**Spec**: [spec.md](../spec.md)

---

## 1. Contrato API Backend

### 1.1 `PATCH /admin/v1/products/{code}` (y resolución compartida en `POST /admin/v1/products`)

- **Autenticación**: Sesión administrativa (`zaven_admin_session` cookie `HttpOnly`) o Bearer legada en `dev`/`test` (`require_admin`).
- **Transacción**: `async with db.admin(actor.audit_name) as conn` con bloqueo `SELECT ... FOR UPDATE` sobre `zaven.products` (`FR-012`, `FR-017`) y lectura post-`COMMIT` desde `PRODUCT_SELECT` (`zaven.v_admin_product_readiness`, `FR-010`).

#### Request Body (Campos Relevantes — `extra="forbid"`)
```json
{
  "fit_type_id": 2,
  "print_technique_id": 1
}
```
Alternativas soportadas en el contrato:
- Selección por código textual (sin ID): `{ "fit_type_code": "oversize", "print_technique_code": "screen_print" }`
- Omisión parcial (preserva valor existente): `{ "name": "DISTORSIÓN V2" }`
- Limpieza explícita en `draft` o `archived`: `{ "fit_type_id": null }` o `{ "fit_type_code": null }`
- Defensa en profundidad ante payload mixto con código nulo: `{ "fit_type_id": 2, "fit_type_code": null }` → persiste `fit_type_id = 2` (jamás sobrescribe a `null`).

#### Respuesta Exitosa — `200 OK` (`ProductOut`)
```json
{
  "code": "DRP01",
  "slug": "distorsion",
  "name": "DISTORSIÓN",
  "status": "draft",
  "fit_type_id": 2,
  "fit_type_code": "oversize",
  "print_technique_id": 1,
  "print_technique_code": "screen_print",
  "is_publishable": true,
  "issues": [],
  "updated_at": "2026-12-08T20:55:00Z"
}
```

#### Contrato de Respuestas de Error (Formato Canónico `{"error": {"code", "message", "details"}, "request_id"}`)
Todo mensaje `error.message` en los casos de rechazo de ficha técnica cumple obligatoriamente las 3 reglas de `FR-005` / `FR-009`: (1) nombra `"Corte / Fit"` o `"Técnica de Impresión Gráfica"`, (2) explica la causa exacta en español y (3) no expone nombres internos de columnas, restricciones SQL, expresiones regulares ni trazas.

| HTTP | `error.code` | Condición | Ejemplo de `error.message` (Español Objetivo) |
|---|---|---|---|
| `401` | `SESSION_INVALID` | Sesión expirada o credenciales inválidas (`FR-018`) | `"Tu sesión administrativa ha expirado o no es válida. Vuelve a iniciar sesión para guardar los cambios."` |
| `403` | `forbidden_role` | Permisos administrativos revocados (`FR-018`) | `"No tienes permisos vigentes para guardar cambios en esta pieza. Contacta a un administrador o vuelve a autenticarte."` |
| `404` | `not_found` | Pieza no existe | `"Pieza no encontrado."` / `"La pieza solicitada no existe."` |
| `404` | `fit_type_not_found` | `fit_type_id` o `fit_type_code` válido en formato pero inexistente (`FR-005`) | `"La referencia seleccionada para Corte / Fit no existe en el catálogo."` |
| `404` | `print_technique_not_found` | `print_technique_id` o `print_technique_code` válido en formato pero inexistente (`FR-005`) | `"La referencia seleccionada para Técnica de Impresión Gráfica no existe en el catálogo."` |
| `422` | `validation_error` | Identificador malformado (`<= 0`, decimal, booleano, no numérico) o código fuera de formato `^[a-z][a-z0-9_]{1,29}$` (`FR-004`, `FR-005`) | `"El identificador indicado para Corte / Fit no tiene un formato válido."` / `"El código indicado para Técnica de Impresión Gráfica no tiene un formato válido."` |
| `422` | `reference_conflict` | `*_id` y `*_code` válidos presentes simultáneamente pero apuntando a registros distintos (`FR-003(c)`) | `"El identificador y el código enviados para Corte / Fit no coinciden con la misma opción del catálogo."` |
| `422` | `fit_type_inactive` / `print_technique_inactive` | Opción existente pero `is_active = false` y no asignada previamente a la pieza (`FR-005(c)`) | `"La opción seleccionada para Corte / Fit se encuentra inactiva o fuera de vigencia."` |
| `422` | `published_mandatory_field` | Intento de vaciar `fit_type` o `print_technique` en una pieza en estado `published` (`FR-009`) | `"La pieza se encuentra publicada: Corte / Fit es obligatorio y no puede quedar vacío."` |
| `422` | `publication_requirements_not_met` | Violación de `ck_products_published_requires_datasheet` o trigger diferido al `COMMIT` (`FR-009`, `FR-011`) | `"La pieza se encuentra publicada y requiere Corte / Fit y Técnica de Impresión Gráfica completos para guardarse."` |

---

## 2. Contrato de Interfaz de Usuario (`detail.astro` + `product-detail/*`)

### 2.1 Elementos DOM y Accesibilidad WCAG 2.1 AA (`FR-013`, `FR-014`)
- **Desplegables**:
  - `#detail-fit-type` (`label[for="detail-fit-type"]`: `"Corte / Fit *"`) con texto de ayuda enlazado por `aria-describedby` indicando `"Campo obligatorio para publicar la pieza."` y `min-height: var(--min-touch-target, 44px)`.
  - `#detail-print-technique` (`label[for="detail-print-technique"]`: `"Técnica de Impresión Gráfica *"`) con `aria-describedby` equivalente y `min-height: var(--min-touch-target, 44px)`.
- **Contenedores de estado por catálogo**:
  - `#detail-fit-feedback` y `#detail-print-feedback` con `aria-live="polite"` (en `loading`/`empty`) y `role="alert"` (en `error`, incluyendo botón `Reintentar` de mínimo `44px` de altura o área táctil accesible).
  - En estados `loading`, `empty` y `error`: `select.disabled = true` y atributos omitidos del payload de guardado (`FR-016`).
- **Alerta de formulario y gestión de foco**:
  - `#form-datos-alert` (`role="alert"`, `tabindex="-1"`, oculto en estado inicial) dentro de `#form-product-datos`. Ante cualquier rechazo por validación, error de red/timeout o sesión expirada:
    1. Muestra el mensaje en español.
    2. Conserva intactas las selecciones del operador en el formulario (`FR-019`).
    3. Traslada foco al campo afectado (si corresponde) o a `#form-datos-alert` (`FR-014`).
- **Panel de preparación de publicación en tiempo real (`FR-010`)**:
  - `#product-readiness-summary` (`role="status"`, `aria-live="polite"`) en el encabezado/resumen de la pieza:
    - Cuando `product.is_publishable === true` y `issues.length === 0`: muestra estado `"Lista para publicar"` y habilita visual y semánticamente `#btn-publish-flow` (`aria-disabled="false"`, clase habilitada).
    - Cuando `product.is_publishable === false`: muestra el conteo y detalle de faltantes de `issues` (p. ej., falta Corte / Fit o Técnica de Impresión Gráfica) y refleja estado pendiente en `#btn-publish-flow`.
    - Se actualiza inmediatamente con la respuesta de `PATCH /admin/v1/products/{code}` (`<= 2 s` sin recarga manual).
    - Si falla un refresco adicional posterior al `PATCH` exitoso: conserva los datos guardados, muestra confirmación de guardado + advertencia en español con acción `"Reintentar auditoría"` (`FR-010`).

### 2.2 Timeout, Doble Clic y Errores de Red (`api.ts` + `forms.ts`)
- **Doble clic (`FR-017`)**: `submitBtn.disabled = true` + `submitBtn.setAttribute('aria-busy', 'true')` durante toda la solicitud en vuelo; liberado siempre en `finally`.
- **Timeout (`FR-015`)**: `ApiClient.request()` aplica `AbortController` con `timeoutMs = 10_000`. Al abortarse por timeout lanza `{ error: { code: 'timeout_error', message: 'El servidor tardó demasiado en responder. Tus selecciones se conservan en pantalla; intenta guardar nuevamente.' } }`.
- **Conectividad / 5xx (`FR-015`)**: Mensaje claro en español invitando a reintentar, preservando selecciones en pantalla y permitiendo reintento idempotente.
- **401 / 403 (`FR-018`)**: Mensaje específico de sesión expirada o permisos insuficientes en español; nunca error de ficha técnica.
