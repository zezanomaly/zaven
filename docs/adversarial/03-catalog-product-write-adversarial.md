# Flujo 3: Gestión de Catálogos y Productos (Escritura Admin)
**Archivo**: `docs/adversarial/03-catalog-product-write-adversarial.md`  
**Owner**: Backend Lead + Product  
**Prioridad**: P0 — Integridad de datos, fraude de precios

---

## 1. Objetivo
Impedir que un **admin comprometido o API maliciosa** pueda:
- Inyectar SQL/NoSQL en campos de texto (búsqueda, filtros, descripciones)
- Manipular precios, stock, SKUs para fraude financiero
- Crear estados de datos imposibles (productos huérfanos, ciclos en jerarquías)
- Evadir auditoría y validaciones de negocio
- Ejecutar XSS persistente en storefront público

---

## 2. Superficie de Ataque

| Endpoint / Operación | Vectores |
|----------------------|----------|
| **POST /admin/catalogs** | Name/description XSS, SQLi en slug, parent_id cycle |
| **POST /admin/products** | Price overflow, negative stock, SKU collision, variant injection |
| **PATCH /admin/products/{id}** | Partial update race condition, field-level bypass |
| **POST /admin/collections** | Product injection via array manipulation, circular refs |
| **Bulk operations** | CSV/JSON injection, batch size DoS, transaction bypass |

---

## 3. Escenarios Adversariales Obligatorios

### 3.1 SQL/NoSQL Injection en Filtros y Búsqueda
```python
# tests/adversarial/catalog/test_injection.py
SQLI_PAYLOADS = [
    "'; DROP TABLE products; --",
    "' OR '1'='1",
    "' UNION SELECT password FROM users --",
    "admin'--",
    "'; WAITFOR DELAY '00:00:10'--",  # Time-based
    {"$ne": null},  # MongoDB/NoSQL
    {"$gt": ""},
    {"$where": "sleep(1000)"},
]

@pytest.mark.parametrize("payload", SQLI_PAYLOADS)
def test_catalog_search_sql_injection_blocked(payload):
    resp = client.get("/admin/catalogs", params={"search": payload, "q": payload})
    assert resp.status_code in (200, 400, 422)  # Nunca 500
    # Verificar que no hay error de DB en respuesta
    assert "syntax error" not in resp.text.lower()
    assert "postgresql" not in resp.text.lower()
    assert "mongodb" not in resp.text.lower()
```

### 3.2 XSS Persistente en Descripciones / Campos Ricos
```python
XSS_PAYLOADS = [
    "<img src=x onerror=alert(1)>",
    "<svg onload=alert(1)>",
    "javascript:alert(1)",
    "<iframe src=javascript:alert(1)>",
    "<details open ontoggle=alert(1)>",
    "<math><mtext></mtext><script>alert(1)</script>",  # Mutation XSS
    "<!--[if IE]><script>alert(1)</script><![endif]-->",  # Conditional
]

@pytest.mark.parametrize("payload", XSS_PAYLOADS)
def test_product_description_xss_sanitized(payload):
    product = create_product_payload(description=payload)
    resp = client.post("/admin/products", json=product)
    assert resp.status_code in (200, 201)
    # Verificar en storefront público que NO ejecuta
    public_resp = client.get(f"/public/products/{resp.json()['id']}")
    assert payload not in public_resp.text  # Sanitizado o escapado
    assert "<script>" not in public_resp.text
```

### 3.3 Manipulación de Precios y Stock (Fraude Financiero)
```python
@given(st.one_of(
    st.floats(allow_nan=False, allow_infinity=False, min_value=-1e10, max_value=1e10),
    st.integers(min_value=-2**63, max_value=2**63-1),
    st.just(float('inf')), st.just(float('-inf')), st.just(float('nan')),
))
def test_price_validation_bounds(price):
    product = create_product_payload(price=price)
    resp = client.post("/admin/products", json=product)
    # Debe rechazar: negativos, NaN, Inf, overflow, precision > 2 decimales
    if price <= 0 or math.isnan(price) or math.isinf(price) or price > 999999.99:
        assert resp.status_code == 422
    else:
        assert resp.status_code in (200, 201)
        assert resp.json()["price"] == round(price, 2)  # Precision fija
```

### 3.4 SKU Collision y Unicidad bajo Concurrencia
```python
def test_sku_uniqueness_under_race_condition():
    # Intentar crear 100 productos con MISMO SKU concurrentemente
    sku = "ADVERSARIAL-SKU-001"
    async def create_product():
        return await async_client.post("/admin/products", json={"sku": sku, ...})
    
    results = await asyncio.gather(*[create_product() for _ in range(100)], return_exceptions=True)
    # Exactamente 1 debe éxito, 99 deben fallar con 409 Conflict
    successes = [r for r in results if hasattr(r, 'status_code') and r.status_code == 201]
    conflicts = [r for r in results if hasattr(r, 'status_code') and r.status_code == 409]
    assert len(successes) == 1
    assert len(conflicts) == 99
```

### 3.5 Jerarquías Cíclicas (Catalog → Parent → Child → Catalog)
```python
def test_catalog_hierarchy_cycle_prevention():
    # Crear A -> B -> C -> A
    cat_a = client.post("/admin/catalogs", json={"name": "A"}).json()
    cat_b = client.post("/admin/catalogs", json={"name": "B", "parent_id": cat_a["id"]}).json()
    cat_c = client.post("/admin/catalogs", json={"name": "C", "parent_id": cat_b["id"]}).json()
    
    # Intentar cerrar ciclo: A.parent = C
    resp = client.patch(f"/admin/catalogs/{cat_a['id']}", json={"parent_id": cat_c["id"]})
    assert resp.status_code == 422  # Cycle detection
    assert "cycle" in resp.json()["detail"].lower()
```

### 3.6 Variant Injection / Prototype Pollution
```python
@given(st.dictionaries(
    st.text(max_size=50), 
    st.one_of(st.text(max_size=500), st.integers(), st.lists(st.text()), st.none()),
    max_size=20
))
def test_variant_attributes_no_prototype_pollution(attrs):
    # Intentar inyectar __proto__, constructor, prototype
    malicious_attrs = {**attrs, "__proto__": {"isAdmin": True}, "constructor": {"prototype": {"polluted": True}}}
    product = create_product_payload(variants=[{"attributes": malicious_attrs}])
    resp = client.post("/admin/products", json=product)
    if resp.status_code == 201:
        # Verificar que NO se contaminó Object.prototype
        assert not hasattr(Object.prototype, "polluted")
        assert not getattr(Object.prototype, "isAdmin", False)
```

---

## 4. Property-Based Testing (Hypothesis)

```python
# Estrategia: productos "casi válidos" que rompen invariantes de negocio
valid_product_base = st.fixed_dictionaries({
    "name": st.text(min_size=1, max_size=200),
    "description": st.text(max_size=5000),
    "price": st.decimals(min_value=0.01, max_value=999999.99, places=2),
    "sku": st.text(alphabet=st.characters(whitelist_categories=('L','N'), whitelist_characters='-'), min_size=3, max_size=50),
    "stock": st.integers(min_value=0, max_value=1000000),
    "variants": st.lists(variant_strategy(), min_size=0, max_size=50),
})

adversarial_product = st.one_of(
    valid_product_base.map(lambda p: {**p, "price": -1}),           # Precio negativo
    valid_product_base.map(lambda p: {**p, "stock": -100}),         # Stock negativo
    valid_product_base.map(lambda p: {**p, "sku": ""}),             # SKU vacío
    valid_product_base.map(lambda p: {**p, "variants": [{"sku": "DUP"}] * 10}),  # SKU dup en variantes
    valid_product_base.map(lambda p: {**p, "description": "<script>alert(1)</script>" * 100}),  # XSS largo
)

@given(adversarial_product)
def test_product_create_resilient(product):
    resp = client.post("/admin/products", json=product)
    assert resp.status_code != 500  # Nunca crash
    if resp.status_code == 201:
        # Verificar invariantes post-creación
        assert resp.json()["price"] >= 0
        assert resp.json()["stock"] >= 0
```

---

## 5. Herramientas y Recursos

| Herramienta | Uso |
|-------------|-----|
| **SQLMap** | `sqlmap -u "http://api/admin/catalogs?search=test" --batch` — test automatizado SQLi |
| **NoSQLMap** | Para inyección MongoDB/DocumentDB |
| **XSS Payloads** | `https://github.com/payloadbox/xss-payload-list` |
| **Hypothesis** | Generación de productos adversariales |
| **Chaos Mesh / Litmus** | Inyectar latencia/fallos en DB para testear race conditions |

---

## 6. Criterios de Aceptación

- [ ] 0 SQLi/NoSQLi exitosos en 10,000 payloads generados
- [ ] 0 XSS persistente en storefront (CSP + sanitización dual)
- [ ] Precio/Stock: 100% validación server-side, 0 valores imposibles en DB
- [ ] SKU unicidad: 0 duplicados bajo carga concurrente (1000 req/s)
- [ ] Jerarquías: 0 ciclos posibles, depth máximo enforced (ej: 10 niveles)
- [ ] Auditoría: 100% operaciones de escritura loggeadas con user_id, ip, payload hash

---

## 7. Integración CI

```yaml
jobs:
  adversarial-catalog-write:
    runs-on: ubuntu-latest
    timeout-minutes: 60
    steps:
      - uses: actions/checkout@v4
      - name: Start test DB with chaos
        run: docker-compose -f docker-compose.chaos.yml up -d
      - name: Run adversarial catalog suite
        run: pytest tests/adversarial/catalog_write/ -v --hypothesis-max-examples=20000 -n auto
      - name: SQLMap scan (non-destructive)
        run: |
          pip install sqlmap
          sqlmap -u "http://localhost:8000/admin/catalogs?search=test" --batch --level=1 --risk=1 --threads=5
      - name: Verify audit logs
        run: python scripts/verify_audit_coverage.py
```

---

## 8. Referencias de Código del Proyecto

- `backend/api/tests/test_admin_catalogs.py`
- `backend/api/tests/test_admin_products_collection.py`
- `backend/api/app/routers/admin/catalog.test.py`
- `backend/api/app/routers/admin/people.test.py` (si maneja productos)
- `frontend/src/scripts/products.test.ts`
- `frontend/src/scripts/collections.test.ts`
- `backend/api/app/models/product.py` — validaciones Pydantic/SQLAlchemy