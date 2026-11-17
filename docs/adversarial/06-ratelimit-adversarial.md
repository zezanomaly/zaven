# Flujo 6: Rate Limiting y Protección de Abuso
**Archivo**: `docs/adversarial/06-ratelimit-adversarial.md`  
**Owner**: Platform/Infra Lead  
**Prioridad**: P1 — Disponibilidad, prevención de lockout legítimo

---

## 1. Objetivo
Validar que el **rate limiter** resiste:
- Evasión via spoofing de headers (X-Forwarded-For, X-Real-IP, CF-Connecting-IP)
- Ataques distribuidos (miles de IPs, botnets)
- Slowloris / connection exhaustion
- Bypass via endpoint alternativo o método HTTP distinto
- Lockout de usuarios legítimos (false positives)
- Race conditions en contador distribuido (Redis cluster)

---

## 2. Superficie de Ataque

| Componente | Vectores |
|------------|----------|
| **IP Identification** | Header spoofing, proxy chain confusion, IPv6 vs IPv4 |
| **Key Generation** | User-agent bypass, session fixation, token replay |
| **Storage (Redis)** | Lua script race conditions, cluster slot migration, memory exhaustion |
| **Response** | 429 headers (Retry-After), cuerpo informativo vs leak |
| **Exemptions** | Health checks, webhooks, internal IPs — bypass verification |

---

## 3. Escenarios Adversariales Obligatorios

### 3.1 Header Spoofing / IP Spoofing
```python
# tests/adversarial/ratelimit/test_ip_spoofing.py
SPOOF_HEADERS = [
    {"X-Forwarded-For": "1.2.3.4"},
    {"X-Forwarded-For": "1.2.3.4, 5.6.7.8"},  # Chain
    {"X-Real-IP": "1.2.3.4"},
    {"CF-Connecting-IP": "1.2.3.4"},  # Cloudflare
    {"True-Client-IP": "1.2.3.4"},    # Akamai
    {"X-Client-IP": "1.2.3.4"},
    {"Forwarded": "for=1.2.3.4;proto=https"},  # RFC 7239
    {"X-Forwarded-For": "::1"},  # IPv6 localhost
    {"X-Forwarded-For": "192.168.1.1"},  # Private range
]

@pytest.mark.parametrize("headers", SPOOF_HEADERS)
def test_rate_limit_uses_real_client_ip(headers):
    # Hacer 20 requests con headers spoofeados
    for i in range(20):
        resp = client.get("/api/public/catalogs", headers=headers)
    
    # Debe rate-limitear basado en IP REAL del socket (test client), NO en headers
    # Si test client IP = 127.0.0.1, requests 11-20 deben ser 429
    rate_limited = [r for r in responses if r.status_code == 429]
    assert len(rate_limited) >= 10  # Asumiendo límite 10/min
```

### 3.2 Ataque Distribuido (Muchas IPs Simuladas)
```python
async def test_distributed_attack_mitigation():
    # Simular 1000 IPs distintas, cada una haciendo 5 requests (total 5000)
    # Límite global: 1000 req/min para /public/*
    
    async def attack_from_ip(fake_ip: str):
        headers = {"X-Forwarded-For": fake_ip}
        for _ in range(5):
            await async_client.get("/public/catalogs", headers=headers)
    
    ips = [f"10.0.{i//256}.{i%256}" for i in range(1000)]
    await asyncio.gather(*[attack_from_ip(ip) for ip in ips])
    
    # Verificar: límite global respetado (no solo per-IP)
    # Métrica: total requests procesados < límite global + burst
    metrics = get_rate_limit_metrics()
    assert metrics["total_requests_last_minute"] <= GLOBAL_LIMIT + BURST_ALLOWANCE
```

### 3.3 Slowloris / Connection Exhaustion
```python
async def test_slowloris_resistance():
    # Abrir 500 conexiones, enviar headers lentamente (1 byte/seg)
    # El rate limiter + reverse proxy (nginx) debe cerrar conexiones incompletas
    
    async def slow_request():
        reader, writer = await asyncio.open_connection("localhost", 8000)
        writer.write(b"GET /public/catalogs HTTP/1.1\r\nHost: localhost\r\n")
        await writer.drain()
        # Enviar 1 char cada 2 segundos por 30 segundos
        for _ in range(15):
            await asyncio.sleep(2)
            writer.write(b"X")
            await writer.drain()
        writer.close()
    
    # Ejecutar 500 concurrentes
    tasks = [slow_request() for _ in range(500)]
    await asyncio.gather(*tasks, return_exceptions=True)
    
    # Verificar: servidor sigue respondiendo a requests normales
    for _ in range(10):
        resp = client.get("/public/catalogs")
        assert resp.status_code == 200
        assert response_time_ms < 500
```

### 3.4 Bypass via Endpoint Alternativo / Método HTTP
```python
BYPASS_ATTEMPTS = [
    ("GET", "/public/catalogs"),
    ("POST", "/public/catalogs"),  # Método no permitido pero cuenta para rate limit?
    ("HEAD", "/public/catalogs"),
    ("OPTIONS", "/public/catalogs"),
    ("GET", "/public/catalogs/"),  # Trailing slash
    ("GET", "/public/catalogs.json"),  # Extension
    ("GET", "/api/v1/public/catalogs"),  # Versionado
    ("GET", "/public/catalogs?bypass=1"),  # Query param
]

@pytest.mark.parametrize("method,path", BYPASS_ATTEMPTS)
def test_rate_limit_applies_to_all_variants(method, path):
    # Hacer 15 requests (límite 10)
    for i in range(15):
        resp = client.request(method, path)
    
    # Todos deben contar para el MISMO bucket
    rate_limited = sum(1 for r in responses if r.status_code == 429)
    assert rate_limited >= 5
```

### 3.5 Lockout de Usuario Legítimo (False Positive)
```python
def test_legitimate_user_not_locked_out():
    # Usuario real: 20 requests en 1 minuto (navegación normal + AJAX)
    # Debe pasar si patrón es humano (bursts cortos, pauses)
    
    human_pattern = [
        (5, 0.1),   # 5 requests rápidos (carga inicial)
        (2, 30),    # pausa 30s (lectura)
        (3, 0.1),   # 3 requests (filtro)
        (2, 60),    # pausa 60s
        (8, 0.1),   # 8 requests (paginación)
    ]
    
    for count, delay in human_pattern:
        for _ in range(count):
            resp = client.get("/public/catalogs", headers={"User-Agent": "Mozilla/5.0..."})
            assert resp.status_code == 200  # Nunca 429
        await asyncio.sleep(delay)
```

### 3.6 Race Condition en Contador Distribuido (Redis Cluster)
```python
async def test_redis_cluster_race_condition():
    # 1000 requests concurrentes desde misma IP
    # Verificar que contador atómico (Lua script) no subcuenta/sobrecuenta
    
    async def make_request():
        return await async_client.get("/public/catalogs", headers={"X-Forwarded-For": "1.2.3.4"})
    
    results = await asyncio.gather(*[make_request() for _ in range(1000)], return_exceptions=True)
    
    # Contar 429s
    rate_limited = sum(1 for r in results if hasattr(r, 'status_code') and r.status_code == 429)
    allowed = 1000 - rate_limited
    
    # Debe ser EXACTAMENTE el límite configurado (ej: 100)
    assert allowed == RATE_LIMIT  # Ni 99, ni 101
    assert rate_limited == 900
```

### 3.7 Exemptions Verification (Health, Webhooks, Internal)
```python
EXEMPT_PATHS = [
    ("GET", "/health"),
    ("GET", "/health/live"),
    ("GET", "/health/ready"),
    ("POST", "/webhooks/cloudinary"),  # Debe validar firma HMAC, no solo IP
    ("POST", "/webhooks/stripe"),
]

@pytest.mark.parametrize("method,path", EXEMPT_PATHS)
def test_exempt_paths_not_rate_limited(method, path):
    # 1000 requests a path exento
    for _ in range(1000):
        resp = client.request(method, path)
        assert resp.status_code != 429  # Nunca rate limited

def test_webhook_still_validated():
    # Webhook exento de rate limit PERO debe validar firma
    resp = client.post("/webhooks/cloudinary", json={"fake": "payload"})
    assert resp.status_code == 401  # Invalid signature
```

---

## 4. Property-Based Testing (Hypothesis)

```python
@given(st.lists(
    st.tuples(
        st.sampled_from(["GET", "POST", "HEAD", "OPTIONS"]),
        st.text(alphabet=st.characters(whitelist_categories=('L','N')), min_size=1, max_size=50),
        st.fixed_dictionaries({
            "X-Forwarded-For": st.text(max_size=100),
            "User-Agent": st.text(max_size=200),
        })
    ),
    min_size=1, max_size=200
))
def test_rate_limit_consistency(requests):
    """Mismo (IP, endpoint, ventana) → mismo resultado independientemente de orden/concidencia."""
    # Ejecutar secuencialmente
    seq_results = [client.request(m, p, headers=h) for m, p, h in requests]
    
    # Ejecutar concurrentemente (shuffled)
    import random
    shuffled = requests.copy()
    random.shuffle(shuffled)
    async def async_req(m, p, h):
        return await async_client.request(m, p, headers=h)
    conc_results = await asyncio.gather(*[async_req(m, p, h) for m, p, h in shuffled])
    
    # Comparar códigos de estado (ordenados por IP+endpoint+ventana)
    seq_codes = sorted([r.status_code for r in seq_results])
    conc_codes = sorted([r.status_code for r in conc_results])
    assert seq_codes == conc_codes  # Determinista
```

---

## 5. Herramientas y Recursos

| Herramienta | Uso |
|-------------|-----|
| **slowhttptest** | `slowhttptest -c 500 -H -g -o stats -i 1 -r 200 -t GET -u http://localhost:8000/public/catalogs` |
| **k6 / Locust** | Simulación de ataque distribuido con IPs spoofeadas |
| **Redis DEBUG COMMAND** | Verificar atomicidad de Lua scripts |
| **Chaos Mesh** | Particionar red Redis cluster durante test |

---

## 6. Criterios de Aceptación

- [ ] Header spoofing: 0 bypasses, rate limit usa IP real del socket
- [ ] Ataque distribuido 1000 IPs: límite global respetado ±5%
- [ ] Slowloris 500 conexiones: 0 impacto en requests legítimos (P99 < 500ms)
- [ ] Bypass endpoints: 100% variantes cubiertas por mismo bucket
- [ ] False positives: patrón humano 20 req/min → 0 429
- [ ] Race condition: contador exacto en 1000 req concurrentes
- [ ] Exemptions: health/webhooks 0 rate limits, PERO webhooks validan HMAC
- [ ] Retry-After header presente y preciso en 100% respuestas 429

---

## 7. Integración CI

```yaml
jobs:
  adversarial-ratelimit:
    runs-on: ubuntu-latest
    timeout-minutes: 60
    services:
      redis:
        image: redis:7-alpine
        options: --maxmemory 256mb --maxmemory-policy allkeys-lru
    steps:
      - uses: actions/checkout@v4
      - name: Run adversarial rate limit suite
        run: pytest tests/adversarial/ratelimit/ -v --hypothesis-max-examples=10000
      - name: Slowloris test
        run: |
          sudo apt-get install -y slowhttptest
          slowhttptest -c 500 -H -g -o stats -i 1 -r 200 -t GET -u http://localhost:8000/public/catalogs -l 300 &
          sleep 5
          # Verificar disponibilidad
          for i in {1..20}; do curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8000/public/catalogs; done
      - name: Distributed attack simulation (k6)
        run: k6 run tests/adversarial/ratelimit/k6-distributed.js
```

---

## 8. Referencias de Código del Proyecto

- `backend/api/tests/test_ratelimit_concurrency.py`
- `backend/api/app/middleware/rate_limit.py` (o similar)
- `backend/api/app/core/config.py` — settings rate limit
- `nginx.conf` / `traefik.yml` — rate limit en edge