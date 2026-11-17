# Matriz de Compatibilidad de Navegadores y Políticas de Aislamiento

**Proyecto**: ZAVEN Platform  
**Feature**: `024-security-audit-remediation` (Security Hardening)  
**Fecha de Publicación**: 2026-11-09  
**Referencia**: CHK030 / FR-003 / FR-004  

---

## 1. Alcance y Propósito

Este documento establece la matriz oficial de navegadores web compatibles con la plataforma ZAVEN y detalla cómo cada motor de renderizado procesa las cabeceras defensivas y políticas de aislamiento implementadas para neutralizar vectores de ataque (Stored XSS, MIME Sniffing, Clickjacking, Cross-Origin Leaks y Replay Attacks).

---

## 2. Matriz de Compatibilidad de Navegadores

| Navegador / Motor | Versión Mínima Soportada | Estado de Soporte | Nivel de Seguridad |
| :--- | :--- | :--- | :--- |
| **Google Chrome / Chromium** (Blink) | 109+ | Total (Tier 1) | Pleno (`sandbox`, CSP Level 3, CORP, COEP) |
| **Mozilla Firefox** (Gecko) | 115+ (ESR) | Total (Tier 1) | Pleno (`sandbox`, CSP Level 3, CORP, COEP) |
| **Apple Safari / WebKit** (macOS e iOS) | 16.4+ | Total (Tier 1) | Pleno (`sandbox`, CSP Level 3, CORP, COEP) |
| **Microsoft Edge** (Blink) | 109+ | Total (Tier 1) | Pleno (`sandbox`, CSP Level 3, CORP, COEP) |
| **Navegadores Móviles** (Chrome Android, Mobile Safari) | Versiones 2023+ | Total (Tier 1) | Pleno |
| **Navegadores Legados** (IE 11 o anteriores) | Cualquier versión | **No Soportado** (Bloqueado) | N/A |

---

## 3. Directivas de Seguridad y Comportamiento por Navegador

### 3.1 Aislamiento de Archivos Vectoriales SVG (`/media/*`)

Para neutralizar la ejecución de código JavaScript embebido en archivos SVG (Stored XSS), todos los endpoints de medios aplican:

1. **`Content-Disposition: attachment; filename="<name>.svg"`**:
   - Fuerza al navegador a descargar el archivo en el sistema local en lugar de renderizarlo en el contexto de navegación del origen `zaven.co`.
   - Soporte: 100% de los navegadores de la matriz.

2. **`Content-Security-Policy: default-src 'none'; sandbox; form-action 'none'; frame-ancestors 'none'; base-uri 'none'`**:
   - `sandbox`: Si un navegador intentase renderizar el archivo (incluso en pestaña aislada), bloquea la ejecución de scripts, acceso al DOM, popups y navegación.
   - `frame-ancestors 'none'`: Prohíbe que el archivo SVG sea embebido en `<iframe>` o `<frame>`, impidiendo ataques de clickjacking.

3. **`X-Content-Type-Options: nosniff`**:
   - Impide que el navegador interprete como HTML o SVG ejecutable archivos cuyo MIME no coincida estrictamente.

4. **`Cross-Origin-Resource-Policy: same-origin` y `Cross-Origin-Embedder-Policy: require-corp`**:
   - Garantiza aislamiento de origen cruzado para prevenir ataques de canal lateral (Spectre / cross-site leaks).

---

## 4. Gestión de Sesiones y Compatibilidad de Cookies

- **Directivas de Cookie de Sesión (`zaven_admin_session`)**:
  - `HttpOnly`: Impide lectura o manipulación por JavaScript en el cliente (mitiga robo de credenciales vía XSS).
  - `Secure`: Solo se transmite por HTTPS en producción.
  - `SameSite=Lax`: Protege contra Cross-Site Request Forgery (CSRF) en peticiones de origen cruzado.
- **Revocación Multi-Pestaña**:
  - Al ejecutar `/auth/logout`, el token JWT queda invalidado en el servidor (`zaven.revoked_tokens`) y en la memoria del gateway. Cualquier pestaña abierta que intente consumir la API recibirá de inmediato HTTP 401 `SESSION_INVALID` y será redirigida a `/admin/login?expired=1`.
