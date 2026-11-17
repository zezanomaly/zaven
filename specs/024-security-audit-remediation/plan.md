# Implementation Plan: Remediación Integral de Auditoría de Seguridad (Security Hardening)

**Branch**: `024-security-audit-remediation` | **Date**: 2026-11-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/024-security-audit-remediation/spec.md`

---

## Summary

Implementar un plan de remediación integral y hardening de seguridad para resolver los 4 hallazgos principales identificados durante la auditoría de seguridad del proyecto ZAVEN:
1. **Confinamiento de medios y mitigación de Path Traversal (ZAV-SEC-01 / ZAV-SEC-05)**: Validación sintáctica estricta por regex, decodificación recursiva de percent-encoding, normalización canónica multiplataforma (`realpath` prefix-match) y bloqueo de rutas fuera del contenedor base.
2. **Aislamiento de SVG y prevención de Stored XSS (ZAV-SEC-02)**: Forzado obligatorio de `Content-Disposition: attachment`, directivas CSP estrictas (`default-src 'none'; sandbox`), validación pre-persistencia de magic bytes y sanitización de etiquetas ejecutables.
3. **Blindaje de Rate Limiting e Identidad de Red (ZAV-SEC-03)**: Sustitución de `trust_forwarded_for` global por `TRUSTED_PROXIES` en notación CIDR, modo *fail-closed* por defecto para transporte directo, cuantificación de límites en 7 superficies y cabeceras completas HTTP 429.
4. **Revocación de Sesiones del Lado Servidor (ZAV-SEC-04)**: Persistencia atómica de identificadores de sesión revocados en la tabla `zaven.revoked_tokens` de PostgreSQL 16 al invocar `/auth/logout`, caché local LRU en memoria con contingencia *fail-closed*, auditoría estructurada JSON de intentos de replay y unificación del error HTTP 401 `SESSION_INVALID`.
5. **Protección DoS en Cargas Multimedia (FR-012)**: Rechazo temprano HTTP 413 ante `Content-Length > 10 MB`, streaming con backpressure y timeout de lectura de 30s.

---

## Technical Context

**Language/Version**: Python 3.12 (FastAPI 0.115+)  
**Primary Dependencies**: FastAPI, Starlette, Pydantic v2, psycopg 3 (`psycopg_pool`), `defusedxml` / parser XML seguro  
**Storage**: PostgreSQL 16 (esquema `zaven`, tabla `zaven.revoked_tokens`) + Sistema de archivos local (`uploads_dir`) / Cloudinary  
**Testing**: `pytest`, `pytest-asyncio`, `k6` v0.50+ para pruebas de carga y anti-spoofing de IP  
**Target Platform**: Linux (entornos Docker Compose y producción) y Windows (soporte de desarrollo local con confinamiento de unidades)  
**Project Type**: Servicio web API REST (Backend FastAPI)  
**Performance Goals**: Degradación de latencia p95 ≤ 5% bajo carga sostenida (SC-005, 50 VUs k6)  
**Constraints**: Modo *fail-closed* ante indisponibilidad del almacén de revocación (FR-011), límite de tamaño de archivo de 10 MB (FR-012), límite duro de 100,000 registros de revocación activos (FR-009), cero filtración de rutas del sistema operativo en errores (FR-001)  
**Scale/Scope**: 7 superficies de rate limiting cuantificadas, mitigación en 4 endpoints críticos (`/media/*`, `/auth/logout`, `/auth/login`, `/admin/*`)  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio Constitucional | Estado | Justificación y Cumplimiento |
|--------------------------|--------|------------------------------|
| **I. Integridad de BD e Inmutabilidad** | **PASS** | Creación de tabla `zaven.revoked_tokens` en PostgreSQL 16 con clave primaria hash SHA-256 e índice para purga. Modelos Pydantic v2 congelados (`frozen=True`) para registros de auditoría y reglas de confinamiento. |
| **II. Test-First y Evidencia Empírica** | **PASS** | Suites de pruebas unitarias y de integración `test_security_hardening.py` ejecutadas con `pytest` y script de k6 para verificación cuantitativa de rate limiting (SC-003). |
| **III. Clean Code y SOLID** | **PASS** | Capas delgadas en FastAPI: separación de utilitarios de confinamiento (`app.media_security`), resolución de IP (`app.ratelimit`) y servicio de revocación (`app.services.session_service`). Manejo explícito de excepciones vía `ApiError`. |
| **IV. Seguridad, Privacidad y Habeas Data** | **PASS** | Cumplimiento de la Ley 1581: cero PII en eventos de auditoría `session_replay_attempt`, cookies administrativas `HttpOnly; Secure; SameSite=Lax`, invalidación efectiva en servidor al cerrar sesión. |
| **V. Estándares PostgreSQL y Migraciones** | **PASS** | Migración formal `0012_revoked_tokens.up.sql` y `0012_revoked_tokens.down.sql` con roles segregados (`GRANT` a `zaven_admin`, `REVOKE` a `zaven_web`) y centralización de conexiones en `Database.admin`. |

*Resultado*: **5/5 Gates Aprobados sin violaciones.**

---

## Project Structure

### Documentation (this feature)

```text
specs/024-security-audit-remediation/
├── plan.md              # Plan de implementación técnica (este archivo)
├── research.md          # Fase 0: Decisiones y justificaciones de arquitectura
├── data-model.md        # Fase 1: Esquema físico PostgreSQL y modelos de aplicación
├── contracts/           # Fase 1: Contratos OpenAPI para endpoints de seguridad
│   └── security-api.yaml
├── quickstart.md        # Fase 1: Guía de validación y escenarios de verificación
└── tasks.md             # Fase 2: Tareas atómicas ordenadas por dependencia (/speckit-tasks)
```

### Source Code Layout

```text
backend/
├── api/
│   ├── app/
│   │   ├── config.py                 # Adición de ZAVEN_TRUSTED_PROXIES y MAX_MEDIA_SIZE_MB
│   │   ├── errors.py                 # Mapeo de errores tipados (400, 401, 409, 413, 415, 429)
│   │   ├── main.py                   # Hardening de /media/{storage_key:path} y cabeceras CSP
│   │   ├── ratelimit.py              # Algoritmo de IP confiable CIDR y tabla de rate limit
│   │   ├── security.py               # Integración de validación de revocación en authenticate()
│   │   ├── media_security.py         # NUEVO: Confinamiento de rutas, magic bytes y sanitización SVG
│   │   ├── routers/
│   │   │   └── admin/
│   │   │       ├── auth.py           # Invocación de revocación server-side en /auth/logout
│   │   │       └── catalog.py        # Validación de magic bytes y límite 10 MB en subida de medios
│   │   └── services/
│   │       └── session_service.py    # NUEVO: Lógica de revocación, caché LRU y purga periódica
│   └── tests/
│       ├── test_security_hardening.py  # NUEVO: Pruebas unitarias de Path Traversal, SVG, Logout e IP
│       └── load/
│           └── k6_spoofing_test.js     # NUEVO: Script de prueba automatizada k6 (SC-003)
└── db/
    ├── 0012_revoked_tokens.up.sql    # NUEVA migración: tabla zaven.revoked_tokens
    └── 0012_revoked_tokens.down.sql  # NUEVA migración: reversión segura
```

**Structure Decision**: Se mantiene la estructura existente monolítica modular de FastAPI en `backend/api/app/` y migraciones versionadas en `backend/db/`. Se encapsula la lógica de seguridad especializada en dos nuevos módulos reutilizables: `media_security.py` (confinamiento FS + sanitización SVG) y `session_service.py` (persistencia y caché de revocaciones), preservando la cohesión y el principio de responsabilidad única. **Precondición T020**: El directorio `backend/api/tests/load/` debe existir antes de instanciar `k6_spoofing_test.js` (creado en scaffolding T001/T020 con `mkdir -p backend/api/tests/load`).

---

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

*No violations detected. Zero unnecessary abstractions or external dependencies introduced.*
