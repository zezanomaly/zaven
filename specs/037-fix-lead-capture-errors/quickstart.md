# Quickstart Validation Guide: Corrección de Fallo y Manejo Diferenciado de Errores en "Únete al Acceso Prioritario"

**Feature**: `037-fix-lead-capture-errors`  
**Date**: 2026-12-06  
**Referencias**: `spec.md`, `data-model.md`, `contracts/lead-capture-api.yaml`, `contracts/lead-capture-ui-contract.md`

---

## 1. Prerrequisitos

- PostgreSQL 16 activo (local o Docker Compose con servicio `db` saludable).
- Entorno virtual Python del backend (`backend/api`) con `pytest`, `pyright` y `hypothesis`.
- Node.js + npm en `frontend/` con `vitest`, `fast-check` y `astro check`.
- Migración `0017_leads_confirmation_cooldown.up.sql` aplicada mediante `./scripts/migrate.sh` (y verificada sin drift con `./scripts/check_drift.sh`).

---

## 2. Validación de Esquema y Migración (QG-4)

```bash
# Aplicar migraciones y verificar integridad de esquema PostgreSQL
./scripts/migrate.sh
./scripts/check_drift.sh
```

**Resultado esperado**: Migración `0017_leads_confirmation_cooldown` aplicada sin errores y `check_drift.sh` reporta cero diferencias.

---

## 3. Validación Automatizada Dual: Backend + Frontend (QG-2, QG-3, `SC-005`)

### 3.1 Backend (`pytest` + `pyright`)

```bash
# Pruebas unitarias, integración y contrato de captación de leads
pytest backend/api/app/routers/public/leads.test.py backend/api/tests/ -k "lead or ratelimit or contract" -v

# Verificación de tipado estático
pyright backend/api/app
```

**Escenarios obligatorios verificados**:
1. Normalización de correo (`"  Ana@Example.COM  "` → `"ana@example.com"`), límites `3–254`, `source` `1–60`, `purpose`/`collection_slug` (`launch_notification` vs. `brand_news`) y rechazo `422` sin fuga de `details` internos (`FR-003`, `FR-007`).
2. Paridad anti-enumeración (`202 Accepted` + mensaje neutro invariante + paridad p95 `≤ 50 ms`) para los 5 estados previos: pendiente vigente (`< 48 h`), pendiente expirado (`> 48 h`), confirmado/activo, dado de baja y anonimizado (`FR-004`).
3. Enfriamiento anti-*mail bombing*: segundo envío `< 15 min` suprime despacho (`pending_throttled`), envío `≥ 15 min` despacha hasta tope de `3` sin extender la ventana original de `48 h` (`FR-008`).
4. Campo señuelo (`website` no vacío) descarta silenciosamente con `202 Accepted` idéntico y emite auditoría `HONEYPOT_TRIGGERED` (`FR-010`, `FR-009`).
5. Limitador de tasa (`5 req/min`) rechaza `X-Forwarded-For` no confiable, responde `429` (`RATE_LIMITED` + `Retry-After`) y emite auditoría `RATE_LIMITED` (`FR-005`, `FR-009`, `FR-010`).
6. Fallo síncrono al persistir o programar tarea ejecuta reversión atómica y retorna `503` (`TEMPORARY_UNAVAILABLE`) + auditoría; fallo asíncrono SMTP mantiene registro pendiente, ejecuta hasta `3` reintentos exponenciales (`1m / 5m / 15m` inyectados en tests) y emite `MAIL_DISPATCH_FAILED` sin PII/tokens/credenciales (`FR-006`, `FR-008`, `FR-009`).
7. Concurrencia: `≥ 8` solicitudes simultáneas con el mismo correo responden todas `202 Accepted` sin errores `500`, sin duplicados y con máximo un correo despachado (`FR-016`).

### 3.2 Frontend (`vitest` + `astro check` + build)

```bash
npm test --prefix frontend
npx --prefix frontend astro check
npm run build --prefix frontend
```

**Escenarios obligatorios verificados**:
1. Payload correcto: `consent: true`, `purpose: 'brand_news'` sin `collection_slug` en Home (`FinalCtaSection`), y `purpose: 'launch_notification'` con `collection_slug` cuando se proporciona colección.
2. Mensajes literales exactos para éxito (`FR-004`), correo inválido (`FR-003`), consentimiento omitido (`FR-003`), límite de tasa fijo sin interpolar `Retry-After` (`FR-005`), indisponibilidad temporal / atributo no editable / red / timeout `10 s` / respuesta malformada / código desconocido (`FR-006`, `FR-015`).
3. Ciclo de vida UI: estados `idle` → `loading` → `success` (limpia correo y consentimiento) / `error` (conserva correo y consentimiento); limpieza de avisos al editar o reenviar; prevención de doble clic y reactivación determinista (`FR-012`, `FR-013`).
4. Accesibilidad WCAG 2.1 AA: `role="alert"`/`aria-live="assertive"` en error, `role="status"`/`aria-live="polite"` en éxito, foco de teclado al campo inválido, `44×44 px` y cero `innerHTML` sobre datos dinámicos (`FR-014`).

---

## 4. Verificación de Latencia y Paridad Temporal (`SC-001`)

Ejecutar medición reproducible controlada sobre `POST /v1/leads` bajo carga nominal (`≤ 5 req/min` por conexión y `≤ 50 req/min` agregadas):
- **Servicio público (`POST /v1/leads`) y paridad temporal**: ejecutar `pytest tests/adversarial/public_catalog/test_enumeration_timing.py -v` (y muestreo de `≥ 30` solicitudes por cohorte nuevo vs. existente) verificando `p95 < 200 ms` (Principio IV) y `|p95_nuevo - p95_existente| ≤ 50 ms`.
- **Retroalimentación visual extremo a extremo en interfaz cliente**: medir con muestreo cronometrado (`performance.now()` desde `submit` hasta actualización del nodo `[data-feedback]` en estado `success` en `≥ 20` iteraciones válidas en entorno de pruebas) verificando `p95 < 1000 ms` y `p99 < 1500 ms`.

---

## 5. Verificación Integral Previa a Producción (`SC-007`)

En entorno de pruebas previo a producción, confirmar en el **100%** de los 5 flujos desde el formulario real "Únete al acceso prioritario":
1. **Correo nuevo**: `202 Accepted`, formulario se limpia y muestra exactamente `"¡Gracias! Si tu correo aún no está confirmado, revisa tu bandeja de entrada o carpeta de spam para completar tu acceso prioritario."`
2. **Reintento de correo existente**: `202 Accepted`, respuesta y estado visual idénticos sin revelar existencia previa.
3. **Ráfaga con exceso de cuota (> 5 envíos/min)**: muestra exactamente `"Demasiados intentos seguidos. Intenta nuevamente en unos segundos."` conservando el correo ingresado.
4. **Indisponibilidad temporal simulada (persistencia/programación de correo)**: muestra exactamente `"No podemos procesar tu solicitud en este momento. Intenta nuevamente en 5 minutos."`, el formulario sigue reintentable y la navegación pública del catálogo funciona sin degradación.
5. **Entrada inválida (correo malformado / consentimiento sin marcar)**: muestra exactamente el mensaje literal correspondiente y traslada el foco al campo inválido.

---

## 6. Compuerta Adversarial y No Regresión (QG-7, `SC-006`)

Ejecutar **3 corridas consecutivas** sobre captación de leads y los 7 flujos críticos verificando 100% de aprobación, 0 falsos positivos y presupuestos de tiempo (`< 30 min` backend, `< 15 min` frontend):

```bash
# Backend adversarial (3 corridas consecutivas, perfil adversarial-ci >= 10,000 iteraciones)
for i in 1 2 3; do
  HYPOTHESIS_PROFILE=adversarial-ci pytest tests/adversarial/ -v || break
done

# Frontend adversarial (3 corridas consecutivas, fast-check >= 2,000 local / >= 10,000 CI)
for i in 1 2 3; do
  npx vitest run --config tests/adversarial/vitest.config.ts || break
done
```

Toda anomalía detectada durante las corridas DEBE registrarse en `ADVERSARIAL_FINDINGS.md` validado contra su esquema JSON formal antes de aprobar la entrega.

---

## 7. Documentación Sincronizada (QG-6, `FR-001`)

Antes del despliegue, confirmar actualización sincronizada de:
- Informe operativo de causa raíz, casos borde y matriz de errores vigente en `backend/docs/11-seguridad-y-operacion.md`.
- Contrato OpenAPI `backend/api/openapi.json` verificado mediante `pytest backend/api/tests/test_contract.py -v`.
- `README.md`, `AGENT.md` y diccionarios de datos afectados por `0017_leads_confirmation_cooldown`.
