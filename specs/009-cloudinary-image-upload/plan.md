# Implementation Plan: Integración de Cloudinary para Carga de Imágenes

**Branch**: `009-cloudinary-image-upload` | **Date**: 2026-10-28 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/009-cloudinary-image-upload/spec.md`

---

## Summary

Implementar un flujo integral y seguro de carga directa de archivos fotográficos hacia Cloudinary para el catálogo de ZAVEN, permitiendo que una prenda disponga de galería multimedia con portada única por variante de color. El enfoque técnico se estructura en:
1. **Servicio Cloudinary Desacoplado**: Creación de `CloudinaryService` en `backend/api/app/services/cloudinary_service.py` con transformaciones automáticas de última generación (`fetch_format: auto`, `quality: auto:good`, `secure: true`) y carpeta de aislamiento `zaven/`.
2. **Endpoint REST en Backend**: Implementación de `POST /admin/v1/media/upload` que procesa `multipart/form-data`, valida tipos MIME permitidos, restringe el tamaño a exactamente 10 MB (10,485,760 bytes), calcula digest SHA-256 en memoria, aplica deduplicación transparente ante colisiones de hash y registra metadatos en `zaven.media_assets` mediante cláusulas `RETURNING id`.
3. **Mapeo de Errores Tipados**: Respuestas semánticas normalizadas con `ApiError`: 400 (`corrupt_file`), 413 (`file_too_large`), 422 (`invalid_mime`, `missing_alt_text`) y 502/503 (`cloud_storage_error`).
4. **Selector y Manejador Frontend**: Sustitución del campo de texto de URL por `<input type="file" multiple accept="...">`, procesamiento secuencial tolerante a fallos parciales con toasts por archivo y reseteo automático del formulario.
5. **Simulación Autónoma en Modo Demostración**: Extensión de `DemoStorage.uploadMedia` para resolver la carga en < 500 ms con activos locales empaquetados en `public/demo-media/` y persistencia en `sessionStorage` (`zaven_demo_media`).
6. **Adhesión Estricta a la Constitución ZAVEN**: Cero binarios en la base de datos relacional, credenciales confidenciales de servidor (`CLOUDINARY_*`), centralización en `app.db.Database` con parámetros `%s` y accesibilidad universal WCAG AA.

---

## Technical Context

**Language/Version**: Python 3.11+ (Backend) / TypeScript 5.6.3 + Node.js 18+ (Frontend)  
**Primary Dependencies**: FastAPI 0.115+, Cloudinary SDK 1.40+, Pydantic v2, Astro 5.0+, Tailwind CSS / CSS Modules  
**Storage**: PostgreSQL 16 (tablas `zaven.media_assets` y `zaven.product_media`), Cloudinary Object Storage (carpeta `zaven/`), `sessionStorage` (Modo Demo con clave `zaven_demo_media`)  
**Testing**: `pytest` + `pytest-asyncio` con mocks de Cloudinary para backend; `vitest` para cliente y contratos frontend  
**Target Platform**: Servidores Linux / Contenedores Docker; navegadores web modernos (Chrome 90+, Edge 90+, Firefox 88+, Safari 14+)  
**Project Type**: Web Application (FastAPI REST API + Astro SSG/SSR Frontend)  
**Performance Goals**: Carga individual < 3 s para 5 MB bajo 10 Mbps; < 500 ms en Modo Demo; 100% de imágenes servidas en WebP/AVIF bajo HTTPS  
**Constraints**: Límite estricto de 10,485,760 bytes; lista cerrada de 5 tipos MIME autorizados; texto alternativo obligatorio de hasta 300 caracteres (o bandera decorativa); cero binarios en PostgreSQL; ciclo de vida desacoplado  
**Scale/Scope**: Pestaña 3 (Galería & Portadas) del detalle de producto (`/admin/products/[code]`), compatible con la totalidad de prendas del catálogo  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio Constitucional | Requerimiento / Restricción | Estado | Justificación / Evidencia |
|---|---|:---:|---|
| **I. Integridad de Base de Datos** | Prohibido almacenar binarios en BD; integridad en motor. | **PASS** | `zaven.media_assets` almacena exclusivamente metadatos y `storage_key`. Los binarios residen en Cloudinary. Se cumple la restricción `ck_media_assets_alt_text_or_decorative`. |
| **II. Test-First & Evidence** | Desarrollo guiado por pruebas (TDD) y evidencia verificable. | **PASS** | Se diseñan pruebas unitarias y de integración en `backend/api/tests/` para validación de MIME, 10 MB, SHA-256 y deduplicación, además de pruebas en `frontend/tests/`. |
| **III. Clean Code & SOLID** | Capa delgada en FastAPI, Pydantic `extra="forbid"`, `ApiError` tipado. | **PASS** | `CloudinaryService` aísla la lógica de almacenamiento; el router delega la persistencia a `insert_row` y traduce excepciones a `ApiError`. |
| **IV. Seguridad y Privacidad** | Cero secretos en repositorio ni cliente; variables `ZAVEN_`. | **PASS** | Credenciales `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` leídas exclusivamente en el servidor mediante `config.Settings`. Cero exposición en frontend. |
| **V. PostgreSQL y Conectividad** | Adaptador centralizado `app.db.Database`, placeholders `%s`, `RETURNING id`. | **PASS** | Todas las consultas SQL emplean `async with db.admin(...)`, placeholders posicionales `%s` y sentencias con `RETURNING id` sin usar `cursor.lastrowid`. |
| **Restricciones Tecnológicas** | WCAG AA, formatos modernos, no migraciones down innecesarias. | **PASS** | El esquema de BD existente en `0003_catalog.up.sql` ya contiene la tabla `media_assets` completa. No se requieren migraciones DDL nuevas. |

---

## Project Structure

### Documentation (this feature)

```text
specs/009-cloudinary-image-upload/
├── plan.md              # Este plan de implementación arquitectónica
├── research.md          # Fase 0: Decisiones técnicas, SDK Cloudinary, deduplicación SHA-256 y UX
├── data-model.md        # Fase 1: Entidades relacionales, restricciones CHECK, Pydantic y TypeScript
├── quickstart.md        # Fase 1: Guía de ejecución, verificación paso a paso y comandos de prueba
├── contracts/           # Fase 1: Contratos formales de la característica
│   ├── media-upload-api.contract.md      # Contrato REST API POST /admin/v1/media/upload
│   ├── media-client-frontend.contract.md # Contrato TypeScript para ApiClient y DemoStorage
│   └── product-media-ui.contract.md      # Contrato de interfaz de usuario y estados de formulario
└── checklists/
    ├── requirements.md  # Checklist de calidad de especificación (16/16 aprobado)
    └── media-upload.md  # Checklist de auditoría exhaustiva (32/32 aprobado)
```

### Source Code (repository root)

```text
backend/
├── api/
│   ├── app/
│   │   ├── config.py                     # [ACTUALIZAR] Agregar variables CLOUDINARY_* a Settings
│   │   ├── schemas_admin.py              # [ACTUALIZAR] Agregar modelo MediaUploadOut
│   │   ├── services/
│   │   │   └── cloudinary_service.py     # [NUEVO] Servicio de integración con SDK Cloudinary
│   │   └── routers/
│   │       └── admin/
│   │           └── catalog.py            # [ACTUALIZAR] Agregar endpoint POST /media/upload y DELETE /media-assets/{id}
│   └── tests/
│       └── admin/
│           └── test_media_upload.py      # [NUEVO] Pruebas automatizadas de subida, límites y deduplicación

frontend/
├── src/
│   ├── lib/
│   │   ├── api.ts                        # [ACTUALIZAR] Método uploadMedia() en ApiClient
│   │   └── demo-storage.ts               # [ACTUALIZAR] Simulación en DemoStorage.uploadMedia()
│   ├── types/
│   │   └── catalog.ts                    # [ACTUALIZAR] Agregar interfaz MediaUploadOut
│   ├── pages/
│   │   └── admin/
│   │       └── products/
│   │           └── [code].astro          # [ACTUALIZAR] Input type="file" multiple en Pestaña 3
│   └── scripts/
│       └── product-detail.ts             # [ACTUALIZAR] Manejador de subida secuencial por lotes y toasts
```

---

## Complexity Tracking

> **Sin violaciones constitucionales ni sobreingeniería especulativa (KISS/YAGNI respetados)**

| Aspecto Evaluado | Decisión Seleccionada | Justificación Técnica |
|---|---|---|
| Esquema de Base de Datos | Reutilizar tablas existentes (`media_assets`, `product_media`) | El esquema en `0003_catalog.up.sql` ya modela íntegramente las columnas requeridas. No se introducen migraciones DDL superfluas. |
| Deduplicación | Consulta simple por hash SHA-256 en memoria | Previene duplicidad de almacenamiento en Cloudinary y BD con una sola consulta indexada (`< 5 ms`). |
| Carga en Frontend | Bucle secuencial nativo `for...of` | Evita bibliotecas de carga concurrentes pesadas (Uppy, Dropzone) manteniendo el bundle ultraligero y control granular de errores. |
