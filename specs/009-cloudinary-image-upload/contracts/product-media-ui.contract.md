# UI Contract: Galería de Producto y Formulario de Carga (`product-media-ui`)

**Plantilla**: `frontend/src/pages/admin/products/[code].astro` (Pestaña 3: Galería & Portadas)  
**Controlador**: `frontend/src/scripts/product-detail.ts`  

---

## 1. Estructura HTML del Bloque de Carga

```html
<!-- PESTAÑA 3: GALERÍA & PORTADAS -->
<div class="upload-box">
  <h3 class="creator-title">Cargar Fotografías al Catálogo</h3>
  <form id="form-add-media" class="upload-form">
    <div class="form-grid">
      <div class="form-group">
        <label for="media-color" class="form-label">Color Asociado *</label>
        <select id="media-color" class="form-select" required>
          <option value="NEG">NEG (Asfalto Negro)</option>
          <option value="MAR">MAR (Marfil Natural)</option>
          <option value="NAR">NAR (Naranja Óxido)</option>
          <option value="GRI">GRI (Gris Concreto)</option>
        </select>
      </div>

      <div class="form-group">
        <label for="media-file" class="form-label">Archivos de Imagen *</label>
        <input
          type="file"
          id="media-file"
          accept="image/webp,image/avif,image/jpeg,image/png,image/svg+xml"
          multiple
          class="form-input"
          required
        />
        <span class="field-hint">WebP, AVIF, JPEG, PNG o SVG. Máx. 10 MB por archivo. Selección múltiple permitida.</span>
      </div>

      <div class="form-group">
        <label for="media-alt" class="form-label">Texto Alternativo Descriptivo *</label>
        <input
          type="text"
          id="media-alt"
          class="form-input"
          placeholder="Ej. Camiseta negra con gráfico tipográfico blanco en pecho"
          maxlength="300"
          required
        />
        <span class="field-hint">Obligatorio por accesibilidad universal WCAG AA.</span>
      </div>

      <div class="form-group flex-end">
        <AdminButton id="btn-submit-media" type="submit" variant="secondary" block={true}>
          + Cargar y Asociar
        </AdminButton>
      </div>
    </div>
  </form>
</div>
```

---

## 2. Máquina de Estados de Interfaz

```mermaid
stateDiagram-v2
    [*] --> Idle : Formulario listo

    Idle --> Validating : Usuario pulsa "+ Cargar y Asociar"
    Validating --> Idle : Error validación local (sin archivos / alt_text vacío)

    Validating --> ProcessingBatch : Validación aprobada
    
    state ProcessingBatch {
        [*] --> UploadingFile : Tomar siguiente archivo del lote
        UploadingFile --> AssociatingMedia : uploadMedia() exitoso
        AssociatingMedia --> NextFile : addMedia() exitoso (showToast éxito)
        UploadingFile --> FileError : Falla subida (showToast error)
        AssociatingMedia --> FileError : Falla asociación (showToast error)
        FileError --> NextFile : Registrar error individual y continuar
        NextFile --> UploadingFile : ¿Quedan archivos pendientes?
        NextFile --> [*] : Lote completado
    }

    ProcessingBatch --> Completed : Lote procesado
    Completed --> Idle : Limpiar formulario (inputs vacíos) y refrescar galería
```

---

## 3. Protocolo de Manejo de Lotes en `product-detail.ts`

```typescript
const formMedia = document.getElementById('form-add-media') as HTMLFormElement | null;
formMedia?.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!currentProduct) return;

  const colorCode = (document.getElementById('media-color') as HTMLSelectElement).value;
  const fileInput = document.getElementById('media-file') as HTMLInputElement;
  const altInput = document.getElementById('media-alt') as HTMLInputElement;
  const submitBtn = document.getElementById('btn-submit-media') as HTMLButtonElement | null;
  const altText = altInput.value.trim();

  if (!altText) {
    alert('El texto alternativo es obligatorio por accesibilidad.');
    return;
  }

  if (!fileInput.files || fileInput.files.length === 0) {
    alert('Por favor selecciona al menos un archivo de imagen.');
    return;
  }

  const files = Array.from(fileInput.files);
  let successCount = 0;

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Cargando...';
  }

  try {
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        // 1. Subida a Cloudinary
        const uploadResult = await api.uploadMedia(file, altText);

        // 2. Asociación a la prenda
        await api.addMedia(currentProduct.id, {
          color_code: colorCode,
          media_asset_id: uploadResult.id,
          alt_text: altText
        });

        successCount++;
        showToast(`Imagen "${file.name}" cargada correctamente (${i + 1}/${files.length}).`);
      } catch (err: any) {
        console.error(`Error procesando ${file.name}:`, err);
        const msg = err?.error?.message || `Error al procesar "${file.name}".`;
        showToast(msg, 'error');
      }
    }
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = '+ Cargar y Asociar';
    }
  }

  // Limpieza del formulario tras el lote
  fileInput.value = '';
  altInput.value = '';

  // Recarga reactiva de los datos del producto
  currentProduct = await api.getProductByCode(currentCode);
  renderMediaTab();
});
```
