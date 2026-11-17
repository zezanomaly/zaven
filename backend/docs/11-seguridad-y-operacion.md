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
