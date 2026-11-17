# Data Model & State Specifications: Rediseño Editorial del Login ZAVEN

**Feature**: `002-login-redesign` | **Date**: 2026-10-27 | **Spec**: [spec.md](./spec.md)

---

## 1. Entidades de Almacenamiento en Cliente (`sessionStorage`)

La pantalla de login administra el ciclo de vida de la sesión en el navegador conforme a los requisitos **FR-004**, **FR-005** y las entidades clave de `spec.md`:

### 1.1. Credencial de Sesión Real (`zaven_session_*`)

Representa la sesión autorizada de un operador corporativo en el backoffice de ZAVEN.

| Clave | Tipo | Origen | Descripción / Formato |
| :--- | :--- | :--- | :--- |
| `zaven_session_token` | `string` | Google OIDC o Dev Token | JWT con firma Bearer. Si proviene de Google, contiene los claims verificados del ID Token. |
| `zaven_session_operator` | `string` | Payload JWT / Formulario Dev | Correo corporativo del operador (ej. `operador@zaven.co` o email corporativo extraído del token). |

**Reglas de Validación y Seguridad**:
- Almacenamiento estrictamente en memoria de pestaña (`sessionStorage`). Prohibido persistir en `localStorage` o cookies inseguras.
- Al detectar cualquier respuesta HTTP 401 en el panel, se eliminan todas las claves `zaven_session_*` y se redirige a `/admin/login?expired=1`.
- Cero colisión con el espacio de nombres `zaven_demo_*`.

### 1.2. Estado del Modo Demostración (`zaven_demo_*`)

Representa el entorno ficticio autónomo que permite explorar el panel sin conectividad al backend.

| Clave | Tipo | Origen | Descripción / Formato |
| :--- | :--- | :--- | :--- |
| `zaven_session_token` | `string` | Activación Demo | Token simulado estático: `demo-token-zaven-offline`. |
| `zaven_session_operator` | `string` | Activación Demo | Correo simulado: `demo@zaven.co`. |
| `zaven_demo_collections` | `JSON string` | Semilla Demo | Dataset inicial representativo de colecciones (draft, upcoming, published, archived). |
| `zaven_demo_products` | `JSON string` | Semilla Demo | Dataset inicial representativo de piezas con variantes. |
| `zaven_demo_inventory` | `JSON string` | Semilla Demo | Libro mayor de movimientos de inventario simulado. |
| `zaven_demo_leads` | `JSON string` | Semilla Demo | Suscriptores simulados con estados opt-in y anonimizados. |

---

## 2. Máquina de Estados de Interfaz del Login

Cada vía de acceso y control interactivo modela 4 estados discretos conforme a **FR-007**:

```mermaid
stateDiagram-v2
    [*] --> Idle: Carga inicial de página
    Idle --> Loading: Clic en Google OIDC / Clic en Modo Demo / Submit Token Manual
    Loading --> Success: Token / Credencial válida recibida
    Success --> [*]: Redirección a URL destino (targetUrl)
    Loading --> Error: Fallo de red / Token vacío / Expiración OIDC
    Error --> Idle: Reintento del usuario / Edición de formulario
    Idle --> Disabled: Bloqueo por indisponibilidad de scripts o proceso concurrente
    Disabled --> Idle: Restauración de controles
```

### 2.1. Matriz de Estados por Control del DOM

| ID del Elemento | `idle` | `loading` | `error` | `disabled` |
| :--- | :--- | :--- | :--- | :--- |
| `#g_id_signin` | Widget visible, interactivo, borde sutil. | Overlay con indicador de procesamiento; reenvío bloqueado. | Estilos intactos; mensaje de error derivado a `#login-alert`. | `opacity: 0.5`, `pointer-events: none`, `aria-disabled="true"`. |
| `#btn-demo-mode` | Botón secundario sobrio con borde `--color-border-subtle`. | Spinner/indicador; bloqueo de doble clic. | Notificación de fallo en `#login-alert`. | `opacity: 0.5`, `aria-disabled="true"`, foco omitido. |
| `#manual-token` | Campo de contraseña con borde fino `--color-border`. | Campo bloqueado (`disabled`). | Borde `--color-action`, foco semántico accesible. | Atributo `disabled`, `opacity: 0.6`. |
| `#manual-email` | Campo de correo con valor por defecto `operador@zaven.co`. | Campo bloqueado (`disabled`). | Reflejo en validación accesible. | Atributo `disabled`, `opacity: 0.6`. |
| `#form-manual-token button` | Botón primario Naranja Óxido (`#F4511E`). | Botón bloqueado con spinner/texto "Validando...". | Permite reintento inmediato. | Atributo `disabled`, `opacity: 0.5`. |
| `#login-alert` | Clase `hidden` activa (`display: none`). | Se oculta al reiniciar intento de autenticación. | Remoción de `hidden`, renderizado accesible con `role="alert"`. | No aplicable. |

---

## 3. Entidad de Notificación de Alerta (`LoginAlert`)

Representa la información transmitida al operador en el contenedor accesible `#login-alert`:

```typescript
interface LoginAlertModel {
  type: 'session_expired' | 'missing_token' | 'sdk_failure' | 'auth_error';
  message: string;
  role: 'alert';
  ariaLive: 'assertive';
  isVisible: boolean;
}
```

### Mapeo de Mensajes Canónicos:
1. **Sesión Caducada (`?expired=1`)**:
   *"Tu sesión ha caducado por inactividad o revocación. Por favor, vuelve a ingresar."*
2. **Token Manual Vacío**:
   *"Por favor ingresa un token Bearer válido."*
3. **Fallo en Callback de Google**:
   *"No se pudo completar la autenticación con Google. Intenta nuevamente."*
4. **Fallo de Carga de SDK de Google (Edge Case FR-017)**:
   *"No se ha podido cargar el servicio de autenticación de Google. Puedes acceder con el Modo Demostración o mediante el acceso con token manual."*
