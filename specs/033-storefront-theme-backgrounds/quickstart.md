# Quickstart: Validación End-to-End de Fondos por Tema en Módulos del Storefront

**Feature Branch**: `033-storefront-theme-backgrounds`  
**Date**: 2026-11-16  
**Status**: Ready for Validation  
**Spec Reference**: [spec.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/033-storefront-theme-backgrounds/spec.md)  
**Data Model**: [data-model.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/033-storefront-theme-backgrounds/data-model.md)  
**Contracts**: [Admin OpenAPI](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/033-storefront-theme-backgrounds/contracts/admin-storefront-theme-backgrounds-api.yaml) | [Public OpenAPI](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/033-storefront-theme-backgrounds/contracts/public-storefront-theme-backgrounds-api.yaml)

---

## 1. Prerrequisitos y Configuración de Entorno

Antes de ejecutar los escenarios de prueba, asegúrate de contar con el entorno local levantado y las dependencias sincronizadas:

1. **Base de Datos PostgreSQL (v16)**:
   - Instancia en ejecución con roles `zaven_admin` y `zaven_web` configurados.
   - Migraciones al día aplicadas sobre el esquema `zaven`.
2. **Backend API (FastAPI)**:
   - Servicio en ejecución en `http://localhost:8000`.
   - Variables de entorno cargadas (`ZAVEN_DATABASE_URL`, `ZAVEN_CLOUDINARY_URL`, etc.).
3. **Frontend (Astro 5)**:
   - Servidor de desarrollo en `http://localhost:4321`.
4. **Herramientas de CLI**:
   - `curl` (o Postman / HTTPie) y `jq` instalados para pruebas de API.
   - `pytest` disponible en el entorno virtual de Python (`.venv`).
   - `npm` disponible en `frontend/`.

---

## 2. Escenarios de Validación Ejecutables

### Escenario 1: Subida de Activos Multimedia y Configuración Administrativa
Valida la carga de dos imágenes independientes (Light y Dark) y su asignación a la sección `benefits`.

```bash
# 1. Cargar imagen para modo claro (Light Mode)
curl -X POST "http://localhost:8000/admin/v1/media/upload" \
  -H "Cookie: zaven_admin_session=<TU_COOKIE_SESION>" \
  -F "file=@tests/fixtures/benefits_light.webp;type=image/webp" \
  -F "alt_text=Composición abstracta marfil para Beneficios" \
  -F "is_decorative=true"

# Respuesta esperada: HTTP 201 Created con {"media_asset_id": 101, "url": "https://res.cloudinary.com/zaven/image/upload/.../benefits_light.webp"}

# 2. Cargar imagen para modo oscuro (Dark Mode)
curl -X POST "http://localhost:8000/admin/v1/media/upload" \
  -H "Cookie: zaven_admin_session=<TU_COOKIE_SESION>" \
  -F "file=@tests/fixtures/benefits_dark.webp;type=image/webp" \
  -F "alt_text=Composición abstracta asfalto para Beneficios" \
  -F "is_decorative=true"

# Respuesta esperada: HTTP 201 Created con {"media_asset_id": 102, "url": "https://res.cloudinary.com/zaven/image/upload/.../benefits_dark.webp"}

# 3. Guardar borrador en la sección 'benefits'
curl -X PUT "http://localhost:8000/admin/v1/storefront/sections/benefits" \
  -H "Cookie: zaven_admin_session=<TU_COOKIE_SESION>" \
  -H "Content-Type: application/json" \
  -d '{
    "revision_id": 1,
    "badge": "Por qué ZAVEN",
    "title": "Ingeniería textil para alto rendimiento",
    "background_image_light": {
      "media_asset_id": 101,
      "url": "https://res.cloudinary.com/zaven/image/upload/.../benefits_light.webp",
      "alt_text": "Composición abstracta marfil para Beneficios",
      "is_decorative": true
    },
    "background_image_dark": {
      "media_asset_id": 102,
      "url": "https://res.cloudinary.com/zaven/image/upload/.../benefits_dark.webp",
      "alt_text": "Composición abstracta asfalto para Beneficios",
      "is_decorative": true
    },
    "items": [
      {
        "id": "b-1",
        "title": "Termorregulación Activa",
        "description": "Fibras inteligentes adaptables al clima.",
        "icon": "shield-check"
      }
    ]
  }'

# Respuesta esperada: HTTP 200 OK con "revision_id": 2 y "status": "draft"
```

---

### Escenario 2: Publicación Transaccional a Producción
Publica el borrador para que los cambios se reflejen en la consulta pública unificada.

```bash
curl -X POST "http://localhost:8000/admin/v1/storefront/publish" \
  -H "Cookie: zaven_admin_session=<TU_COOKIE_SESION>" \
  -H "Content-Type: application/json" \
  -d '{"revision_id": 2}'

# Respuesta esperada: HTTP 200 OK con "status": "published", "published_at": "<ISO_TIMESTAMP>"
```

---

### Escenario 3: Consumo Público en Storefront (`GET /v1/storefront`)
Valida que la API pública entrega concurrentemente ambas referencias de fondo en una sola petición sin recargas adicionales.

```bash
curl -X GET "http://localhost:8000/v1/storefront" | jq '.sections.benefits'

# Salida esperada:
# {
#   "badge": "Por qué ZAVEN",
#   "title": "Ingeniería textil para alto rendimiento",
#   "background_image_light": {
#     "url": "https://res.cloudinary.com/zaven/image/upload/.../benefits_light.webp",
#     "alt_text": "Composición abstracta marfil para Beneficios",
#     "is_decorative": true
#   },
#   "background_image_dark": {
#     "url": "https://res.cloudinary.com/zaven/image/upload/.../benefits_dark.webp",
#     "alt_text": "Composición abstracta asfalto para Beneficios",
#     "is_decorative": true
#   },
#   "items": [...]
# }
```

---

### Escenario 4: Verificación Visual, Conmutación de Tema y Accesibilidad
1. Abrir `http://localhost:4321` en el navegador.
2. Hacer scroll hasta la sección **Beneficios**.
3. Inspeccionar el DOM con DevTools:
   - Comprobar la presencia del contenedor `.theme-bg-layer--light` y `.theme-bg-layer--dark` con `position: absolute; inset: 0; pointer-events: none;`.
   - Comprobar la capa `.theme-bg-scrim` superpuesta.
4. Conmutar el selector de tema en la barra de navegación:
   - Alternar a **Dark Mode**: el elemento `<html>` adquiere `data-theme="dark"`. La capa `--dark` pasa a `opacity: 1` y la capa `--light` a `opacity: 0` mediante una transición suave de 300 ms.
   - Alternar a **Light Mode**: el elemento `<html>` adquiere `data-theme="light"`. La capa `--light` pasa a `opacity: 1` y la capa `--dark` a `opacity: 0`.
5. Comprobar en DevTools Network tab que **no se disparan peticiones de red** al alternar entre temas.
6. Habilitar la emulación `prefers-reduced-motion: reduce` en DevTools:
   - Conmutar tema y certificar que la transición ocurre en **0 ms (instantánea)** sin fundido.
7. Verificar que el contraste de texto contra la imagen cumple con WCAG 2.1 AA (mínimo 4.5:1).

---

### Escenario 5: Casos Negativos y Blindaje de Seguridad (ADR-0007 y Anti-SSRF)
Valida el rechazo estricto ante vectores maliciosos o cargas no autorizadas.

```bash
# A. Rechazo de archivo superior a 10 MB (ADR-0007)
curl -X POST "http://localhost:8000/admin/v1/media/upload" \
  -H "Cookie: zaven_admin_session=<TU_COOKIE_SESION>" \
  -F "file=@tests/fixtures/oversized_11mb.jpg;type=image/jpeg"

# Respuesta esperada: HTTP 413 Payload Too Large

# B. Rechazo de tipo MIME no permitido o políglota malicioso
curl -X POST "http://localhost:8000/admin/v1/media/upload" \
  -H "Cookie: zaven_admin_session=<TU_COOKIE_SESION>" \
  -F "file=@tests/fixtures/exploit.exe;type=application/x-msdownload"

# Respuesta esperada: HTTP 415 Unsupported Media Type o 422 Unprocessable Entity

# C. Rechazo de URL externa privada / loopback (Mitigación SSRF)
curl -X PUT "http://localhost:8000/admin/v1/storefront/sections/faq" \
  -H "Cookie: zaven_admin_session=<TU_COOKIE_SESION>" \
  -H "Content-Type: application/json" \
  -d '{
    "revision_id": 2,
    "title": "Preguntas Frecuentes",
    "background_image_light": {
      "url": "http://169.254.169.254/latest/meta-data/"
    },
    "items": []
  }'

# Respuesta esperada: HTTP 422 Unprocessable Entity con detalle "Dirección IP privada o de metadatos no permitida"
```

---

### Escenario 6: Validación de No Regresión en Módulo HERO
Valida que el módulo HERO preexistente conserva su comportamiento idéntico y su persistencia.

```bash
# 1. Consultar sección 'hero'
curl -X GET "http://localhost:8000/v1/storefront" | jq '.sections.hero'

# Verificar que 'background_image_light' y 'background_image_dark' continúan entregándose normalmente
# y que si están vacíos, HERO aplica sus activos WebP estáticos por defecto según su especificación histórica.
```

---

## 3. Ejecución de Suites Automatizadas

### Backend (Pytest)
```bash
# Pruebas unitarias de esquemas y validación
pytest backend/api/tests/test_storefront_schemas.py -v

# Pruebas de integración de secciones y auditoría
pytest backend/api/tests/test_storefront_service.py -v

# Pruebas de subida multimedia y seguridad ADR-0007
pytest backend/api/tests/test_media_upload.py -v
```

### Frontend (Vitest & Type Check)
```bash
# Pruebas unitarias de renderizado y selectores de fondo
npm test --prefix frontend

# Verificación de tipos estáticos
npm run build --prefix frontend
```
