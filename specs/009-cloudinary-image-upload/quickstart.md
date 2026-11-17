# Quickstart & Verification Guide: Carga de Imágenes con Cloudinary

**Feature**: `009-cloudinary-image-upload`  
**Date**: 2026-10-28  
**Spec Reference**: [spec.md](./spec.md)  

Esta guía proporciona los pasos reproducibles para verificar y probar de extremo a extremo la integración de Cloudinary, tanto en modo real con backend como en modo demostración local.

---

## 1. Prerrequisitos y Configuración de Entorno

### Variables de Entorno Requeridas (.env)
Configura tus credenciales de Cloudinary en el archivo `.env` en la raíz del repositorio:
```bash
# Variables de Cloudinary (también reconocidas con prefijo ZAVEN_)
CLOUDINARY_CLOUD_NAME=tu_cloud_name
CLOUDINARY_API_KEY=tu_api_key
CLOUDINARY_API_SECRET=tu_api_secret
```

### Instalación de Dependencias
```bash
# Backend
pip install "cloudinary>=1.40.0"

# Frontend (no requiere dependencias nuevas, usa fetch nativo)
npm --prefix frontend install
```

---

## 2. Ejecución de Servicios en Desarrollo

```bash
# Terminal 1: Backend FastAPI
cd backend/api
uvicorn app.main:app --reload --port 8000

# Terminal 2: Frontend Astro
cd frontend
npm run dev -- --port 3000
```

---

## 3. Escenarios de Verificación End-to-End

### Escenario 1: Carga de Imagen Válida (Happy Path)
1. Inicia sesión en el panel administrador (`http://localhost:3000/admin/login`).
2. Navega al detalle de cualquier prenda (ej. `http://localhost:3000/admin/products/ZVN-HD01`).
3. Ve a la **Pestaña 3: Galería & Portadas**.
4. En el bloque de carga:
   - Selecciona el color: `NEG (Asfalto Negro)`.
   - Selecciona un archivo de imagen válido (`.webp`, `.jpg` o `.png` menor a 10 MB).
   - Escribe un texto alternativo: `"Camiseta negra oversize con estampado tipográfico blanco en pecho"`.
   - Pulsa **"+ Cargar y Asociar"**.
5. **Resultado esperado**:
   - Se muestra un toast verde de confirmación.
   - El formulario se resetea limpiando el selector y el texto alternativo.
   - La nueva imagen aparece inmediatamente en la galería de imágenes del color `NEG`.
   - Si es la primera imagen de ese color, queda marcada con la insignia **Portada**.

### Escenario 2: Rechazo de Formato No Permitido (HTTP 422 `invalid_mime`)
1. En el mismo formulario, intenta seleccionar un documento PDF o archivo de texto (`.pdf` o `.txt`).
2. El control HTML5 filtra los archivos, pero si se envía mediante cURL:
   ```bash
   curl -X POST http://localhost:8000/admin/v1/media/upload \
     -H "Authorization: Bearer <TU_TOKEN>" \
     -F "file=@documento.pdf;type=application/pdf" \
     -F "alt_text=Documento de prueba"
   ```
3. **Resultado esperado**: Respuesta HTTP `422 Unprocessable Entity` con código `invalid_mime`.

### Escenario 3: Rechazo de Archivo Superior a 10 MB (HTTP 413 `file_too_large`)
1. Genera o selecciona un archivo de prueba mayor a 10,485,760 bytes.
2. Intenta cargarlo mediante el endpoint de carga:
   ```bash
   curl -X POST http://localhost:8000/admin/v1/media/upload \
     -H "Authorization: Bearer <TU_TOKEN>" \
     -F "file=@foto_pesada_15mb.jpg;type=image/jpeg" \
     -F "alt_text=Prueba de peso"
   ```
3. **Resultado esperado**: Respuesta HTTP `413 Payload Too Large` con código `file_too_large` sin transferir el archivo a Cloudinary.

### Escenario 4: Deduplicación Transparente por SHA-256
1. Carga una imagen válida por primera vez y toma nota de su `id` y `storage_key`.
2. Vuelve a subir exactamente el mismo archivo con diferente nombre.
3. **Resultado esperado**: El backend calcula el mismo digest SHA-256, no invoca a Cloudinary y retorna inmediatamente el mismo activo con HTTP `200/201`, asociándolo sin duplicar almacenamiento.

### Escenario 5: Carga Múltiple por Lote con Selección Simultánea
1. En el selector de archivos, mantén presionada la tecla Ctrl/Cmd y selecciona 3 fotografías a la vez.
2. Ingresa el texto descriptivo y pulsa **"+ Cargar y Asociar"**.
3. **Resultado esperado**:
   - El botón pasa a estado `Cargando...`.
   - Se emiten 3 notificaciones de éxito consecutivas (1/3, 2/3, 3/3).
   - Las 3 fotos aparecen asociadas en la galería en su respectivo orden.

### Escenario 6: Operación en Modo Demostración (Offline / Sin Backend)
1. En la pantalla de login (`http://localhost:3000/admin/login`), activa el conmutador **"Modo Demostración"**.
2. Entra a cualquier producto y ve a la **Pestaña 3: Galería**.
3. Selecciona una o varias imágenes locales y pulsa **"+ Cargar y Asociar"**.
4. **Resultado esperado**:
   - La carga se resuelve de inmediato (< 500 ms) sin emitir llamadas de red externas.
   - Las fotos simuladas aparecen con la vista previa `/assets/prototipo_zaven.jpeg`.
   - Al recargar la página o navegar entre pestañas, los datos persisten en `sessionStorage`.

---

## 4. Ejecución de Pruebas Automatizadas

```bash
# Pruebas unitarias y de integración de Backend (FastAPI + CloudinaryService)
pytest backend/api/tests/ -v -k "media"

# Pruebas de contrato y tipos en Frontend (Vitest)
npm --prefix frontend test
```
