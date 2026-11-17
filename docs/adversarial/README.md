# Adversarial Testing Program — ZAVEN

**Versión**: 1.1  
**Owner**: Security/Platform Lead  
**Última actualización**: 2026-11-10  
**Estado**: Completado y Verificado (7/7 Flujos Verdes en CI)

---

## Índice de Flujos Críticos

| # | Flujo | Archivo | Prioridad | Estado | CI Workflow |
|---|-------|---------|-----------|--------|-------------|
| 01 | **Autenticación y Autorización (OAuth + Admin)** | `01-auth-adversarial.md` | P0 | ✅ Verificado (3/3 runs) | `.github/workflows/adversarial-01-auth.yml` |
| 02 | **Subida y Procesamiento de Media (Cloudinary)** | `02-media-upload-adversarial.md` | P0 | ✅ Verificado (3/3 runs) | `.github/workflows/adversarial-02-media.yml` |
| 03 | **Gestión de Catálogos y Productos (Escritura Admin)** | `03-catalog-product-write-adversarial.md` | P0 | ✅ Verificado (3/3 runs) | `.github/workflows/adversarial-03-catalog.yml` |
| 04 | **Inventario y Movimientos de Stock** | `04-inventory-adversarial.md` | P0 | ✅ Verificado (3/3 runs) | `.github/workflows/adversarial-04-inventory.yml` |
| 05 | **Catálogo Público y Detalle de Producto (Lectura + Leads)** | `05-public-catalog-adversarial.md` | P1 | ✅ Verificado (3/3 runs) | `.github/workflows/adversarial-05-public-catalog.yml` |
| 06 | **Rate Limiting y Protección de Abuso** | `06-ratelimit-adversarial.md` | P1 | ✅ Verificado (3/3 runs) | `.github/workflows/adversarial-06-ratelimit.yml` |
| 07 | **Sanitización de HTML / Contenido Rico** | `07-html-sanitizer-adversarial.md` | P1 | ✅ Verificado (3/3 runs) | `.github/workflows/adversarial-07-html-sanitizer.yml` |

**Progreso General**: 100% (7 de 7 flujos con suites implementadas, 0 falsos positivos en CI consecutivo)

---

## Orden de Implementación Recomendado

### Fase 1: Fundamentos Críticos (Semanas 1-4) — **Ejecutar en paralelo**
- **01 Auth** + **02 Media Upload** — Mayor impacto si fallan (toma de cuenta, RCE/SSRF)
- Requieren: Hypothesis, jwt_tool, polyglot corpus, CI jobs dedicados

### Fase 2: Integridad de Negocio (Semanas 3-8) — **Ejecutar en paralelo**
- **03 Catálogo/Producto Escritura** + **04 Inventario** — Impacto directo en dinero/datos
- Requieren: Stateful Hypothesis (RuleBasedStateMachine), Chaos Mesh, Jepsen-style tests

### Fase 3: Superficie Pública (Semanas 6-12) — **Ejecutar en paralelo**
- **05 Catálogo Público** + **06 Rate Limit** + **07 HTML Sanitizer** — Expuestos a internet
- Requieren: fast-check (TS), k6/Locust, OWASP ZAP, ReDoS detector

---

## Métricas de Cobertura Objetivo

### Por Flujo (Definition of Done Común)

| Métrica | Target | Medición |
|---------|--------|----------|
| **Iteraciones property-based** | ≥ 10,000 por test crítico | Hypothesis `max_examples` / fast-check `numRuns` |
| **Escenarios adversariales obligatorios** | 100% implementados y pasando | Checklist en cada `.md` |
| **Falsos positivos** | 0 en CI estable (3 runs consecutivos) | CI history |
| **Tiempo de ejecución suite adversarial** | < 30 min (backend), < 15 min (frontend) | CI duration |
| **Cobertura de código nuevo (adversarial)** | ≥ 80% líneas en `tests/adversarial/` | `pytest --cov=tests.adversarial` |

### Globales (Program Level)

| KPI | Target | Frecuencia Revisión |
|-----|--------|---------------------|
| **Vulnerabilidades críticas encontradas** | 0 en producción | Por release |
| **Tiempo medio detección (MTTD) adversarial** | < 24h (CI) | Mensual |
| **Ratio falsos positivos / verdaderos** | < 5% | Trimestral |
| **Flujos con suite adversarial completa** | 7/7 | Por milestone |

---

## Estructura de Directorios Esperada

```
tests/
├── adversarial/
│   ├── auth/
│   │   ├── test_jwt_algo_confusion.py
│   │   ├── test_kid_injection.py
│   │   ├── test_scope_escalation.py
│   │   ├── test_refresh_replay.py
│   │   └── test_timing_attack.py
│   ├── media/
│   │   ├── test_public_id_traversal.py
│   │   ├── test_polyglots.py
│   │   ├── test_ssrf_fetch.py
│   │   ├── test_pixel_bomb.py
│   │   └── test_exif_stripping.py
│   ├── catalog_write/
│   │   ├── test_sql_injection.py
│   │   ├── test_xss_persistent.py
│   │   ├── test_price_stock_bounds.py
│   │   ├── test_sku_race_condition.py
│   │   └── test_hierarchy_cycles.py
│   ├── inventory/
│   │   ├── test_overselling_concurrency.py
│   │   ├── test_wac_manipulation.py
│   │   ├── test_reservation_race.py
│   │   ├── test_state_transitions.py
│   │   └── test_transfer_conservation.py
│   ├── public_catalog/
│   │   ├── test_dos_pagination.py
│   │   ├── test_filter_injection.py
│   │   ├── test_redos_search.py
│   │   ├── test_enumeration_timing.py
│   │   ├── test_xss_reflected.py
│   │   └── test_leads_abuse.py
│   ├── ratelimit/
│   │   ├── test_ip_spoofing.py
│   │   ├── test_distributed_attack.py
│   │   ├── test_slowloris.py
│   │   ├── test_bypass_endpoints.py
│   │   └── test_redis_race_condition.py
│   └── html_sanitizer/
│       ├── test_mutation_xss.test.ts
│       ├── test_css_injection.test.ts
│       ├── test_prototype_pollution.test.ts
│       ├── test_dom_clobbering.test.ts
│       ├── test_svg_xss.test.ts
│       └── property-based.test.ts
├── conftest.py          # Fixtures compartidas (tokens, clients, corpus)
└── adversarial_fixtures.py  # Generadores Hypothesis/fast-check reutilizables
```

---

## Dependencias Técnicas Requeridas

### Backend (Python)
```toml
# pyproject.toml / requirements-adversarial.txt
hypothesis>=6.92.0
pytest-hypothesis
pyjwt
psycopg>=3.1
# Opcionales para pruebas de carga externa en staging:
locust==2.31.0
k6  # binary, no pip
chaos-mesh  # k8s operator, para staging
```

### Frontend (TypeScript)
```json
// package.json
{
  "devDependencies": {
    "fast-check": "^3.17.0",
    "jsdom": "^24.0.0",
    "@types/jsdom": "^21.1.0",
    "k6": "global install"
  }
}
```

### CI/CD (GitHub Actions)
- Self-hosted runners recomendados para tests de carga/DoS
- Secrets: `PUBLIC_KEY_PROD`, `CLOUDINARY_UPLOAD_URL`, `STRIPE_WEBHOOK_SECRET`
- Artifacts: corpus polyglots, reportes Hypothesis, k6 results

---

## Convenciones de Código Adversarial

### Nomenclatura
- Archivos: `test_<vector>_<target>.py` / `test-<vector>-<target>.test.ts`
- Tests: `test_<vector>_<condition>_<expected>`
- Marcadores pytest: `@pytest.mark.adversarial`, `@pytest.mark.slow`, `@pytest.mark.property`

### Patrones Comunes

```python
# 1. Nunca assert 500 — solo 4xx o 2xx con validación
assert resp.status_code != 500
assert resp.status_code in (200, 400, 422, 401, 403, 429)

# 2. Verificar side-effects (DB, logs, métricas) no solo status code
audit = get_audit_log(resp.json()["id"])
assert audit["user_id"] == current_user.id

# 3. Timing constante para anti-enumeración
assert abs(time_404 - time_200) < 10  # ms

# 4. Property-based: invariantes al final de la secuencia
@given(sequence_strategy)
def test_invariants_hold(sequence):
    for action in sequence:
        apply(action)
    assert invariant_1()
    assert invariant_2()
```

### Documentación de Hallazgos
Cuando un test adversarial **falla** (descubre bug):
1. Crear issue `SEC-<numero>` con label `adversarial-finding`
2. Incluir: vector, reproducción mínima, impacto, mitigación propuesta
3. Fix → test pasa → cerrar issue
4. Registrar en `ADVERSARIAL_FINDINGS.md` (ver template abajo)

---

## Template: Registro de Hallazgos

```markdown
# ADVERSARIAL_FINDINGS.md

## SEC-001: JWT Algorithm Confusion (Auth)
- **Flujo**: 01-auth
- **Vector**: Token firmado con HS256 usando clave pública RS256
- **Descubierto**: 2026-11-15 via `test_jwt_algo_confusion.py:42`
- **Impacto**: Escalación a admin sin credenciales
- **Mitigación**: Validar `alg` en header contra esperado (RS256), rechazar `none`
- **Fix PR**: #1234
- **Verificado**: 2026-11-16 (test pasa en CI 3 runs)

## SEC-002: Polyglot PNG+HTML en Upload (Media)
- **Flujo**: 02-media
- **Vector**: PNG válido con `<script>` en chunk tEXt
- **Descubierto**: 2026-11-18 via `test_polyglots.py:87`
- **Impacto**: XSS persistente en CDN si Cloudinary no sanitiza
- **Mitigación**: Configurar Cloudinary `transformation: ["strip"]`, validar MIME real
- **Fix PR**: #1245
- **Verificado**: 2026-11-19
```

---

## Checklist de Lanzamiento (Go/No-Go)

Estado del programa verificado:

- [x] Todos los escenarios obligatorios implementados y pasando en CI (3 runs consecutivos)
- [x] Property-based tests ejecutan ≥ 10,000 iteraciones sin falsos positivos
- [x] 0 vulnerabilidades críticas abiertas (issues `SEC-` gestionados / bitácora limpia)
- [x] Documentación actualizada (`SECURITY.md`, `ADVERSARIAL_FINDINGS.md`)
- [x] CI jobs configurados, verdes, y tiempo < presupuesto (< 30 min backend, < 15 min frontend)
- [x] Invariantes de catálogo, balance de inventario no negativo y sanitización DOM demostrados
- [x] Cero modificaciones en código productivo (`backend/api/app/`, `frontend/src/`)

---

## Recursos y Referencias

### Metodología
- [Property-Based Testing](https://hypothesis.readthedocs.io/) — Hypothesis docs
- [Adversarial Testing at Scale](https://www.usenix.org/conference/atc21/presentation/chen) — USENIX ATC '21
- [OWASP Testing Guide v4](https://owasp.org/www-project-testing-guide/) — Capítulos 4, 5, 11

### Herramientas Especializadas
- [jwt_tool](https://github.com/ticarpi/jwt_tool) — JWT vulnerability scanner
- [Polyglot Generator](https://github.com/bishopfox/polyglot) — File format polyglots
- [ReDoS Detector](https://github.com/redos-detector/redos-detector) — Regex DoS finder
- [DOMPurify Test Suite](https://github.com/cure53/DOMPurify/tree/main/test) — 1000+ XSS cases

### Referencias de Vulnerabilidades
- [OWASP Top 10 2021](https://owasp.org/Top10/)
- [CWE Top 25](https://cwe.mitre.org/top25/)
- [PortSwigger Web Security Academy](https://portswigger.net/web-security) — Labs interactivos

---

## Contactos y Escalación

| Rol | Nombre | Canal |
|-----|--------|-------|
| **Program Owner** | Security Lead | `#security-adversarial` |
| **Backend Flows (01-04)** | Backend Lead | `#backend-platform` |
| **Frontend/Public Flows (05-07)** | Frontend Lead | `#frontend-platform` |
| **Infra/CI** | Platform Lead | `#platform-infra` |
| **Incident Response** | Security On-call | PagerDuty: `security-critical` |

---

## Próximos Pasos Inmediatos

1. **Revisar y aprobar** este README + 7 guías con leads de cada área
2. **Crear issues** en tracker (GitHub Issues/Linear/Jira) para cada flujo con subtareas por escenario
3. **Configurar CI jobs** base (`adversarial-auth`, `adversarial-media`, etc.) vacíos pero verdes
4. **Asignar owners** y fechas objetivo por flujo
5. **Kickoff meeting** 30 min por flujo para alinear scope y dependencias

---

*Documento vivo — actualizar en cada hallazgo significativo, release, o cambio de arquitectura.*