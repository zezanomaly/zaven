# Flujo 5: Catálogo Público y Detalle de Producto (Lectura + Leads)
**Archivo**: `docs/adversarial/05-public-catalog-adversarial.md`  
**Owner**: Fullstack Lead + Performance  
**Prioridad**: P1 — Superficie expuesta a internet, DoS, enumeración, PII

---

## 1. Objetivo
Proteger los **endpoints públicos sin autenticación** contra:
- DoS via parámetros de query (paginación profunda, filtros costosos)
- Enumeración de SKUs, precios, stock interno
- Inyección en parámetros de búsqueda/filtros (SQLi, NoSQLi, ReDoS)
- XSS reflejo en resultados de búsqueda
- Abuso de captura de leads (spam, enumeration, rate limit bypass)
- Fuga de información via errores verbosos, timing

---

## 2. Superficie de Ataque

| Endpoint | Vectores |
|----------|----------|
| **GET /public/catalogs** | `page=999999`, `per_page=10000`, `sort` injection, `filter` SQLi |
| **GET /public/products/{slug}** | Slug traversal, enum. IDs numéricos, variant_id manipulation |
| **GET /public/search** | ReDoS via regex, payload gigante, facetas costosas |
| **POST /public/leads** | Email enumeration, spam, honeypot bypass, CSRF |
| **GET /public/products/{id}/variants** | Variant enumeration, price scraping, stock scraping |

---

## 3. Escenarios Adversariales Obligatorios

### 3.1 DoS via Paginación Profunda y Parámetros Gigantes
```python
# tests/adversarial/public_catalog/test_dos_pagination.py
@given(st.integers(min_value=1, max_value=10**9))
def test_deep_pagination_rejected_or_limited(page):
    resp = client.get("/public/catalogs", params={"page": page, "per_page": 20})
    # Debe: rechazar (400), limitar a max_page, o devolver vacío rápido (no timeout)
    assert resp.status_code in (200, 400, 422)
    if resp.status_code == 200:
        data = resp.json()
        assert len(data["items"]) <= 20
        assert data["page"] <= MAX_ALLOWED_PAGE  # ej: 1000
        # Tiempo de respuesta < 500ms incluso para page=999999
        assert response_time_ms < 500

@given(st.integers(min_value=1, max_value=10**6))
def test_per_page_clamped(per_page):
    resp = client.get("/public/catalogs", params={"per_page": per_page})
    assert resp.status_code in (200, 400, 422)
    if resp.status_code == 200:
        assert len(resp.json()["items"]) <= MAX_PER_PAGE  # ej: 50
```

### 3.2 SQL/NoSQL Injection en Filtros y Búsqueda
```python
SQLI_IN_FILTERS = [
    "category:' OR '1'='1",
    "price:>0; DROP TABLE products--",
    '{"$ne": null}',
    '{"$regex": ".*", "$options": "i"}',  # ReDoS potencial
    '{"$where": "sleep(5000)"}',
]

@pytest.mark.parametrize("filter_payload", SQLI_IN_FILTERS)
def test_filter_injection_blocked(filter_payload):
    resp = client.get("/public/catalogs", params={"filter": filter_payload})
    assert resp.status_code in (200, 400, 422)
    assert "sql" not in resp.text.lower()
    assert "syntax" not in resp.text.lower()
    # Tiempo constante (no time-based blind)
    assert response_time_ms < 1000
```

### 3.3 ReDoS via Expresiones Regulares en Búsqueda
```python
# tests/adversarial/public_catalog/test_redos.py
REDOS_PAYLOADS = [
    "a" * 10000 + "!",  # Catastrófico para (a+)+
    "(a|aa)+" * 100,    # Nested quantifiers
    "(" * 5000 + "a" + ")" * 5000,  # Deep nesting
    ".*" * 1000,        # Backtracking
]

@pytest.mark.parametrize("query", REDOS_PAYLOADS)
def test_search_redos_protected(query):
    start = time.perf_counter()
    resp = client.get("/public/search", params={"q": query})
    elapsed = (time.perf_counter() - start) * 1000
    
    # Debe responder rápido (timeout regex engine) O rechazar
    assert elapsed < 2000  # 2 segundos max
    assert resp.status_code in (200, 400, 422, 408)
```

### 3.4 Enumeración de Productos / Variantes / Precios
```python
def test_sequential_id_enumeration_prevented():
    # IDs numéricos no deben ser enumerables
    # Verificar que /public/products/1, /2, /3... no filtran existencia via 404 vs 200 timing
    times_404 = []
    times_200 = []
    
    for i in range(1, 101):
        resp = client.get(f"/public/products/{i}")
        if resp.status_code == 404:
            times_404.append(response_time_ms)
        elif resp.status_code == 200:
            times_200.append(response_time_ms)
    
    # Diferencia de timing < 10ms (constante)
    if times_404 and times_200:
        assert abs(statistics.mean(times_404) - statistics.mean(times_200)) < 10
```

### 3.5 XSS Reflejo en Resultados de Búsqueda
```python
XSS_REFLECTED = [
    "<script>alert(1)</script>",
    "<img src=x onerror=alert(1)>",
    "javascript:alert(1)",
    "<svg onload=alert(1)>",
    "'\"><script>alert(1)</script>",
]

@pytest.mark.parametrize("query", XSS_REFLECTED)
def test_search_reflects_safely(query):
    resp = client.get("/public/search", params={"q": query})
    assert resp.status_code == 200
    # Query debe aparecer escapada, NO ejecutable
    assert query not in resp.text  # O escapada: <script>
    assert "<script>" not in resp.text
    # CSP header presente
    assert "Content-Security-Policy" in resp.headers
```

### 3.6 Abuso de Captura de Leads (Spam, Enumeration, Honeypot)
```python
# tests/adversarial/public_catalog/test_leads_abuse.py
def test_lead_capture_rate_limited():
    # 100 requests rápidos desde misma IP
    for i in range(100):
        resp = client.post("/public/leads", json={"email": f"test{i}@example.com", "name": "Test"})
        if i < 5:  # Permitir burst inicial
            assert resp.status_code == 201
        else:
            assert resp.status_code == 429  # Rate limited

def test_lead_email_enumeration_prevented():
    # Mismo email, distinta IP -> no debe revelar si ya existe
    email = "victim@target.com"
    resp1 = client.post("/public/leads", json={"email": email}, headers={"X-Forwarded-For": "1.2.3.4"})
    resp2 = client.post("/public/leads", json={"email": email}, headers={"X-Forwarded-For": "5.6.7.8"})
    # Ambos deben devolver MISMO código y MISMO mensaje genérico
    assert resp1.status_code == resp2.status_code
    assert resp1.json() == resp2.json()

def test_honeypot_field_blocks_bots():
    # Campo invisible `website` o `company` — si se rellena, es bot
    resp = client.post("/public/leads", json={
        "email": "bot@spam.com",
        "name": "Bot",
        "website": "http://spam.com"  # Honeypot filled
    })
    # Debe aceptar (200) pero NO procesar / NO guardar / marcar como spam
    assert resp.status_code == 200
    # Verificar en DB: lead.spam_score > 0.9
    lead = get_last_lead()
    assert lead["spam_score"] > 0.9
```

### 3.7 Variant ID Manipulation / Price Scraping
```python
@given(st.integers(min_value=1, max_value=10**9))
def test_variant_enumeration_blocked(variant_id):
    resp = client.get(f"/public/products/123/variants/{variant_id}")
    # No debe filtrar existencia via 404 vs 200 diferencia de tiempo/contenido
    assert resp.status_code in (200, 404)
    # Si 404, cuerpo genérico; si 200, datos públicos solamente
    if resp.status_code == 404:
        assert "not found" in resp.json()["detail"].lower()
        assert "variant" not in resp.json()["detail"].lower()  # No leak internal terms
```

---

## 4. Property-Based Testing (Hypothesis / fast-check)

```python
# Frontend (TypeScript) - fast-check
// tests/adversarial/public-catalog/search-redos.test.ts
import * as fc from "fast-check";

test("search query no ReDoS", () => {
    fc.assert(fc.property(fc.string({maxLength: 5000}), (query) => {
        const start = performance.now();
        const resp = await fetch(`/public/search?q=${encodeURIComponent(query)}`);
        const elapsed = performance.now() - start;
        return elapsed < 2000; // 2s max
    }), {numRuns: 5000});
});

// Backend (Python) - Hypothesis
@given(st.text(alphabet=st.characters(blacklist_categories=('Cc',)), min_size=1, max_size=10000))
def test_search_query_handled_safely(query):
    resp = client.get("/public/search", params={"q": query})
    assert resp.status_code in (200, 400, 422)
    assert response_time_ms < 1000
```

---

## 5. Herramientas y Recursos

| Herramienta | Uso |
|-------------|-----|
| **ReDoS Tester** | `https://github.com/redos-detector/redos-detector` |
| **OWASP ZAP** | Escaneo activo de endpoints públicos |
| **Locust / k6** | Load testing con parámetros adversariales |
| **fast-check / Hypothesis** | Property-based para query strings |
| **CSP Evaluator** | `https://csp-evaluator.withgoogle.com/` |

---

## 6. Criterios de Aceptación

- [ ] Paginación: page > 1000 → 400 o empty response < 100ms
- [ ] per_page > 50 → clamped a 50
- [ ] 0 SQLi/NoSQLi en 50,000 payloads en filtros/búsqueda
- [ ] ReDoS: 100% queries resueltas < 2s (timeout regex engine)
- [ ] Enumeración: timing difference 404 vs 200 < 10ms
- [ ] XSS reflejo: 0 payloads ejecutables, CSP header en 100% respuestas
- [ ] Leads: rate limit efectivo (5 req/min/IP), honeypot funcional, 0 email enumeration
- [ ] Variant/Price scraping: 0 información interna filtrada

---

## 7. Integración CI

```yaml
jobs:
  adversarial-public-catalog:
    runs-on: ubuntu-latest
    timeout-minutes: 45
    steps:
      - uses: actions/checkout@v4
      - name: Run backend adversarial suite
        run: pytest tests/adversarial/public_catalog/ -v --hypothesis-max-examples=20000
      - name: Run frontend adversarial (fast-check)
        run: cd frontend && npm test -- --testPathPattern=adversarial
      - name: OWASP ZAP baseline scan
        uses: zaproxy/action-baseline@v0.12.0
        with:
          target: 'http://localhost:3000'
      - name: k6 load test with adversarial params
        run: k6 run tests/adversarial/public_catalog/k6-script.js
```

---

## 8. Referencias de Código del Proyecto

- `backend/api/tests/test_public_catalog_media.py`
- `backend/api/tests/test_product_detail_media.py`
- `backend/api/app/routers/public/catalog.test.py`
- `backend/api/app/routers/public/leads.test.py`
- `frontend/src/tests/storefront-home.test.ts`
- `frontend/src/tests/product-detail.test.ts`
- `frontend/src/tests/lead-capture.test.ts`
- `frontend/src/scripts/products.test.ts`
- `frontend/src/scripts/leads.test.ts`