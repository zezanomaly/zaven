# Informe de Diagnóstico: Ingeniería Inversa del Botón Google OAuth

**Feature**: `003-admin-google-oauth`  
**Fecha**: 2026-10-27  
**Sistema**: ZAVEN Admin Backoffice (Astro Estático + FastAPI)  
**Estado**: Diagnóstico Completado / Corrección Lista para Aprobación

---

## 1. Evidencia Técnica y Hallazgos

### A. Elemento en Interfaz (`frontend/src/pages/admin/login.astro`)
En las líneas 43-56:
```html
<a
  id="btn-google-oauth"
  href="#"
  class="btn btn-google w-full"
  role="button"
>
  <svg class="google-icon" ...> ... </svg>
  <span>Iniciar sesión con Google</span>
</a>
```
- **Hallazgo**: El elemento es una etiqueta `<a>` inicializada con `href="#"`. No posee un listener en línea ni semántica nativa de `<button type="button">`.

### B. Lógica en Cliente (`frontend/src/scripts/login.ts`)
En las líneas 38-42:
```typescript
const btnGoogle = document.getElementById('btn-google-oauth') as HTMLAnchorElement | null;
if (btnGoogle) {
  const apiBase = window.location.hostname === 'localhost' ? 'http://localhost:8000' : '';
  btnGoogle.href = `${apiBase}/auth/google/start?next=${encodeURIComponent(targetUrl)}`;
}
```
- **Hallazgo 1 (Falta de Event Listener)**: A diferencia del botón demo (`#btn-demo-mode`, línea 46) y del formulario de token manual (`#form-manual-token`, línea 54) que cuentan con `addEventListener`, `#btn-google-oauth` **carece totalmente de un manejador de eventos `click`**.
- **Hallazgo 2 (Fallo de Resolución de Host en Desarrollo)**: La condición `window.location.hostname === 'localhost'` es frágil. En `astro.config.mjs`, Astro está configurado con `server: { host: true }`, lo que provoca que los navegadores abran la aplicación frecuentemente bajo `http://127.0.0.1:4321`. Al ingresar por `127.0.0.1`, `apiBase` se evalúa como `""` (cadena vacía).
- **Hallazgo 3 (Comportamiento `href="#"`)**: Si `btnGoogle.href` queda en `"#"` o se evalúa a una ruta relativa en el puerto de Astro (`/auth/google/start`), al hacer clic el navegador ejecuta el salto de ancla local a `#` (no sucede absolutamente nada) o navega a una ruta 404 inexistente en el servidor estático de Astro (puerto 4321) en vez de dirigirse a FastAPI (puerto 8000).

### C. Estado del Backend (`backend/api/app/routers/admin/auth.py` y `main.py`)
- **Hallazgo**: La ruta `GET /auth/google/start` existe, está registrada bajo el prefijo `/auth` en `main.py` (líneas 17 y 87), y responde correctamente con `HTTP 307 Temporary Redirect` hacia `https://accounts.google.com/o/oauth2/v2/auth` con parámetros PKCE `S256` y `state` HMAC. El backend es 100% funcional.

---

## 2. Divergencia con el Plan Aprobado (`plan-oauth-migration.md`)

- **Plan §1, Paso 1**:  
  > *"Al pulsar 'Iniciar sesión con Google', el navegador navega a `${BACKEND_URL}/auth/google/start?next=${encodeURIComponent(targetUrl)}`."*
- **Implementación Real**:  
  El botón se implementó como un ancla estática `href="#"` delegando la navegación a una mutación asíncrona del atributo `href` sin ningún listener de evento `click` ni invocación explícita de `window.location.href`. Cuando el usuario pulsa el botón, el enlace ejecuta el ancla `#` y permanece inerte.

---

## 3. Causa Raíz

La ausencia de un manejador de evento `click` con `e.preventDefault()` y navegación imperativa `window.location.href` en `frontend/src/scripts/login.ts`, combinada con el valor por defecto `href="#"` en `frontend/src/pages/admin/login.astro` y la detección restrictiva de host (`localhost` estricto excluyendo `127.0.0.1`), provoca que el navegador no envíe la petición hacia el backend FastAPI (`http://localhost:8000/auth/google/start`), quedándose en la misma página sin realizar ninguna acción.

---

## 4. Corrección Quirúrgica Propuesta

### Archivo 1: `frontend/src/scripts/login.ts`
Sustituir la mutación pasiva de `btnGoogle.href` por un listener explícito `click`:
```typescript
  // Inicio de flujo Google OAuth 2.0 (PKCE en backend FastAPI)
  const btnGoogle = document.getElementById('btn-google-oauth');
  if (btnGoogle) {
    btnGoogle.addEventListener('click', (e) => {
      e.preventDefault();
      const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      const apiBase = isLocal ? 'http://localhost:8000' : '';
      window.location.href = `${apiBase}/auth/google/start?next=${encodeURIComponent(targetUrl)}`;
    });
  }
```

### Archivo 2: `frontend/src/pages/admin/login.astro`
Convertir el elemento a un `<button type="button">` accesible o asegurar un `href` funcional de respaldo, manteniendo intactos todos los tokens CSS, clases (`btn btn-google w-full`) e iconografía SVG.

---

## 5. Procedimiento de Verificación Manual

1. Iniciar backend FastAPI (`uvicorn app.main:app_factory --port 8000 --reload` en `backend/api`).
2. Iniciar frontend Astro (`npm run dev` en `frontend`).
3. Abrir navegador en `http://localhost:4321/admin/login` o `http://127.0.0.1:4321/admin/login`.
4. Abrir DevTools (`F12`) > pestaña **Network** (marcar *Preserve log*).
5. Pulsar el botón **"INICIAR SESIÓN CON GOOGLE"**.
6. **Resultado Esperado**:
   - Petición saliente inmediata a `http://localhost:8000/auth/google/start?next=%2Fadmin%2Fdashboard`.
   - Respuesta HTTP 307 de FastAPI.
   - Redirección del navegador hacia `https://accounts.google.com/o/oauth2/v2/auth?...` solicitando inicio de sesión en Google.

---

## 6. Plan de Rollback

En caso de requerir reversión, restaurar `frontend/src/scripts/login.ts` y `frontend/src/pages/admin/login.astro` al commit previo mediante `git checkout` de los dos archivos específicos.
