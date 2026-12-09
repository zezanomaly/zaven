# Implementation Plan: Corrección de Fallo y Manejo Diferenciado de Errores en "Únete al Acceso Prioritario"

**Branch**: `037-fix-lead-capture-errors` | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/037-fix-lead-capture-errors/spec.md`

---

## Summary

El diagnóstico exhaustivo de extremo a extremo (`research.md`, `FR-001`) identificó la causa raíz primaria del error genérico en el formulario público "Únete al acceso prioritario" (`LeadCaptureForm.astro`): una desalineación de contrato entre el frontend y `POST /v1/leads` (`LeadIn`, `extra="forbid"`) —el cliente enviaba `consent_privacy_policy: true` en lugar de `consent: true` y fijaba `purpose: 'launch_notification'` aun sin `collection_slug` en la página principal (`FinalCtaSection.astro`)— agravada por la ausencia de normalización previa de correo en `LeadIn`, la re-inyección pública de `details` de validación en `errors.py`, la falta de enfriamiento anti-*mail bombing* en `zaven.register_lead`, la falta de atomicidad entre persistencia y programación de correo, la falta de auditoría estructurada sin PII y la captura de todo fallo en cliente bajo un único mensaje genérico sin timeout ni accesibilidad WCAG 2.1 AA completa.

El enfoque técnico resuelve las cinco etapas de forma integral y mínimamente invasiva:
1. **PostgreSQL (`0017_leads_confirmation_cooldown`)**: añade control atómico de enfriamiento (`15 min`) y tope (`3 despachos`) dentro de la ventana original de `48 h` en `zaven.subscriptions` y refuerza `zaven.register_lead` para los 5 estados del ciclo de vida y concurrencia idempotente (`FR-004`, `FR-008`, `FR-016`).
2. **Backend FastAPI (`schemas_public.py`, `leads.py`, `errors.py`, `mailer.py`, `lead_audit.py`)**: normaliza correo antes de validar, alinea la taxonomía cerrada (`VALIDATION_ERROR`, `RATE_LIMITED`, `TEMPORARY_UNAVAILABLE`) sin fuga de detalles internos (`FR-007`), garantiza reversión atómica ante fallos síncronos de persistencia/programación y reintentos exponenciales asíncronos (`1m / 5m / 15m`) ante fallos del proveedor de correo (`FR-006`, `FR-008`), e incorpora auditoría estructurada sin PII/tokens/credenciales (`FR-009`).
3. **Frontend Astro + TypeScript (`storefront.ts`, `public-api.ts`, `lead-capture.ts`, `LeadCaptureForm.astro`, `UpcomingCollectionCard.astro`, `VariantSelector.astro`)**: corrige el payload (`consent`, `purpose` dinámico y alineación de todos los callers de `LeadIn` para compilación QG-3 limpia), agrega cliente tipado con *timeout* de `10 s` y mapeo cerrado con *fallback* a `TEMPORARY_UNAVAILABLE` (`FR-015`), implementa los 4 estados de interfaz, mensajes literales exactos con `textContent` (inmunidad mXSS), prevención de doble clic y accesibilidad WCAG 2.1 AA (`FR-012`–`FR-014`).
4. **Verificación y Gobernanza**: pruebas automatizadas duales (servicio y presentación), documentación operativa sincronizada (QG-6) y 3 corridas consecutivas de compuerta adversarial QG-7 sin regresiones sobre los 7 flujos críticos (`FR-011`, `SC-001`–`SC-007`).

---

## Technical Context

**Language/Version**: Python 3.12 (Backend FastAPI) + TypeScript / Astro 5 (Frontend Storefront) + SQL / PL/pgSQL (PostgreSQL 16)

**Primary Dependencies**:
- Backend: FastAPI, Pydantic v2 (`frozen=True`, `extra="forbid"`), `psycopg 3` + `psycopg_pool`, `pytest`, `httpx`, `hypothesis`, `pyright`
- Frontend: Astro 5, TypeScript, Vitest, `jsdom`, `fast-check`

**Storage**: PostgreSQL 16 (`zaven.leads`, `zaven.subscriptions`, funciones `SECURITY DEFINER` bajo `search_path = zaven, pg_temp`; migración aditiva `0017_leads_confirmation_cooldown.up.sql` / `.down.sql`)

**Testing**:
- Backend: `pytest` (unitarias, integración PostgreSQL real, contrato OpenAPI), `pyright`, suite adversarial `tests/adversarial/` (`hypothesis` perfil `adversarial-ci` `≥ 10,000` iteraciones)
- Frontend: `vitest` (unitarias, comportamiento de formulario, accesibilidad y grounding), `astro check`, `npm run build`, suite adversarial `tests/adversarial/vitest.config.ts` (`fast-check` `≥ 2,000` local / `≥ 10,000` CI)

**Target Platform**: Linux container (API + PostgreSQL 16) y navegadores web modernos desktop/móvil (Storefront SSG híbrido)

**Project Type**: Web application full-stack (`backend/` + `frontend/` + `tests/adversarial/`)

**Performance Goals**:
- Respuesta pública `POST /v1/leads`: `p95 < 200 ms` (Principio IV, despacho asíncrono)
- Paridad temporal anti-enumeración (correo nuevo vs. existente): `|p95_nuevo - p95_existente| ≤ 50 ms`
- Retroalimentación visual extremo a extremo en interfaz cliente: `p95 < 1000 ms` (`p99 < 1500 ms`)

**Constraints**:
- Ley 1581 de 2012 (doble opt-in `48 h` vía `POST`, SHA-256 binario de tokens, anonimización sin vinculación, cero PII/tokens/credenciales/payloads crudos en logs)
- Cuota anti-spam: `5 req/min` por conexión física o proxy confiable (`parsed_trusted_proxies`, anti-spoofing `X-Forwarded-For`), campo señuelo oculto (`aria-hidden="true"`, `tabindex="-1"`)
- Enfriamiento anti-*mail bombing*: `15 minutos` entre reenvíos y tope de `3 despachos` en la ventana original de `48 horas`
- Timeout determinista de cliente: `10 segundos`; accesibilidad WCAG 2.1 AA (`role="alert"`/`role="status"`, foco de teclado, `44×44 px`, contraste `≥ 4.5:1` / `≥ 3:1` en claro/oscuro, `prefers-reduced-motion`)
- Cero rediseño visual ni alteración de temas (`Out of Scope`) y cero regresiones en los 7 flujos críticos (QG-7: 3 corridas consecutivas, 100%, 0 falsos positivos)

**Scale/Scope**: Carga nominal de verificación hasta `5 req/min` por conexión y `50 req/min` agregadas; alcance focalizado en captación pública de leads (`POST /v1/leads` + `LeadCaptureForm.astro` + contrato compartido `LeadIn` + documentación QG-6 + suites de prueba/adversariales)

---

## Constitution Check

*GATE: Evaluated before Phase 0 research and re-evaluated after Phase 1 design (`data-model.md`, `contracts/`, `quickstart.md`).*

| Principio / Compuerta | Estado Pre-Phase 0 | Estado Post-Phase 1 | Evidencia de Cumplimiento en el Diseño |
|---|---|---|---|
| **I. Integridad y Autoridad de PostgreSQL e Inmutabilidad** | PASS | PASS | Enfriamiento de `15 min`, tope de `3 despachos` (`CHECK BETWEEN 0 AND 3`), ventana de `48 h` y concurrencia (`FOR UPDATE`) viven en PostgreSQL (`0017_leads_confirmation_cooldown`). `LeadAuditEvent` y esquemas usan inmutabilidad (`frozen=True`). Cero lógica de negocio crítica en frontend. |
| **II. TDD, Pirámide de Pruebas y Verificación Empírica** | PASS | PASS | El diseño separa lógica pura (`lead_audit.py`, `lead-capture.ts`, `mapLeadErrorCategory`) para ciclo Red-Green-Refactor en `pytest` + `vitest`, integración PostgreSQL, contrato OpenAPI y 3 corridas consecutivas adversariales (`Hypothesis >= 10,000`, `fast-check >= 2,000 / 10,000`). |
| **III. Simplicidad, Clean Code y SOLID** | PASS | PASS | Sin capas especulativas ni deuda técnica (se corrige el contrato real `consent` en lugar de añadir alias en backend). Módulos pequeños y puros (`lead_audit.py`, `lead-capture.ts`). Mensajes de usuario y documentación en español; identificadores de código/DB en inglés `snake_case`. Sin duplicar componentes de tema. |
| **IV. Seguridad, Privacidad y Habeas Data Estricto** | PASS | PASS | `POST /v1/leads` siempre responde `202 Accepted` idéntico (`< 200 ms`, despacho asíncrono vía `BackgroundTasks`, paridad `≤ 50 ms`) para los 5 estados y honeypot. Anti-spoofing por `parsed_trusted_proxies`. Cero PII/tokens/credenciales/cargas crudas en logs y cero `details` internos públicos (`FR-007`). Uso estricto de `textContent` (inmunidad mXSS). |
| **V. Estándares PostgreSQL y Migraciones SQL** | PASS | PASS | Conexiones centralizadas vía `app.db.Database` (`async with db.web(read_only=False)`), placeholders `%s`, cláusula `RETURNING id`, prefijo `ck_`, `SECURITY DEFINER SET search_path = zaven, pg_temp`, migración versionada par `0017_leads_confirmation_cooldown.up.sql` / `.down.sql` con `COMMENT ON` y permisos intactos. |
| **Arquitectura (Frontend WCAG 2.1 AA y Temas)** | PASS | PASS | 4 estados explícitos (`idle`, `loading`, `success`, `error`), `role="alert"` / `role="status"`, gestión de foco con `:focus-visible`, área táctil `≥ 44 px` (`--min-touch-target`), contraste `≥ 4.5:1` / `≥ 3:1` en claro/oscuro y `prefers-reduced-motion`, sin rediseño visual. |
| **QG-1..QG-7 (Quality Gates)** | PASS | PASS | `quickstart.md` prescribe ejecución obligatoria de `pytest`, `vitest`, `pyright`, `astro check`, `npm run build`, `check_drift.sh`, actualización sincronizada QG-6 (`README.md`, `AGENT.md`, diccionarios, `openapi.json`, doc operativa) y 3 corridas QG-7 (`< 30 min` backend, `< 15 min` frontend, `ADVERSARIAL_FINDINGS.md`). |

**Resultado de Compuerta Constitucional**: **APROBADO (0 violaciones)** — no requiere entradas de justificación en *Complexity Tracking*.

---

## Project Structure

### Documentation (this feature)

```text
specs/037-fix-lead-capture-errors/
├── spec.md                              # Especificación subsanada (32/32 senior-review)
├── plan.md                              # Este plan de implementación (/speckit-plan)
├── research.md                          # Phase 0: diagnóstico 5 etapas (FR-001) y decisiones
├── data-model.md                        # Phase 1: esquema 0017, máquina de 5 estados, auditoría y estado UI
├── quickstart.md                        # Phase 1: guía de validación E2E, latencia, SC-007 y QG-7
├── checklists/
│   ├── requirements.md                  # Checklist base de especificación
│   └── senior-review.md                 # Compuerta senior Pre-Plan (32/32 APROBADO)
├── contracts/
│   ├── lead-capture-api.yaml            # Contrato OpenAPI 3.1.0 de POST /v1/leads
│   └── lead-capture-ui-contract.md      # Contrato de mensajes literales, estados UI, timeout y WCAG 2.1 AA
└── tasks.md                             # Phase 2 output (/speckit-tasks — generado)
```

### Source Code (repository root)

```text
backend/
├── db/
│   └── migrations/
│       ├── 0005_leads.up.sql                          # Referencia actual (no modificar históricamente)
│       ├── 0017_leads_confirmation_cooldown.up.sql    # [NEW] Columnas de enfriamiento + register_lead actualizado
│       └── 0017_leads_confirmation_cooldown.down.sql  # [NEW] Reversión dev/test
├── api/
│   ├── openapi.json                                   # [MODIFY] Contrato OpenAPI sincronizado (QG-6, verificado por test_contract.py)
│   ├── app/
│   │   ├── schemas_public.py                          # [MODIFY] Normalización previa de email + LeadAccepted invariante
│   │   ├── lead_audit.py                              # [NEW] Eventos estructurados congelados sin PII/tokens/credenciales
│   │   ├── mailer.py                                  # [MODIFY] Reintentos exponenciales (1m/5m/15m) + auditoría MAIL_DISPATCH_FAILED
│   │   ├── errors.py                                  # [MODIFY] Taxonomía cerrada y supresión de `details` en /v1/leads
│   │   └── routers/public/
│   │       ├── leads.py                               # [MODIFY] Transacción atómica con programación, auditoría FR-009, 5 estados
│   │       └── leads.test.py                          # [MODIFY] Actualizar prueba de enfriamiento + casos FR-003..FR-016
│   └── tests/
│       └── unit/
│           └── test_lead_capture_errors.py            # [NEW] Unitarias de auditoría, taxonomía, reintentos y anti-fuga
└── docs/
    └── 11-seguridad-y-operacion.md                    # [MODIFY] Informe operativo causa raíz, casos borde y criterios vigentes (QG-6)

frontend/
└── src/
    ├── types/
    │   └── storefront.ts                              # [MODIFY] Alinear interfaz LeadIn con contrato real (consent, purpose)
    ├── lib/
    │   ├── public-api.ts                              # [MODIFY] PublicLeadApiError, timeout 10s, parseo defensivo, taxonomía cerrada
    │   └── lead-capture.ts                            # [NEW] Máquina pura de validación, payload, mensajes literales y mapeo seguro
    ├── components/public/
    │   ├── LeadCaptureForm.astro                      # [MODIFY] 4 estados, textContent, WCAG 2.1 AA, doble clic, purpose dinámico
    │   ├── UpcomingCollectionCard.astro               # [MODIFY] Alinear payload `consent` al tipo compartido LeadIn
    │   └── VariantSelector.astro                      # [MODIFY] Alinear caller de registerLead al contrato LeadIn (QG-3 sin errores TS)
    └── tests/
        ├── lead-capture.test.ts                       # [MODIFY/ADD] Cobertura completa capa presentación (SC-005)
        └── lead-capture-grounding.test.ts             # [VERIFY] Preservar invariantes honeypot y área táctil 44px

tests/
└── adversarial/
    ├── vitest.config.ts                               # [MODIFY] Incluir public_catalog/**/*.test.ts en suite adversarial frontend
    └── public_catalog/
        ├── test_leads_abuse.py                        # [MODIFY/EXTEND] Propiedades anti-enumeración, cooldown, spoofing, carreras
        ├── test_enumeration_timing.py                 # [VERIFY/EXTEND] Paridad temporal p95 <= 50 ms y latencia < 200 ms
        └── lead_capture_fuzz.test.ts                  # [NEW] Fuzzing fast-check (>= 2,000 local / >= 10,000 CI) de lead-capture.ts y errores
```

**Structure Decision**: Se adopta la estructura real full-stack existente de ZAVEN (`backend/db`, `backend/api`, `frontend/src`, `tests/adversarial`, `backend/docs`), introduciendo únicamente dos módulos puros de alta cohesión (`backend/api/app/lead_audit.py` y `frontend/src/lib/lead-capture.ts`) y una migración SQL aditiva (`0017_leads_confirmation_cooldown`), sin crear servicios ni abstracciones adicionales.

---

## Complexity Tracking

> No existen violaciones a la Constitución ZAVEN v1.3.0 que requieran justificación excepcional.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| *(Ninguna)* | — | — |
