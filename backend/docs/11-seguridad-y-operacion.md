# 11 · Seguridad, privacidad, copias de seguridad y operación (parte de los entregables 11 y 13)

## 1. Modelo de roles y mínimo privilegio

| Rol | Tipo | Quién lo usa | Puede |
|---|---|---|---|
| `zaven_owner` | LOGIN | Solo el runner de migraciones | Todo sobre el esquema; nunca la aplicación |
| `zaven_web` | Grupo (NOLOGIN) | API pública | `SELECT` en `v_public_*`; ejecutar `register_lead`, `confirm_subscription`, `unsubscribe_lead` |
| `zaven_admin` | Grupo | Backoffice | DML sobre catálogo; lectura de inventario; `INSERT` en movimientos; `UPDATE` solo de `low_stock_threshold`; leer interesados y bitácora; ejecutar `unsubscribe_lead` y `anonymize_lead`; leer vistas administrativas |
| `zaven_analyst` | Grupo | BI | Lectura de `v_admin_inventory`, `v_analytics_subscriptions_daily`, `v_public_collections`, `v_public_products`; sin datos personales |

Cada servicio se conecta con su propio usuario `LOGIN` miembro del grupo (por ejemplo `api_public IN ROLE zaven_web`), de modo que se puede revocar, rotar o auditar por servicio.

Reglas:

- `PUBLIC` no tiene privilegios sobre ningún objeto (auditoría A7 y prueba 06).
- Toda migración que crea objetos incluye sus `GRANT`.
- La base se crea con `REVOKE ALL ON DATABASE ... FROM PUBLIC` y `GRANT CONNECT` a los grupos.
- La aplicación pública no escribe ninguna tabla ni lee ninguna: la escritura de interesados ocurre dentro de funciones SECURITY DEFINER que validan entradas y fijan `search_path`.
- Cada rol de aplicación debe tener `statement_timeout`, `idle_in_transaction_session_timeout` y `search_path` fijados con `ALTER ROLE ... SET` (el bootstrap lo documenta; los valores concretos dependen del proveedor).
- Conexión siempre con TLS; en servicios gestionados, exigir `sslmode=verify-full`.

## 2. Privacidad: Ley 1581 de 2012 y su reglamentación (Decreto 1377 de 2013, compilado en el Decreto 1074 de 2015)

Esta sección traduce obligaciones a mecanismos de datos. No es asesoría jurídica: debe validarla quien responda por la marca y, si procede, un abogado.

| Obligación | Mecanismo |
|---|---|
| Autorización previa, expresa e informada | Fila en `subscriptions` con `consent_given_at`, `consent_policy_version`, `purpose`, `capture_source` |
| Finalidad determinada | `purpose` en conjunto cerrado (`launch_notification`, `brand_news`) |
| Prueba de la autorización | La suscripción se conserva incluso tras la supresión del interesado |
| Verificación de la dirección (doble opt-in) | Token de un solo uso, solo su hash SHA-256 en base, vence a las 48 h |
| Revocación | `unsubscribe_lead(public_id)`: inmediata e idempotente; el enlace usa `public_id`, no el id interno |
| Supresión | `anonymize_lead`: sustituye correo (`erased-<uuid>@erased.invalid`) y nombre, marca `erased_at`, y deja las suscripciones dadas de baja |
| Minimización | Solo correo y nombre opcional; sin teléfono, dirección ni documento |
| Seguridad | Roles, vistas, bitácora sin datos personales, cifrado en tránsito y en reposo del proveedor |
| Datos de menores | No se solicitan; el formulario debe declarar que es para mayores de edad (decisión de contenido, no de esquema) |

Pendiente de decisión del negocio: política de conservación de pendientes sin confirmar, y de interesados inactivos (docs/01 §6).

## 3. Datos personales y bitácora

La bitácora (`audit.change_log`) registra cambios de las 14 tablas auditadas, pero para `leads` y `subscriptions` redacta correo, nombre y huella del token. Es de solo inserción (trigger y privilegios) y sin acceso para la aplicación pública. Esta decisión permite conservar la bitácora indefinidamente sin que se convierta en una copia de datos personales fuera del alcance de la supresión.

## 4. Gestión de secretos

| Secreto | Dónde vive | Rotación |
|---|---|---|
| Contraseñas de `zaven_owner` y usuarios de servicio | Gestor de secretos del proveedor; nunca en Git ni en `00_roles.sql` | Cada 90 días o ante sospecha |
| Cadena de conexión | Variable de entorno del servicio | Con la contraseña |
| Token de confirmación en claro | Solo en memoria del backend y en el correo | Un solo uso, 48 h |
| Clave de API del proveedor de correo | Gestor de secretos | Semestral |

Los datos de muestra (`db/seeds/dev_sample_data.sql`) son ficticios y exigen `SET zaven.allow_dev_seed = 'on'`; un guard impide ejecutarlos por accidente en producción.

## 5. Copias de seguridad y recuperación

| Elemento | Recomendación |
|---|---|
| Copia continua con recuperación a un punto en el tiempo (PITR) | Activada en el servicio gestionado; retención mínima 7 días, 30 deseable |
| Copia lógica (`pg_dump`) | Diaria, cifrada, en almacenamiento separado del proveedor de la base |
| RPO objetivo | 5 minutos (lo que da PITR) |
| RTO objetivo | 1 hora para una base de este tamaño |
| Prueba de restauración | Trimestral y antes del lanzamiento: restaurar en un entorno aparte, ejecutar `check_drift.sh` y `audit_schema.sh`, y comprobar conteos |
| Copias y supresión | Una supresión (`anonymize_lead`) no alcanza las copias antiguas. Documentar que, al restaurar, hay que reaplicar las supresiones registradas posteriores a la copia. Mantener la retención corta limita la exposición |
| Imágenes | Versionado y replicación del almacenamiento de objetos; la base solo guarda la clave |

Los valores de RPO y RTO son objetivos propuestos, no compromisos del proveedor; deben contrastarse con el plan contratado.

## 6. Operación

| Tema | Práctica |
|---|---|
| Observabilidad | Activar `pg_stat_statements`; alertar por consultas lentas, conexiones agotadas y crecimiento de `audit.change_log` |
| Mantenimiento | Autovacuum por defecto es suficiente; revisar tras cargas masivas |
| Pooling | Usar el pooler del proveedor (modo transacción) para funciones serverless. `SET LOCAL zaven.actor` es compatible con ese modo |
| Retención de bitácora | Sin purga en v1; evaluar partición por mes cuando supere unos 10 millones de filas |
| Lanzamiento | Antes: auditoría de esquema, de datos y prueba de restauración. Durante: monitorear Q12 y `ix_subscriptions_collection_id_active`. Después: Q10 para la lista de envío |
| Incidente de datos personales | Registrar, aislar, evaluar si hay datos expuestos, y notificar a la Superintendencia de Industria y Comercio y a los titulares cuando la ley lo exija; verificar el plazo vigente con asesoría jurídica |

## 7. Informe Operativo de Causa Raíz, Casos Borde y Criterios Vigentes: Captación de Leads ("Únete al Acceso Prioritario", `037-fix-lead-capture-errors`)

**Fecha de última verificación**: `2026-12-06`

### 7.1 Condiciones Reproducibles de Disparo y Causa Raíz Verificada en las 5 Etapas (`FR-001`)

| Etapa del Flujo | Frontera Exacta | Condiciones Reproducibles de Disparo | Clasificación Verificada | Decisión de Remediación Aplicada |
|---|---|---|---|---|
| **1. Validación de entrada (Frontend → Backend)** | `LeadCaptureForm.astro` + `storefront.ts` vs. `schemas_public.py` (`LeadIn`, `extra="forbid"`) | Envío desde Home (`FinalCtaSection.astro`) con correo válido y privacidad marcada enviaba `consent_privacy_policy: true` (ausencia de `consent: true`) y `purpose: 'launch_notification'` sin `collection_slug`. También se rechazaban correos con espacios externos (`"  repro@example.com  "`). | `HTTP 422` (`extra_forbidden` + `missing` + `collection_slug obligatorio`) traducido en UI a error genérico | Contrato real `consent: true`, `purpose` dinámico (`launch_notification` con `collection_slug` / `brand_news` sin él) en `lead-capture.ts`, alineación de todos los callers (`LeadCaptureForm`, `UpcomingCollectionCard`, `VariantSelector`) y normalización previa `strip().lower()` en `LeadIn` y cliente. |
| **2. Limitación de tasa** | `routers/public/leads.py` + `ratelimit.py` | Ráfaga > `5 req/min` por conexión física o proxy confiable (`parsed_trusted_proxies`). | `HTTP 429` sin código unificado `RATE_LIMITED` ni auditoría estructurada | Emisión de `code: "RATE_LIMITED"` junto a `error: "rate_limited"` + `Retry-After` + `X-RateLimit-*` y auditoría `RATE_LIMITED` sin PII (`lead_audit.py`). |
| **3. Persistencia (PostgreSQL 16)** | `0005_leads.up.sql` → `0017_leads_confirmation_cooldown.up.sql` (`zaven.register_lead`, `zaven.confirm_subscription`) | Reenvío inmediato de un correo `pending` vigente (`< 48 h`) sobrescribía token, extendía expiración y disparaba correos ilimitados. | Riesgo de *mail bombing* y ausencia de control de concurrencia sobre reenvíos | Migración `0017`: columnas `last_confirmation_sent_at`, `confirmation_send_count` (`CHECK BETWEEN 0 AND 3`), enfriamiento atómico de `15 min`, tope de `3 despachos` preservando `confirmation_expires_at` original de `48 h`, retorno `'pending_throttled'`, bloqueo `FOR UPDATE` y reinicio de contadores en `confirm_subscription`. |
| **4. Programación y despacho de confirmación** | `routers/public/leads.py` + `mailer.py` | Fallo síncrono al programar `BackgroundTasks` ocurría fuera de la transacción DB; fallo asíncrono SMTP solo hacía `log.exception(...)` sin reintento y con riesgo de exponer credenciales/PII. | Fallo parcial no atómico y pérdida silenciosa en SMTP | Programación dentro de `async with db.web(read_only=False)` con rollback atómico → `503 TEMPORARY_UNAVAILABLE`; reintento exponencial asíncrono (`1m / 5m / 15m`, máx. 3 reintentos) y auditoría `MAIL_DISPATCH_FAILED` sin PII. |
| **5. Traducción de errores y presentación** | `errors.py`, `public-api.ts`, `lead-capture.ts`, `LeadCaptureForm.astro` | `errors.py` re-inyectaba `error.details` en `/v1/leads`; cliente sin timeout ni mapeo cerrado usaba un único error genérico e `innerHTML`. | Fuga de `details` internos + error genérico + brechas WCAG 2.1 AA | Supresión de `details` en `/v1/leads`, taxonomía cerrada con *fallback* obligatorio a `TEMPORARY_UNAVAILABLE`, timeout determinista `10 s` (`AbortController`), 4 estados UI (`idle`/`loading`/`success`/`error`), prevención de doble clic, `textContent` puro y WCAG 2.1 AA (`role="alert"`/`role="status"`, foco, `44×44 px`, `prefers-reduced-motion`). |

### 7.2 Matriz de Casos Borde Validados

| Caso Borde | Comportamiento Interno Verificado | Respuesta Pública / UI |
|---|---|---|
| Correo nuevo válido (con espacios/mayúsculas) | Normaliza `trim().lower()`, inserta `pending` (`48 h`, `count = 1`), despacha correo asíncrono `< 200 ms`. | `202 Accepted` + mensaje neutro invariante; limpia correo y consentimiento. |
| Pendiente vigente `< 15 min` o `count >= 3` | Retorna `pending_throttled`; no rota token, no extiende `48 h`, no envía correo. | `202 Accepted` + mensaje neutro invariante idéntico. |
| Pendiente vigente `>= 15 min` y `count < 3` | Rota digest SHA-256, incrementa `confirmation_send_count`, preserva `confirmation_expires_at` original, despacha correo. | `202 Accepted` + mensaje neutro invariante idéntico. |
| Pendiente expirado (`> 48 h`) | Renueva evidencia de consentimiento, nuevo token, nueva ventana de `48 h`, `count = 1`, despacha correo. | `202 Accepted` + mensaje neutro invariante idéntico. |
| Ya confirmado / activo (`active`) | Sin modificación ni envío de correo (`already_active`). | `202 Accepted` + mensaje neutro invariante idéntico. |
| Dado de baja (`unsubscribed`) / `bounced` | Reinicia ciclo doble opt-in a `pending`, limpia `unsubscribed_at`/`confirmed_at`, nueva ventana `48 h`, `count = 1`. | `202 Accepted` + mensaje neutro invariante idéntico. |
| Previamente anonimizado (Ley 1581) | Crea nuevo registro independiente sin vincular el histórico anonimizado (`erased-*@erased.invalid`). | `202 Accepted` + mensaje neutro invariante idéntico. |
| Campo señuelo (`website` no vacío) | Descarte silencioso sin escritura DB ni correo; emite auditoría `HONEYPOT_TRIGGERED`. | `202 Accepted` + mensaje neutro invariante idéntico. |
| Carrera concurrente (`≥ 8` solicitudes simultáneas) | Bloqueo `FOR UPDATE` + loop idempotente en `zaven.register_lead`; 0 errores `500`, 0 duplicados, máx. 1 correo. | `202 Accepted` uniforme en todas las solicitudes. |
| Fallo de red / timeout `10 s` / JSON corrupto / código desconocido | `AbortController` libera bloqueo en `finally`, conserva correo y consentimiento, aísla fallo del resto de la tienda. | Estado `error` + mensaje exacto de `TEMPORARY_UNAVAILABLE`. |

### 7.3 Tabla Vigente de Taxonomía Cerrada y Mensajes Literales (`FR-003`–`FR-007`)

| Código / Escenario | HTTP en `/v1/leads` | `details` Públicos | Mensaje Literal Exacto en UI |
|---|---|---|---|
| Éxito (nuevo, 5 estados previos o señuelo) | `202 Accepted` | N/A | `"¡Gracias! Si tu correo aún no está confirmado, revisa tu bandeja de entrada o carpeta de spam para completar tu acceso prioritario."` |
| `VALIDATION_ERROR` (correo inválido en cliente) | — | Prohibido | `"Ingresa un correo electrónico válido."` |
| `VALIDATION_ERROR` (consentimiento omitido en cliente) | — | Prohibido | `"Debes aceptar la política de privacidad para suscribirte."` |
| `VALIDATION_ERROR` (atributo no editable / servidor) | `422` / `404` | Prohibido | `"No podemos procesar tu solicitud en este momento. Intenta nuevamente en 5 minutos."` |
| `RATE_LIMITED` (`> 5 req/min`, sin interpolar `Retry-After`) | `429` | Prohibido | `"Demasiados intentos seguidos. Intenta nuevamente en unos segundos."` |
| `TEMPORARY_UNAVAILABLE` (DB/pool/programación/red/timeout `10 s`/corrupto/fallback) | `503` / red | Prohibido | `"No podemos procesar tu solicitud en este momento. Intenta nuevamente en 5 minutos."` |

### 7.4 Contrato de Auditoría Estructurada sin PII (`FR-009`)

- **Logger**: `zaven.leads.audit` (`backend/api/app/lead_audit.py`, dataclass inmutable `@dataclass(frozen=True) LeadAuditEvent`).
- **Campos obligatorios**: `actor_type="public_anonymous"`, `actor_id=null`, `origin` (`^[a-z0-9_]{1,60}$` o `"unknown"`), `action` (`"lead.subscribe"` \| `"lead.confirmation_dispatch"`), `error_code` (`TEMPORARY_UNAVAILABLE` \| `MAIL_DISPATCH_FAILED` \| `RATE_LIMITED` \| `HONEYPOT_TRIGGERED` \| `VALIDATION_ERROR`), `timestamp` ISO 8601 UTC (`YYYY-MM-DDTHH:mm:ss.sssZ`).
- **Exclusiones estrictas**: Prohibido registrar correos en claro, tokens de confirmación, contraseñas/credenciales o cargas crudas de solicitud; credenciales en URIs se enmascaran con `://user:***@`.
