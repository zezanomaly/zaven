# Checklist de Diagnóstico: Botón "Iniciar sesión con Google" (Debug Gate)

**Feature**: `003-admin-google-oauth`  
**Objetivo**: Diagnóstico de causa raíz por la cual al hacer click en el botón no ocurre ninguna acción ni redirección.  
**Fecha**: 2026-10-27  
**Estado**: Evaluado / Hallazgos Documentados

---

## Ítems de Validación y Diagnóstico

- [x] CHK-DBG-001: **¿Existe el botón con texto "INICIAR SESIÓN CON GOOGLE"? ¿Tiene ID/clase/evento?**
  - *Estado*: Sí existe en `frontend/src/pages/admin/login.astro` (línea 43). Está implementado como un enlace `<a>` con `id="btn-google-oauth"`, clases `btn btn-google w-full`, atributo `role="button"` y `href="#"`. Sin embargo, no posee ningún atributo de evento nativo (`onclick`).

- [x] CHK-DBG-002: **¿Hay addEventListener, delegación o binding al botón?**
  - *Estado*: **NO HAY `addEventListener`**. En `frontend/src/scripts/login.ts` (líneas 38-42) únicamente se intenta mutar la propiedad `btnGoogle.href = ...`. No se registra ningún listener `click`, no hay prevención de comportamiento por defecto (`e.preventDefault()`) ni navegación explícita. Si el usuario pulsa el botón, el navegador ejecuta el comportamiento por defecto de `<a href="#">` (salto al ancla hash en la misma página) si la mutación falló o no se completó.

- [x] CHK-DBG-003: **¿Existe la ruta GET /auth/google/start en FastAPI? ¿Está registrada en router y montada en main.py?**
  - *Estado*: **SÍ EXISTE Y ESTÁ MONTADA**. En `backend/api/app/routers/admin/auth.py` (línea 49) está definido `@router.get("/google/start")` bajo el prefijo `/auth`. En `backend/api/app/main.py` (línea 87) está registrado mediante `app.include_router(auth_router)`. Retorna HTTP 307 Temporary Redirect hacia Google OAuth 2.0 con parámetros PKCE S256 válidos.

- [x] CHK-DBG-004: **¿El frontend llama a /auth/google/start con window.location.href o fetch?**
  - *Estado*: **CON NINGUNO**. `login.ts` no invoca `window.location.href` ni `fetch`. Depende exclusivamente de la asignación síncrona en `btnGoogle.href`. Además, si el host no es exactamente la cadena `'localhost'` (por ejemplo, si se abre en `http://127.0.0.1:4321`), `apiBase` se evalúa como `""`, provocando que el enlace apunte a `/auth/google/start` en el servidor estático de Astro (puerto 4321), donde la ruta no existe (404 / no-op).

- [x] CHK-DBG-005: **¿Coincide con el diseño (Cookie HttpOnly) o hay código residual del enfoque anterior?**
  - *Estado*: Coincide con el diseño de Cookie HttpOnly. No hay código residual de fragmento hash (`#session_token`) ni paso de tokens en URL.

- [x] CHK-DBG-006: **¿Existen errores silenciosos (try/catch sin logging visible)?**
  - *Estado*: No hay bloques `try/catch` vacíos en `login.ts`. Sin embargo, cualquier fallo previo en `initLogin()` detiene la ejecución silenciosamente antes de mutar `btnGoogle.href`.

- [x] CHK-DBG-007: **¿Variables OAuth presentes en backend/frontend?**
  - *Estado*: Presentes en `.env` del backend (`ZAVEN_GOOGLE_CLIENT_ID`, `ZAVEN_GOOGLE_CLIENT_SECRET`, `ZAVEN_GOOGLE_REDIRECT_URI`, `ZAVEN_SESSION_SECRET`, `ZAVEN_ADMIN_ALLOWED_EMAILS`). El frontend no requiere secretos.

- [x] CHK-DBG-008: **¿El script de login se ejecuta tras DOMContentLoaded / en Astro?**
  - *Estado*: Astro empaqueta `src/scripts/login.ts` como un módulo ES (`<script type="module">`). En módulos diferidos, `document.readyState` puede encontrarse en estado `"interactive"` o `"complete"`. La guarda `document.readyState === 'loading'` conmuta al `else` llamando `initLogin()`. Sin embargo, si el elemento no tiene listener y su `href` es `"#"` o relativo erróneo, el click resulta inoperante.

- [x] CHK-DBG-009: **¿Hay conflicto entre Google Identity Services (GIS) y el nuevo flujo OAuth propio?**
  - *Estado*: No hay conflicto activo. Los scripts y contenedores de GIS (`g_id_onload`, `g_id_signin`) fueron purgados de `login.astro`.
