# Guía de Validación Rápida (Quickstart): Ficha Técnica de Piezas

**Feature**: `018-fix-ficha-tecnica`
**Status**: Completed

Esta guía contiene los procedimientos ejecutables para validar de extremo a extremo las correcciones y nuevas funcionalidades del módulo de Ficha Técnica en el sitio administrativo de ZAVEN.

---

## 1. Requisitos Previos y Entorno de Ejecución

1. **Servicios Docker en ejecución**:
   ```bash
   docker-compose up -d db api
   ```
2. **Variables de entorno para Cloudinary** (en `.env` o inyectadas al contenedor `api`):
   ```bash
   CLOUDINARY_CLOUD_NAME=tu_cloud_name
   CLOUDINARY_API_KEY=tu_api_key
   CLOUDINARY_API_SECRET=tu_api_secret
   ```
   > *Nota*: Si no se proveen credenciales válidas, el sistema debe responder de forma controlada con HTTP `503 Service Unavailable` (`cloudinary_not_configured`) sin fallar silenciosamente.

3. **Frontend en desarrollo**:
   ```bash
   cd frontend
   npm run dev
   ```
   Acceder a `http://localhost:4321/admin/products`.

---

## 2. Escenarios de Validación Funcional de Extremo a Extremo

### Escenario 1: Actualización de Datos Generales sin Discrepancias de Esquema

1. **Prueba vía cURL (Backend Contract)**:
   ```bash
   # Actualización válida usando código canónico 'DRP01-TEE01'
   curl -s -X PATCH "http://localhost:8000/admin/v1/products/DRP01-TEE01" \
     -H "Content-Type: application/json" \
     -H "Cookie: zaven_admin_session=..." \
     -d '{
       "name": "Camiseta Distorsión Oversize Actualizada",
       "price_cop": 89000,
       "collection_slug": "drop-01-genesis",
       "description": "Edición limitada textil 240 GSM con estampado serigráfico de alta densidad."
     }' | jq .
   ```
   - **Resultado Esperado**: Código HTTP `200 OK`. Objeto JSON con `name`, `price_cop: 89000`, `collection_slug: "drop-01-genesis"` actualizado.
2. **Prueba Negativa de Rechazo de Atributos Prohibidos (Pydantic `extra="forbid"`)**:
   ```bash
   curl -s -X PATCH "http://localhost:8000/admin/v1/products/DRP01-TEE01" \
     -H "Content-Type: application/json" \
     -H "Cookie: zaven_admin_session=..." \
     -d '{
       "title": "Nombre Inválido",
       "category": "Camisetas"
     }' | jq .
   ```
   - **Resultado Esperado**: Código HTTP `422 Unprocessable Entity` señalando `extra_forbidden` para los campos `title` y `category`.
3. **Prueba en Navegador**:
   - Abrir `http://localhost:4321/admin/products/detail?code=DRP01-TEE01`.
   - Modificar el título y precio en la pestaña "1. Datos Generales" y pulsar "Guardar Datos Generales".
   - **Resultado Esperado**: Notificación visual Toast en verde ("Datos generales guardados correctamente"), encabezado actualizado y persistencia confirmada tras recargar con `F5`. Cero errores en consola.

---

### Escenario 2: Creación y Modificación Dinámica de Variantes

1. **Prueba de Creación de Variante (cURL)**:
   ```bash
   curl -s -X POST "http://localhost:8000/admin/v1/products/DRP01-TEE01/variants" \
     -H "Content-Type: application/json" \
     -H "Cookie: zaven_admin_session=..." \
     -d '{
       "color_code": "asfalto",
       "size_code": "XL"
     }' | jq .
   ```
   - **Resultado Esperado**: HTTP `201 Created`. Retorna el objeto variante con SKU canónico generado `ZVN-DRP01-TEE01-ASF-XL`, `is_active: true`, `on_hand: 0`.
2. **Prueba de Modificación de Variante (cURL)**:
   ```bash
   curl -s -X PATCH "http://localhost:8000/admin/v1/variants/ZVN-DRP01-TEE01-ASF-XL" \
     -H "Content-Type: application/json" \
     -H "Cookie: zaven_admin_session=..." \
     -d '{
       "is_active": false
     }' | jq .
   ```
   - **Resultado Esperado**: HTTP `200 OK` con `is_active: false`.
3. **Prueba en Navegador**:
   - En la pestaña "2. Variantes & SKU", seleccionar un color usando el selector visual, escoger talla 'M' y pulsar "+ Añadir Variante".
   - **Resultado Esperado**: El formulario no se bloquea silenciosamente (sin errores de control no enfocable). Aparece un Toast de éxito y la variante se inserta en la tabla sin recargar la página.

---

### Escenario 3: Carga de Galería y Manejo Defensivo de Cloudinary

1. **Prueba de Carga con Archivo Válido**:
   ```bash
   curl -s -X POST "http://localhost:8000/admin/v1/media/upload" \
     -H "Cookie: zaven_admin_session=..." \
     -F "file=@test_image.webp;type=image/webp" \
     -F "alt_text=Fotografía frontal de camiseta sobre fondo neutro" \
     -F "is_decorative=false" | jq .
   ```
   - **Resultado Esperado**: HTTP `201 Created`. Retorna metadatos con `storage_key`, `public_url`, `checksum_sha256`.
2. **Prueba de Configuración Faltante o Inválida**:
   - Con variables no provistas o cloud_name erróneo:
   - **Resultado Esperado**: HTTP `503 Service Unavailable` (`cloudinary_not_configured`) o `502 Bad Gateway` (`cloud_provider_error`) con diagnóstico operativo claro sin exponer secretos.
3. **Prueba de Desvinculación Desacoplada**:
   ```bash
   curl -s -X DELETE "http://localhost:8000/admin/v1/products/DRP01-TEE01/media/1" \
     -H "Cookie: zaven_admin_session=..."
   ```
   - **Resultado Esperado**: HTTP `204 No Content`. La asociación en `product_media` se remueve; el activo en `media_assets` y Cloudinary se preserva.

---

### Escenario 4: Creación, Asociación y Visualización de Guías de Tallas

1. **Creación de Nueva Plantilla con Medidas (cURL)**:
   ```bash
   curl -s -X POST "http://localhost:8000/admin/v1/size-charts" \
     -H "Content-Type: application/json" \
     -H "Cookie: zaven_admin_session=..." \
     -d '{
       "name": "Hoodie Oversize Pesado 450 GSM",
       "tolerance_cm": 1.5,
       "notes": "Patrón holgado pre-encogido",
       "measurements": [
         { "size_code": "S", "width_cm": 58.0, "length_cm": 70.0 },
         { "size_code": "M", "width_cm": 61.0, "length_cm": 72.0 },
         { "size_code": "L", "width_cm": 64.0, "length_cm": 74.0 },
         { "size_code": "XL", "width_cm": 67.0, "length_cm": 76.0 }
       ]
     }' | jq .
   ```
   - **Resultado Esperado**: HTTP `201 Created`. Retorna la plantilla con su ID numérico generado.
2. **Asociación a Pieza Existente**:
   ```bash
   curl -s -X PATCH "http://localhost:8000/admin/v1/products/DRP01-TEE01" \
     -H "Content-Type: application/json" \
     -H "Cookie: zaven_admin_session=..." \
     -d '{
       "size_chart_id": 2
     }' | jq .
   ```
   - **Resultado Esperado**: HTTP `200 OK` con `size_chart_id: 2`.
3. **Prueba en Navegador**:
   - En la pestaña "4. Guía de Tallas", hacer clic en `+ Nueva Plantilla`.
   - Llenar nombre "Camiseta Boxy Fit", tolerancia 1.0 cm y medidas para S, M, L, XL.
   - Enviar formulario.
   - **Resultado Esperado**: En menos de 60 segundos la plantilla se crea, queda seleccionada en el dropdown, se asocia automáticamente a la prenda y la tabla de medidas se renderiza de inmediato.

---

## 3. Ejecución de Pruebas Automatizadas

```bash
# Pruebas unitarias y de integración de backend (FastAPI + PostgreSQL)
cd backend/api
pytest app/routers/admin/catalog.test.py -v

# Pruebas de contrato y frontend (Vitest)
cd ../../frontend
npm test -- src/scripts/product-detail.test.ts
```

- **Criterio de Aprobación**: 100% de las pruebas pasando en verde sin omisiones ni exclusiones.
