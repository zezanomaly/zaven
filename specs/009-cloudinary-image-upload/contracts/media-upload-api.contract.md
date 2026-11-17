# API Contract: Endpoint de Carga de Medios (`media-upload-api`)

**Endpoint**: `POST /admin/v1/media/upload`  
**Seguridad**: Autenticación Bearer obligatoria (Rol `zaven_admin`)  
**Content-Type**: `multipart/form-data`  
**Status Code Exitoso**: `201 Created`  

---

## 1. Parámetros de Entrada (`multipart/form-data`)

| Campo | Tipo | Requerido | Restricciones / Validación |
|---|---|:---:|---|
| `file` | Binario (`UploadFile`) | **Sí** | Tipo MIME en lista blanca. Tamaño máx. 10,485,760 bytes (10 MB). |
| `alt_text` | String (`Form`) | No* | Máximo 300 caracteres. *Obligatorio si `is_decorative = false`. |
| `is_decorative` | Boolean (`Form`) | No | Por defecto `false`. Si es `true`, `alt_text` puede ser omitido. |

---

## 2. Respuestas del Endpoint

### Respuesta Exitosa: `201 Created`

```json
{
  "id": 142,
  "storage_key": "zaven/product_distorsion_front_1200x1500",
  "public_url": "https://res.cloudinary.com/zaven/image/upload/v1730150000/zaven/product_distorsion_front_1200x1500.webp",
  "mime_type": "image/webp",
  "width_px": 1200,
  "height_px": 1500,
  "byte_size": 245120,
  "checksum_sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
}
```

---

## 3. Respuestas de Error Tipadas (`ApiError`)

### Error 400 Bad Request (`corrupt_file`)
Disparado cuando Cloudinary rechaza el archivo por estar truncado o no ser un binario de imagen válido:
```json
{
  "error": {
    "code": "corrupt_file",
    "message": "El archivo recibido no es una imagen válida o está dañado.",
    "status": 400
  }
}
```

### Error 413 Payload Too Large (`file_too_large`)
Disparado cuando el tamaño en bytes supera los 10 MB (10,485,760 bytes):
```json
{
  "error": {
    "code": "file_too_large",
    "message": "El archivo supera el tamaño máximo permitido de 10 MB.",
    "status": 413
  }
}
```

### Error 422 Unprocessable Entity (`invalid_mime`)
Disparado cuando el `content_type` del archivo no coincide con los formatos permitidos:
```json
{
  "error": {
    "code": "invalid_mime",
    "message": "MIME type no permitido: application/pdf. Formatos admitidos: image/webp, image/avif, image/jpeg, image/png, image/svg+xml.",
    "status": 422
  }
}
```

### Error 422 Unprocessable Entity (`missing_alt_text`)
Disparado cuando una imagen no decorativa no cuenta con descripción alternativa o contiene solo espacios:
```json
{
  "error": {
    "code": "missing_alt_text",
    "message": "El texto alternativo es obligatorio salvo para imágenes decorativas.",
    "status": 422
  }
}
```

### Error 502/503 Service Unavailable (`cloud_storage_error`)
Disparado ante caídas de red o fallas en el servicio externo de Cloudinary:
```json
{
  "error": {
    "code": "cloud_storage_error",
    "message": "Servicio de almacenamiento en la nube temporalmente no disponible.",
    "status": 503
  }
}
```
