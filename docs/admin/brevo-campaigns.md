# Guía Operativa · Campañas de Email Marketing con Brevo en ZAVEN

Esta guía explica paso a paso cómo operar el módulo **Campañas** (`/admin/marketing/campaigns`) del panel administrativo de **ZAVEN**, integrado con **Brevo API v3** bajo estricto cumplimiento de la **Ley 1581 de 2012 (Habeas Data de Colombia)**.

---

## 1. Diseño de Plantillas en Brevo y Uso Seguro de `NOMBRE`

1. Ingrese a su cuenta de Brevo en **Transaccional → Plantillas** (`SMTP Templates`) y cree o edite su plantilla visual.
2. Active la plantilla (**Estado: Activa / `isActive = true`**). ZAVEN solo lista y autoriza plantillas activas; las plantillas inactivas serán rechazadas con `HTTP 422`.
3. **Personalización con valor de respaldo obligatorio (`fallback`)**:
   - ZAVEN sincroniza únicamente dos atributos por contacto: `email` y `NOMBRE`.
   - Cuando un suscriptor no registró su nombre completo en el storefront (`full_name IS NULL`), ZAVEN envía `NOMBRE = ""`.
   - Por ello, toda plantilla **DEBE** incluir un valor por defecto en Liquid/Brevo:
     ```text
     Hola {{ contact.NOMBRE | default: "comunidad ZAVEN" }},
     ```
4. Incluya siempre un enlace visible de **Cancelar suscripción** (`{{ unsubscribe }}`) y conserve el pie legal de identidad de marca.

---

## 2. Remitentes Verificados, Listas de Contactos y Consulta de IDs

1. **Remitentes verificados (SPF / DKIM)**:
   - Configure y verifique el dominio corporativo (ej. `zaven.co`) en **Remitentes y dominios** de Brevo.
   - Cree el remitente oficial (ej. `ZAVEN Studio <hola@zaven.co>`) y confirme que figure como **Activo / Verificado**.
2. **Listas de destinatarios**:
   - Cree listas separadas por propósito legal en **Contactos → Listas** (por ejemplo: *Novedades de marca* y una lista específica por colección cuando realice *Avisos de lanzamiento*).
   - Localice el identificador numérico de la lista (ej. `#5`) y configure `ZAVEN_BREVO_DEFAULT_LIST_ID` en las variables de entorno del backend para que el panel la preseleccione automáticamente.
3. **Webhook de bajas, rebotes duros y spam**:
   - En Brevo (**Webhooks → Marketing / Transaccional**), apunte a `POST https://<api-zaven>/v1/webhooks/brevo`.
   - Configure la cabecera `Authorization: Bearer <ZAVEN_BREVO_WEBHOOK_SECRET>` con el secreto de al menos 24 caracteres definido en el servidor.
   - Suscriba como mínimo los eventos: `unsubscribed`, `hardBounce` (`hard_bounce`) y `spam` (`complaint`).

---

## 3. Sincronización de Suscriptores Confirmados y Cumplimiento Ley 1581 de 2012

1. Desde `/admin/marketing/campaigns`, haga clic en **Sincronizar contactos**.
2. Seleccione la **Lista destino en Brevo** y la **Finalidad autorizada**:
   - **`brand_news` (Novedades de marca)**: exporta exclusivamente titulares que autorizaron novedades generales de la marca.
   - **`launch_notification` (Aviso de lanzamiento)**: exige elegir una **colección publicada** (`collection_slug`) y exporta únicamente a quienes autorizaron ser avisados sobre esa colección específica.
3. **Filtros obligatorios en servidor (no modificables desde la UI)**:
   - Doble confirmación vigente (`status = 'active'` y `confirmed_at IS NOT NULL`).
   - Versión de política vigente (`consent_policy_version >= ZAVEN_MIN_VALID_CONSENT_POLICY_VERSION`).
   - Sin baja previa (`unsubscribed_at IS NULL`), sin rebote duro/spam (`status <> 'bounced'`) y sin supresión de datos (`erased_at IS NULL`).
   - Minimización estricta: únicamente `email` (en minúsculas) y `NOMBRE` (`""` si es nulo); jamás se exportan IDs numéricos internos ni teléfonos.
4. **Lotes, cuotas y reanudación**:
   - El proceso se ejecuta de forma asíncrona en lotes de hasta `1.000` contactos, con cuota máxima de **3 sincronizaciones cada 60 minutos** y exclusión mutua (solo una corrida activa a la vez; un intento simultáneo responde `HTTP 409`).
   - Si un lote intermedio falla (`partial_failure`), utilice el botón **Reanudar lotes faltantes**: ZAVEN retoma desde el último cursor persistido sin duplicar contactos.
5. **Propagación bidireccional de bajas y supresiones (`FR-019`)**:
   - Toda baja o anonimización ejecutada en ZAVEN se propaga de inmediato hacia Brevo (`emailBlacklisted = true` o `DELETE /v3/contacts/{email}`).
   - Si Brevo está temporalmente indisponible, el correo se guarda cifrado (AEAD Fernet) en una cola efímera que se reintenta automáticamente y se **borra físicamente** apenas Brevo confirma. Mientras existan bajas pendientes sin propagar, ZAVEN bloquea nuevos envíos (`HTTP 503 brevo_outbox_pending`) para impedir envíos no autorizados.

---

## 4. Creación, Programación (Hora Colombia UTC-5) y Envío de Campañas

1. Haga clic en **Nueva campaña** en `/admin/marketing/campaigns`.
2. Diligencie:
   - **Nombre interno**: 3 a 120 caracteres (solo visible en el backoffice).
   - **Asunto del correo**: 3 a 150 caracteres en una sola línea (sin saltos de línea).
   - **Plantilla activa**, **Lista de destinatarios** (debe tener `>= 1` suscriptor confirmado) y **Remitente verificado**.
3. Elija una de las tres acciones:
   - **Guardar borrador**: crea la campaña en Brevo en estado `Borrador` sin despacharla. Puede dispararla luego desde la tabla con **Enviar ahora** (protegido contra doble clic o envíos concurrentes con bloqueo transaccional `FOR UPDATE` → `HTTP 409`).
   - **Programar envío (UTC-5)**: ingrese fecha y hora en zona horaria oficial de Colombia (**`America/Bogota`, `UTC-5`**). Es obligatorio un margen mínimo de **5 minutos (`300` segundos)** respecto a la hora actual; fechas pasadas o con menos de 5 minutos son rechazadas con `HTTP 422` sin borrar el formulario.
   - **Crear y enviar**: crea la campaña y dispara el envío inmediato. Si Brevo crea la campaña pero falla el disparo (`sendNow`), ZAVEN conserva la campaña en estado **Borrador** y muestra el botón de recuperación **Enviar ahora** para evitar duplicados.

---

## 5. Interpretación de Métricas, Umbrales KPI y Diagnóstico de Estados

1. **Estados canónicos** (6 estados):
   - **Borrador (`draft`)**: creada y lista para despacharse con **Enviar ahora** (la edición posterior de un borrador desde ZAVEN está fuera de alcance).
   - **Programada (`scheduled`)**: agendada en Brevo para la hora `UTC-5` indicada.
   - **Enviando (`sending`)**: despacho en curso en los servidores de Brevo.
   - **Enviado (`sent`)**: despacho finalizado; el listado refresca automáticamente sus métricas cuando la última sincronización supera **5 minutos** (`300s`).
   - **Fallida (`failed`)**: Brevo suspendió o rechazó la campaña (revise `failure_reason` y límites de cuota en Brevo).
   - **Cancelada (`cancelled`)**: campaña cancelada o archivada en Brevo antes de completarse.
2. **Métricas en tiempo real ("Ver detalle") y semáforos KPI**:
   - Todas las tasas se calculan a **2 decimales** (mostrando `0,00%` de forma segura cuando las entregas son `0`):
     - **Tasa de entrega (`delivered / sent`)**: Meta **`>= 98,00%`**.
     - **Tasa de apertura única (`unique_opens / delivered`)**: Meta **`>= 25,00%`**.
     - **Tasa de clics únicos (`unique_clicks / delivered`)**: Meta **`>= 3,00%`**.
     - **Tasa de bajas (`unsubscriptions / delivered`)**: Meta **`< 0,50%`**.
   - Se presenta además el desglose de **Rebotes totales**, **Rebotes duros (`hardBounces`)** y **Rebotes blandos (`softBounces`)**.
3. **Modo degradado (`FR-021`) y soporte**:
   - Si el panel muestra el aviso **"Integración con Brevo temporalmente degradada"**, verifique que `ZAVEN_BREVO_API_KEY` (o `/run/secrets/zaven_brevo_api_key`) esté vigente y no haya sido revocada en Brevo.
   - En **Modo Demostración**, todo el módulo funciona localmente en `sessionStorage` (`zaven:demo:marketing:*`) con 6 campañas semilla y 0 solicitudes externas; use **Restablecer datos demo** para volver al estado inicial.
