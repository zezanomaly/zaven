# Guía de Validación Rápida (Quickstart E2E): Campañas de Email Marketing con Brevo

**Feature Branch**: `036-brevo-email-campaigns`  
**Especificación**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md) | **Modelo de Datos**: [data-model.md](data-model.md)  
**Contratos**: [admin-marketing-api.yaml](contracts/admin-marketing-api.yaml) · [public-brevo-webhook-api.yaml](contracts/public-brevo-webhook-api.yaml)

---

## 1. Prerrequisitos y Variables de Entorno

Además de las variables estándar de PostgreSQL y OIDC de ZAVEN, el módulo incorpora las siguientes variables de entorno prefijadas con `ZAVEN_` (o inyectadas vía `/run/secrets` en producción):

| Variable | Obligatoria | Descripción |
| --- | :---: | --- |
| `ZAVEN_BREVO_API_KEY` | En uso real | Clave API v3 de Brevo (`SecretStr`, solo servidor; si falta, el módulo entra en estado degradado *fail-closed* `FR-021`). |
| `ZAVEN_BREVO_WEBHOOK_SECRET` | En webhook | Secreto Bearer compartido configurado en Brevo Marketing Webhooks (`FR-011`). |
| `ZAVEN_BREVO_DEFAULT_LIST_ID` | Opcional | ID numérico de la lista predeterminada preseleccionada en formularios y sincronización (`FR-010`). |
| `ZAVEN_MARKETING_ALLOWED_EMAILS` | Opcional | Lista separada por comas de correos corporativos con rol exclusivo `marketing` (`FR-001`). |
| `ZAVEN_MIN_VALID_CONSENT_POLICY_VERSION` | Opcional | Piso mínimo de versión de política de consentimiento solo si cambia sustancialmente la finalidad legal (`FR-010`). |

---

## 2. Migración de Base de Datos y Auditoría de Esquema (`QG-4`)

1. Aplicar la migración `0016_brevo_email_campaigns.up.sql` mediante el script oficial del repositorio:
   ```bash
   ./backend/scripts/migrate.sh
   ```
2. Ejecutar la auditoría estática del esquema PostgreSQL y verificar `0` errores y `0` warnings no justificados:
   ```bash
   psql "$ZAVEN_DATABASE_URL_ADMIN" -X -f backend/db/audit/schema_audit.sql
   ```
3. Verificar cero diferencias contra el snapshot esperado:
   ```bash
   ./backend/scripts/check_drift.sh
   ```

---

## 3. Escenarios de Validación End-to-End

### Escenario A — Control de acceso RBAC `admin` vs `marketing` (`US5`, `FR-001`)
1. Autenticar una cuenta presente únicamente en `ZAVEN_MARKETING_ALLOWED_EMAILS` (y dentro de `ZAVEN_ADMIN_ALLOWED_DOMAIN`).
2. Consultar `GET /auth/me` → verificar `200 OK` con `"role": "marketing"`.
3. Consultar `GET /admin/v1/marketing/catalogs` → verificar `200 OK`.
4. Intentar `GET /admin/v1/orders` o `GET /admin/v1/products` con la misma sesión → verificar rechazo *fail-closed* `HTTP 403` y asiento de auditoría en `zaven.marketing_audit_events` con `outcome = "rejected_forbidden"`.

### Escenario B — Sincronización por finalidad (`purpose`) y lotes idempotentes (`US2`, `FR-010`, `SC-002`, `SC-003`)
1. Sembrar en PostgreSQL leads mixtos: `brand_news` activos, `launch_notification` activos de una colección publicada, `pending`, `unsubscribed`, `bounced` y `erased_at IS NOT NULL`.
2. Invocar `POST /admin/v1/marketing/contacts/sync` con `purpose = "brand_news"` y `list_id` válido → verificar `202 Accepted` con `sync_run_id`.
3. Consultar `GET /admin/v1/marketing/contacts/sync/{sync_run_id}` → comprobar que solo los confirmados activos de `brand_news` fueron exportados con `email` y `NOMBRE` (`""` si `full_name IS NULL`), `0` IDs internos expuestos y `0` duplicados al repetir.
4. Intentar iniciar dos corridas concurrentes → verificar `HTTP 409 Conflict` impuesto por `ux_brevo_sync_runs_single_running`.

### Escenario C — Creación, fallo parcial, bloqueo `409` y programación en `America/Bogota` (`US1`, `US3`, `FR-003`–`FR-007`)
1. Crear campaña con `dispatch_mode = "draft"` → verificar `201 Created` en estado `draft`.
2. Disparar `POST /admin/v1/marketing/campaigns/{public_id}/send` en dos peticiones simultáneas → exactamente una responde `200 OK` (`status = "sending"`) y la concurrente responde `409 Conflict`.
3. Simular fallo de `sendNow` durante `dispatch_mode = "send_now"` → verificar `partial_created = true` y persistencia recuperable en `status = "draft"`.
4. Intentar `dispatch_mode = "schedule"` con `scheduled_at` a `4 minutos` en `America/Bogota` (`UTC-5`) → verificar rechazo `HTTP 422`; repetir con `+10 minutos` → verificar `201 Created` en estado `scheduled`.

### Escenario D — Listado paginado con TTL `5 min` y reporte detallado (`US4`, `FR-008`, `FR-009`, `SC-004`, `SC-005`)
1. Consultar `GET /admin/v1/marketing/campaigns?page=1&page_size=20` → comprobar orden `created_at DESC`, reconciliación de no terminales y refresco de métricas de campañas `sent` cuyo `last_reconciled_at` supere `5 minutos`.
2. Consultar `GET /admin/v1/marketing/campaigns/{public_id}` sobre una campaña con `0` entregas y otra con entregas reales → verificar `0.00` determinista ante denominador `0`, tasas sobre `entregas_exitosas` a `2` decimales y desglose `hard_bounces` / `soft_bounces`.

### Escenario E — Webhook Bearer (`unsubscribed`, `hardBounce`, `spam`) y propagación `FR-019` (`US2`, `FR-011`, `FR-019`, `SC-006`)
1. Enviar `POST /v1/webhooks/brevo` sin cabecera `Authorization: Bearer` → verificar `HTTP 401` y asiento de auditoría.
2. Enviar evento `unsubscribed` auténtico con `ts_event` anterior al último `confirmed_at` → verificar `200 OK` con `outcome = "discarded_stale"` sin revocar la suscripción activa.
3. Enviar eventos `unsubscribed` y `hardBounce` auténticos con `ts_event >= confirmed_at` → verificar transición a `status = 'unsubscribed'` y `status = 'bounced'` conservando intactos `consent_given_at`, `consent_policy_version`, `confirmed_at` y `capture_source`.
4. Ejecutar `POST /v1/subscriptions/unsubscribe` y `POST /admin/v1/leads/{public_id}/anonymize` simulando caída temporal de Brevo → verificar confirmación inmediata local, encolamiento en `zaven.brevo_propagation_outbox` con `encrypted_email` cifrado (`[redacted]` en `audit.change_log`) y `DELETE` físico tras drenaje exitoso.

### Escenario F — Modo Demostración aislado y accesibilidad (`US4`, `US5`, `FR-016`, `FR-017`)
1. Activar Modo Demostración en `/admin/login` y abrir `/admin/marketing/campaigns`.
2. Verificar las `6` campañas semilla, creación, envío, programación `UTC-5`, sincronización y botón "Restablecer datos demo" validando `0` solicitudes de red externas en DevTools y persistencia exclusiva en `sessionStorage` bajo `zaven:demo:marketing:*`.
3. Alternar tema claro/oscuro (`data-theme`), navegar con teclado (`:focus-visible`), validar controles `>= 44x44 px` y `prefers-reduced-motion: reduce`.

---

## 4. Comandos de Compuertas de Calidad (`QG-1` a `QG-7`)

```powershell
# QG-2: Pruebas backend (unitarias + integración PostgreSQL real)
pytest backend/api/app/services/brevo_client.test.py backend/api/app/routers/admin/marketing.test.py backend/api/app/routers/public/webhooks_brevo.test.py -v

# QG-2: Pruebas frontend (Vitest + fast-check)
npm test --prefix frontend

# QG-3: Análisis estático y build
pyright backend/api
npm run check --prefix frontend
npm run build --prefix frontend

# QG-6: Contrato OpenAPI sincronizado
python backend/api/scripts/export_openapi.py --check

# QG-7: Suite adversarial (3 corridas consecutivas limpias, 0 falsos positivos)
1..3 | ForEach-Object { pytest tests/adversarial/test_brevo_campaigns_adversarial.py --hypothesis-profile=adversarial-ci -q }
```
