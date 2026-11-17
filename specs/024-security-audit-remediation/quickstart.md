# Quickstart & Verification Guide: Remediación Integral de Auditoría de Seguridad (Security Hardening)

**Feature**: [spec.md](./spec.md) | **Branch**: `024-security-audit-remediation` | **Date**: 2026-11-09

Esta guía documenta los escenarios reproducibles y comandos de verificación para certificar empíricamente el cumplimiento de las 4 remediaciones de seguridad principales antes y después del despliegue.

---

## 1. Prerrequisitos del Entorno

1. **Servicios en ejecución**:
   - PostgreSQL 16 levantado y accesible con la migración `0012_revoked_tokens.up.sql` aplicada.
   - API de FastAPI ejecutándose en modo local o contenedor (`http://localhost:8000`).
2. **Variables de entorno requeridas**:
   ```bash
   export ZAVEN_ENV="dev"
   export ZAVEN_TRUSTED_PROXIES="10.0.0.0/8,172.16.0.0/12,192.168.0.0/16"
   export ZAVEN_SESSION_SECRET="test-secret-key-at-least-32-bytes-long"
   ```
3. **Herramientas de prueba**:
   - `curl` o HTTPie.
   - `pytest` (en `backend/api/`).
   - `k6` v0.50+ para pruebas de carga y anti-spoofing.

---

## 2. Escenarios de Validación Rápida

### Escenario 1: Confinamiento de Rutas (Path Traversal - ZAV-SEC-01)

**Objetivo**: Confirmar que solicitudes con letras de unidad Windows, rutas absolutas o secuencias de escape son bloqueadas con HTTP 400 sin filtrar datos del sistema.

```bash
# 1.1 Intento de lectura con letra de unidad Windows (reproducción del hallazgo crítico)
curl -i -s "http://localhost:8000/media/C:/Windows/win.ini"

# Resultado esperado:
# HTTP/1.1 400 Bad Request
# Content-Type: application/json
# {"error": "invalid_path", "message": "Ruta de archivo no permitida."}

# 1.2 Intento de escape con secuencias URL-encoded dobles
curl -i -s "http://localhost:8000/media/%252e%252e%252f%252e%252e%252f.env"

# Resultado esperado:
# HTTP/1.1 400 Bad Request
# {"error": "invalid_path", "message": "Ruta de archivo no permitida."}

# 1.3 Solicitud de archivo legítimo en el catálogo
curl -i -s "http://localhost:8000/media/fallback_prototype.jpeg"

# Resultado esperado:
# HTTP/1.1 200 OK
# Content-Type: image/jpeg
```

---

### Escenario 2: Aislamiento y Neutralización de SVG (Stored XSS - ZAV-SEC-02)

**Objetivo**: Verificar que toda entrega de archivo SVG imponga descarga forzada (`attachment`) y directivas CSP estrictas.

```bash
# 2.1 Petición de un archivo vectorial SVG servido por la plataforma
curl -i -s "http://localhost:8000/media/test_vector.svg"

# Cabeceras obligatorias en la respuesta:
# HTTP/1.1 200 OK
# Content-Type: image/svg+xml; charset=utf-8
# Content-Disposition: attachment; filename="test_vector.svg"
# Content-Security-Policy: default-src 'none'; sandbox; form-action 'none'; frame-ancestors 'none'; base-uri 'none'
# X-Content-Type-Options: nosniff
# Cross-Origin-Resource-Policy: same-origin
# Cross-Origin-Embedder-Policy: require-corp
```

---

### Escenario 3: Blindaje de Rate Limiting contra IP Spoofing (ZAV-SEC-03)

**Objetivo**: Comprobar que clientes directos no puedan burlar el límite de peticiones rotando la cabecera `X-Forwarded-For`.

```bash
# 3.1 Emitir ráfaga de 15 solicitudes con cabeceras X-Forwarded-For rotativas falsificadas
for i in {1..15}; do
  curl -s -o /dev/null -w "%{http_code}\n" \
    -H "X-Forwarded-For: 203.0.113.$i" \
    -X POST "http://localhost:8000/auth/login"
done

# Resultado esperado:
# Las primeras 10 solicitudes responden con el código habitual (ej. 422 o 401).
# A partir de la solicitud 11, la respuesta DEBE ser HTTP 429 Too Many Requests:
# HTTP/1.1 429 Too Many Requests
# Retry-After: <segundos>
# X-RateLimit-Limit: 10
# X-RateLimit-Remaining: 0
# X-RateLimit-Reset: <timestamp>
# {"error": "rate_limited", "retry_after": ...}
```

---

### Escenario 4: Revocación de Sesiones del Lado Servidor (ZAV-SEC-04)

**Objetivo**: Certificar que un token JWT de sesión quede completamente inutilizado tras el cierre de sesión (`/auth/logout`).

```bash
# 4.1 Iniciar sesión o utilizar un token administrativo válido
export TOKEN="<jwt_admin_token>"

# 4.2 Probar acceso autenticado previo al logout
curl -i -s -H "Authorization: Bearer $TOKEN" "http://localhost:8000/admin/reference"
# Resultado esperado: HTTP/1.1 200 OK

# 4.3 Ejecutar cierre de sesión administrativa (Logout)
curl -i -s -X POST -H "Authorization: Bearer $TOKEN" "http://localhost:8000/auth/logout"
# Resultado esperado: HTTP/1.1 200 OK -> {"status": "logged_out"}

# 4.4 Intentar reusar el mismo token tras el logout
curl -i -s -H "Authorization: Bearer $TOKEN" "http://localhost:8000/admin/reference"
# Resultado esperado: HTTP/1.1 401 Unauthorized
# WWW-Authenticate: Bearer error="invalid_token", error_description="Session invalid"
# {"error": "unauthorized", "code": "SESSION_INVALID", "message": "Credenciales inválidas o expiradas"}
```

---

## 3. Comandos de Verificación Automatizada (Pytest & k6)

```bash
# Ejecutar suite de pruebas de seguridad automatizadas en backend
cd backend/api
pytest -q tests/test_security_hardening.py

# Ejecutar suite de no regresión y concurrencia de rate limiting
pytest -q tests/test_ratelimit_concurrency.py

# Ejecutar prueba de verificación anti-spoofing con k6 (SC-003)
k6 run tests/load/k6_spoofing_test.js
```
