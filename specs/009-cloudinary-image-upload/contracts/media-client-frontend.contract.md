# Frontend Contract: Cliente de API y Modo Demo (`media-client-frontend`)

**Módulo**: `frontend/src/lib/api.ts` & `frontend/src/lib/demo-storage.ts`  
**Consumidor**: `frontend/src/scripts/product-detail.ts`  

---

## 1. Firma del Método en `ApiClient`

```typescript
export class ApiClient {
  /**
   * Carga directa de un archivo de imagen al almacenamiento cloud (o simulador en modo demo).
   * @param file Archivo binario seleccionado desde el control input file.
   * @param altText Texto alternativo descriptivo (opcional si es decorativa).
   * @param isDecorative Indica si la imagen es puramente decorativa (sin alt).
   * @returns Metadatos del activo creado incluyendo URL pública segura HTTPS.
   * @throws ApiResponseError si el archivo excede 10 MB, es formato no admitido o falla la subida.
   */
  public async uploadMedia(
    file: File,
    altText?: string,
    isDecorative?: boolean
  ): Promise<MediaUploadOut>;
}
```

---

## 2. Implementación de Transporte en `api.ts`

```typescript
public async uploadMedia(file: File, altText?: string, isDecorative?: boolean): Promise<MediaUploadOut> {
  if (SessionManager.isDemoActive()) {
    return DemoStorage.uploadMedia(file, altText, isDecorative);
  }

  const formData = new FormData();
  formData.append('file', file);
  if (altText) formData.append('alt_text', altText);
  if (isDecorative !== undefined) formData.append('is_decorative', String(isDecorative));

  const token = SessionManager.getToken();
  const headers: Record<string, string> = {
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };

  const response = await fetch(`${API_BASE_URL}/media/upload`, {
    method: 'POST',
    headers,
    body: formData,
    credentials: 'include'
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    throw errorData || {
      error: { code: 'upload_error', message: 'Error al subir imagen al servidor' }
    };
  }

  return response.json();
}
```

---

## 3. Contrato en `DemoStorage` (Modo Demostración)

En `frontend/src/lib/demo-storage.ts`:

```typescript
public static uploadMedia(file: File, altText?: string, isDecorative?: boolean): MediaUploadOut {
  const mockUrl = `/assets/prototipo_zaven.jpeg`;
  const mockAsset: MediaUploadOut = {
    id: Date.now(),
    storage_key: `products/${file.name}`,
    public_url: mockUrl,
    mime_type: file.type || 'image/webp',
    width_px: 1200,
    height_px: 1500,
    byte_size: file.size || 102400,
    checksum_sha256: 'mock-sha256-' + Date.now()
  };
  return mockAsset;
}
```
