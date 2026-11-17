# ZAVEN · Frontend Unificado (Storefront y Backoffice)

Frontend moderno construido con **Astro 5 (`output: 'static'`)**, **TypeScript estricto** y pruebas automatizadas con **Vitest**, gobernado por la [Constitución del proyecto (v1.2.0)](file:///D:/PROYECTOS%20PYTHON/ZAVEN/.specify/memory/constitution.md).

Este paquete unifica dos superficies esenciales bajo una misma arquitectura y sistema de diseño:
1. **Storefront Público Híbrido**: Pre-renderizado estático (SSG) de máximo rendimiento con islas reactivas bajo demanda, sincronización fluida de variantes en URL, canal de conversión comercial de compra asistida en WhatsApp y captación de leads conforme a la Ley 1581 (Habeas Data).
2. **Backoffice Administrativo**: Panel de gestión integral para colecciones, catálogo multidimensional, auditoría asistida de publicación diferida, libro mayor de inventario y Modo Demostración autónomo.

---

## 1. Puesta en Marcha Rápida

### Requisitos Previos
- Node.js >= 20.x
- npm >= 10.x

### Comandos de Ejecución

Desde la raíz del repositorio o dentro de la carpeta `frontend/`:

```bash
# Instalación de dependencias
npm install

# Servidor local de desarrollo
npm run dev
# - Storefront público: http://localhost:4321
# - Panel administrativo: http://localhost:4321/admin/login

# Verificación estática estricta (0 errores TypeScript y Astro)
npm run check

# Suite completa de pruebas unitarias automatizadas con Vitest
npm test

# Compilación estática de producción (genera frontend/dist/)
npm run build

# Vista previa local de los estáticos compilados
npm run preview
```

---

## 2. Arquitectura y Principios de Diseño

### 2.1 Storefront Público Híbrido (Astro 5 SSG + Islas)
- **Generación Estática con Hidratación Selectiva**: Las páginas de catálogo y fichas de producto se compilan estáticamente (`output: 'static'`), hidratando componentes reactivos únicamente cuando entran en el viewport (`client:visible`) o al interactuar (`client:load`).
- **Sincronización de Variantes en URL**: El selector de prendas actualiza de forma síncrona el color y la talla en los parámetros de búsqueda (`?color=negro&talla=m`) mediante `history.replaceState`, permitiendo compartir enlaces exactos sin recargas de página.
- **Compra Asistida vía WhatsApp**: Enlace dinámico contextual (`wa.me/<numero>?text=...`) que codifica el nombre de la prenda, la variante de color y la talla seleccionada para una atención personalizada y cierre comercial directo.
- **Galería Inmersiva (`DropGallery`)**: Experiencia visual para lanzamientos construida con WebGL / Three.js, incorporando fallback accesible y respetando las preferencias de accesibilidad del usuario (`prefers-reduced-motion`).
- **Captación de Leads (Ley 1581)**: Formularios de suscripción con señuelo honeypot accesible (`aria-hidden="true"`, `tabindex="-1"`), aviso explícito de política de privacidad y respuesta uniforme `202 Accepted`.

### 2.2 Backoffice Administrativo y Modo Demostración
- **Cero Frameworks Reactivos de UI**: Sin dependencias pesadas de React, Vue o Svelte. La interactividad administrativa está modularizada en controladores Vanilla TypeScript tipados en `src/scripts/` que operan de forma predecible sobre el DOM.
- **4 Estados Obligatorios de Interfaz**: Toda vista administrativa contempla explícitamente: (1) Cargando / Skeleton, (2) Éxito con datos, (3) Estado vacío pedagógico y (4) Error tipado con opciones de recuperación.
- **Accesibilidad y Ergonomía (WCAG 2.1 AA)**: Área táctil mínima de 44px (`--min-touch-target`), anillos de foco interactivo (`:focus-visible`) y soporte integral para navegación por teclado.
- **Modo Demostración Autónomo en Cliente**: Simula el 100% de los endpoints de backend en `sessionStorage` (`zaven:demo:*`), permitiendo probar flujos de creación, validación de publicación diferida al `COMMIT` (HTTP 422) y bloqueos de stock insuficiente (HTTP 409) sin requerir servicios externos activos.

### 2.3 Sistema Unificado de Temas y Mitigación Anti-FOUC
- **Conmutación Dinámica Dark/Light**: Gobernada exclusivamente por el atributo `data-theme` en el elemento `<html>`, con persistencia en `localStorage` y sincronización multi-pestaña mediante el evento `window.addEventListener('storage', ...)`.
- **Script Bloqueante Anti-FOUC**: Inyectado de forma inline y síncrona en el `<head>` de los layouts para evaluar el tema guardado o la preferencia del sistema (`prefers-color-scheme`) antes del primer render, eliminando cualquier destello visual indeseado.
- **Cero Duplicación de Componentes**: Queda terminantemente prohibido bifurcar componentes visuales para soportar tema claro y oscuro; la variación cromática se resuelve enteramente a través de tokens semánticos CSS.

### 2.4 Arquitectura CSS Modular por Capas (`@layer`)
- **Orquestación Limpia**: [`global.css`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/styles/global.css) (máximo 80 líneas) y [`tokens.css`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/styles/tokens.css) (máximo 25 líneas) actúan exclusivamente como orquestadores de `@layer` e `@import`.
- **Estructura de Tokens**:
  - `_primitives.css`: Valores cromáticos base (Asfalto `#171717`, Marfil Cálido `#F1ECE4`, Naranja Señal `#EF4B23`, Concreto `#777770`) y escala tipográfica Montserrat.
  - `_semantic-dark.css` y `_semantic-light.css`: Tokens semánticos de superficie, texto, bordes y estados según `data-theme`.
  - `_aliases.css`: Mapeo de tokens a variables de utilidad en componentes.
- **Gestión Dinámica de Colores por Colección**: Soporte de paletas administradas en el catálogo con códigos hexadecimales normalizados y nombres semánticos, integrados a los selectores sin estilos arbitrarios *hardcodeados*.

---

## 3. Guía de Prueba del Modo Demostración Autónomo

El panel administrativo incluye un dataset semilla completo para pruebas sin backend:

1. Ingrese a `http://localhost:4321/admin/login` y haga clic en **"Activar Modo Demostración"**.
2. **Dashboard (`/admin/dashboard`)**: Visualice métricas calculadas en vivo, la cuenta regresiva al drop activo, alertas de existencias y estado de prendas en borrador.
3. **Colecciones (`/admin/collections`)**:
   - Cree una colección con estado `upcoming`: se desplegará la advertencia de no exposición pública de productos.
   - Modifique a `published`: el sistema exigirá obligatoriamente una fecha y hora válida de lanzamiento.
4. **Ficha Técnica Multidimensional (`/admin/products/DRP01-TEE01`)**:
   - Alterne entre pestañas (`#datos`, `#variantes`, `#imagenes`, `#guia-tallas`) y verifique la actualización del hash en la URL.
   - En `#variantes`, compruebe la derivación inmutable del SKU con el patrón `ZVN-{PIEZA}-{COLOR}-{TALLA}`.
   - En `#imagenes`, verifique la regla de portada única por color y la exigencia de texto alternativo (`alt_text`).
5. **Auditoría de Publicación Asistida (`/admin/products/publish?code=DRP02-HD01`)**:
   - Intente publicar la prenda borrador incompleta `DRP02-HD01`.
   - La API demo detona un **HTTP 422 `publication_requirements_not_met`**, listando los requisitos faltantes con enlaces directos a su resolución.
6. **Libro Mayor de Inventario (`/admin/inventory`)**:
   - Intente registrar una salida superior a las existencias disponibles: la operación es rechazada con **HTTP 409 `insufficient_stock`**.
   - Registre una entrada positiva con motivo `restock`: el saldo se actualiza de inmediato y se genera un asiento inmutable en el historial.
7. **Interesados y Habeas Data (`/admin/leads`)**:
   - Descargue la lista en formato CSV: los campos que inician con `=`, `+`, `-`, `@` se exportan neutralizados con apóstrofe para prevenir ataques de inyección de fórmulas (CWE-1236).
   - Anonimice un titular: su identidad se suprime permanentemente conservando la prueba legal de consentimiento.
8. **Restablecimiento**:
   - En cualquier momento, pulse **"Restablecer Datos Demo"** en la barra superior para volver al estado inicial.

---

## 4. Estado de Integración con el Backend FastAPI

Las interfaces del frontend consumen el contrato OpenAPI 3.1 publicado en [`backend/api/openapi.json`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api/openapi.json):

1. **Autenticación OIDC + PKCE**:
   - El acceso al panel se inicia en `/auth/google/start`, intercambiando credenciales en `/auth/google/callback` y manteniendo la sesión segura mediante cookie `zaven_admin_session` con banderas `HttpOnly; Secure; SameSite=Lax`.
   - El cliente frontend incluye `credentials: 'include'` en todas las peticiones a la API y sincroniza el estado del operador con `/auth/me`.
2. **Carga Multimedia Cloudinary**:
   - El formulario de medios utiliza `POST /admin/v1/media/upload` (`multipart/form-data`, máx. 10 MB) para subir activos directamente hacia la carpeta `zaven/` en Cloudinary con optimización automática (`f_auto,q_auto`) y deduplicación por SHA-256.
3. **Control de Concurrencia de Inventario**:
   - Las operaciones de existencias interactúan con el backend FastAPI y PostgreSQL bajo transacciones append-only con bloqueo pesimista de fila (`FOR UPDATE`).
4. **Protección Anti-Spam en Storefront**:
   - El formulario de registro de interesados en el storefront envía el campo honeypot transparente y consume `POST /v1/leads`, recibiendo respuestas uniformes `202 Accepted` procesadas en menos de 200 ms.
