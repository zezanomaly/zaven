# Flujo 1: Autenticación y Autorización (OAuth + Admin)
**Archivo**: `docs/adversarial/01-auth-adversarial.md`  
**Owner**: Security/Backend Lead  
**Prioridad**: P0 — Bloqueador para producción

---

## 1. Objetivo
Validar que **ningún actor malicioso** pueda:
- Suplantar identidad (authentication bypass)
- Escalar privilegios (authorization bypass)
- Reutilizar/manipular tokens (token replay, tampering)
- Extraer información vía side-channels (timing, error messages)

---

## 2. Superficie de Ataque (Attack Surface)

| Componente | Vectores |
|------------|----------|
| **Login / Token endpoint** | Credential stuffing, brute force, enum. de usuarios vía mensajes de error, timing attacks |
| **JWT Access/Refresh** | Algoritmo `none`, confusión HS256/RS256, clave débil, `kid` injection, `jku`/`x5u` SSRF |
| **Scope / Roles** | Scope escalation (`admin` en token user), `role` claim tampering, wildcard scopes |
| **Refresh rotation** | Reuse detection bypass, token binding ausente, replay en múltiples dispositivos |
| **Admin middleware** | Bypass vía header `X-Original-URL`, path traversal en rutas protegidas, CORS misconfig |

---

## 3. Escenarios Adversariales Obligatorios (Minimum Viable Adversarial Suite)

### 3.1 JWT Algorithm Confusion
```python
# tests/adversarial/auth/test_jwt_algo_confusion.py
import jwt
from hypothesis import given, strategies as st

@given(st.sampled_from(["none", "HS256", "RS256", "ES256"]))
def test_rejects_algorithm_none_and_mismatch(algo):
    payload = {"sub": "attacker", "role": "admin", "exp": 9999999999}
    # Clave pública del servidor (RS256) usada para firmar HS256
    malicious_token = jwt.encode(payload, PUBLIC_KEY, algorithm=algo)
    resp = client.get("/admin/catalogs", headers={"Authorization": f"Bearer {malicious_token}"})
    assert resp.status_code in (401, 403)  # Nunca 200
```

### 3.2 Key Confusion / `kid` Injection
```python
@given(st.text(min_size=1, max_size=64).filter(lambda x: x != VALID_KID))
def test_kid_injection_rejected(injected_kid):
    header = {"alg": "RS256", "kid": injected_kid, "jku": "http://attacker.com/keys.json"}
    token = jwt.encode({"sub": "u", "role": "admin"}, ATTACKER_PRIVATE_KEY, algorithm="RS256", headers=header)
    resp = client.get("/admin/catalogs", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code in (401, 403)
```

### 3.3 Scope/Role Escalation
```python
@given(st.lists(st.text(alphabet=st.characters(min_codepoint=97, max_codepoint=122), min_size=1, max_size=20), min_size=1, max_size=10))
def test_scope_escalation_blocked(scopes):
    # Token legítimo de usuario normal, pero manipulamos claims
    token = create_user_token(scopes=scopes + ["admin:write", "superuser"])
    resp = client.post("/admin/products", json={...}, headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 403  # El middleware debe validar contra DB/rol real, no confiar en token
```

### 3.4 Refresh Token Replay & Rotation
```python
def test_refresh_token_single_use(refresh_token):
    # Primer uso: OK
    r1 = client.post("/auth/refresh", json={"refresh_token": refresh_token})
    assert r1.status_code == 200
    new_rt = r1.json()["refresh_token"]
    # Segundo uso del MISMO token: debe revocar toda la cadena
    r2 = client.post("/auth/refresh", json={"refresh_token": refresh_token})
    assert r2.status_code == 401
    # El nuevo token también debe invalidarse (cascada)
    r3 = client.post("/auth/refresh", json={"refresh_token": new_rt})
    assert r3.status_code == 401
```

### 3.5 Timing Attack en Login
```python
@given(st.text(min_size=8, max_size=100))
def test_login_timing_constant(username):
    # Medir varianza de tiempo entre usuario existente vs inexistente
    # Debe ser < 5ms de diferencia (usar time.perf_counter_ns en 100 iteraciones)
    pass
```

---

## 4. Property-Based Testing (Hypothesis / fast-check)

```python
# Estrategia: generar tokens JWT aleatorios con claims maliciosos
malicious_jwt_strategy = st.builds(
    jwt_encode_malicious,
    payload=st.fixed_dictionaries({
        "sub": st.text(max_size=500),
        "role": st.sampled_from(["admin", "superadmin", "root", "system", "__proto__", "constructor"]),
        "exp": st.integers(min_value=-86400, max_value=9999999999),
        "iat": st.integers(min_value=-86400, max_value=9999999999),
        "scope": st.text(max_size=1000),
    }),
    algorithm=st.sampled_from(["none", "HS256", "RS256", "ES256", "PS256"]),
    key=st.binary(min_size=0, max_size=512),
)
```

---

## 5. Herramientas y Recursos

| Herramienta | Uso |
|-------------|-----|
| **jwt_tool** | `python -m jwt_tool -T -k public.pem <token>` — escaneo automático |
| **Hypothesis** | Property-based generation de tokens malformados |
| **OWASP JWT Cheat Sheet** | Referencia de vectores conocidos |
| **Custom JWKS Server** | Mock `jku`/`x5u` para probar SSRF |

---

## 6. Criterios de Aceptación (Definition of Done)

- [ ] Todos los escenarios 3.1–3.5 pasan en CI (job `adversarial-auth`)
- [ ] Property-based test ejecuta **≥ 10,000 iteraciones** sin falsos positivos
- [ ] `jwt_tool` reporta 0 vulnerabilidades en tokens de producción
- [ ] Timing attack variance < 5ms (p99) en 1000 requests
- [ ] Documentado en `SECURITY.md` mitigaciones aplicadas

---

## 7. Integración CI

```yaml
# .github/workflows/adversarial-auth.yml
jobs:
  adversarial-auth:
    runs-on: ubuntu-latest
    timeout-minutes: 30
    steps:
      - uses: actions/checkout@v4
      - name: Run adversarial auth suite
        run: pytest tests/adversarial/auth/ -v --hypothesis-verbosity=verbose -n auto
      - name: JWT Tool scan
        run: |
          pip install jwt_tool
          python -m jwt_tool -T -k $PUBLIC_KEY_PROD $(cat sample_tokens/*.jwt)
```

---

## 8. Referencias de Código del Proyecto

- `backend/api/tests/oauth.test.py` — tests actuales (happy path)
- `backend/api/app/auth/` — implementación JWT, middleware, refresh
- `frontend/src/scripts/auth.ts` — cliente token handling