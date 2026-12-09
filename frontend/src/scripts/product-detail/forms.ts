import { api } from '../../lib/api';
import { showToast } from '../../lib/toast';
import { validateProductImage } from '../products';
import {
  buildProductPatchPayload,
  getCurrentProduct,
  setCurrentProduct,
  getCurrentCollections,
  getActiveColors,
  setActiveColors,
  getCurrentCode,
  getCatalogLoadState,
  setUserClearedCareInstructions,
  DEFAULT_CARE_INSTRUCTIONS_TEMPLATE,
} from './state';
import {
  renderColorSwatches,
  selectColorInPicker,
  populatePickerSelectOptions,
  populateMediaColorOptions,
  updateSkuPreview,
  showBannerAlert,
} from './picker';
import {
  renderHeader,
  renderReadinessSummary,
  renderVariantsTab,
  renderMediaTab,
  populateDatosTab,
} from './render';

export function initQuickColorModal(): void {
  const btnQuickCreate = document.getElementById('var-color-code-btn-quick-create');
  const quickModal = document.getElementById('var-color-code-quick-modal') as HTMLDialogElement | null;
  const quickForm = document.getElementById('var-color-code-quick-form') as HTMLFormElement | null;
  const quickPicker = document.getElementById('var-color-code-quick-picker') as HTMLInputElement | null;
  const quickHex = document.getElementById('var-color-code-quick-hex') as HTMLInputElement | null;
  const quickError = document.getElementById('var-color-code-quick-error');
  const swatchesContainer = document.getElementById('var-color-code-swatches');

  if (btnQuickCreate && quickModal) {
    btnQuickCreate.addEventListener('click', () => {
      if (quickError) quickError.classList.add('hidden');
      const codeInput = document.getElementById('var-color-code-quick-code') as HTMLInputElement | null;
      const nameInput = document.getElementById('var-color-code-quick-name') as HTMLInputElement | null;
      if (codeInput) codeInput.value = '';
      if (nameInput) nameInput.value = '';
      if (quickHex) quickHex.value = '#111110';
      if (quickPicker) quickPicker.value = '#111110';
      quickModal.showModal();
    });
  }

  document.querySelectorAll('[data-close-quick-dialog]').forEach(btn => {
    btn.addEventListener('click', () => {
      quickModal?.close();
    });
  });

  if (quickPicker && quickHex) {
    quickPicker.addEventListener('input', () => {
      quickHex.value = quickPicker.value.toUpperCase();
    });
    quickHex.addEventListener('input', () => {
      let val = quickHex.value.trim().toUpperCase();
      if (!val.startsWith('#')) val = '#' + val;
      if (/^#[0-9A-F]{6}$/.test(val)) {
        quickPicker.value = val;
      }
    });
  }

  const handleQuickColorSubmit = async (e?: Event) => {
    if (e) e.preventDefault();
    const codeInput = document.getElementById('var-color-code-quick-code') as HTMLInputElement | null;
    const nameInput = document.getElementById('var-color-code-quick-name') as HTMLInputElement | null;
    const hexInput = document.getElementById('var-color-code-quick-hex') as HTMLInputElement | null;
    const submitBtn = document.getElementById('var-color-code-quick-submit') as HTMLButtonElement | null;
    const code = (codeInput?.value || '').trim().toUpperCase();
    const name = (nameInput?.value || '').trim();
    let hex = (hexInput?.value || '').trim().toUpperCase();
    if (!hex.startsWith('#')) hex = '#' + hex;

    const setQuickError = (msg: string) => {
      if (quickError) {
        quickError.textContent = msg;
        quickError.classList.remove('hidden');
      }
    };

    if (!/^[A-Z0-9]{2,4}$/.test(code)) return setQuickError('El código debe tener entre 2 y 4 caracteres alfanuméricos.');
    if (!name) return setQuickError('El nombre comercial es obligatorio.');
    if (!/^#[0-9A-F]{6}$/.test(hex)) return setQuickError('El código HEX debe tener formato #RRGGBB.');

    if (submitBtn) submitBtn.disabled = true;

    try {
      const newColor = await api.createColor({ code, name, hex_code: hex });
      const activeColors = getActiveColors();
      activeColors.push(newColor);
      setActiveColors(activeColors);

      const skeleton = document.getElementById('var-color-code-skeleton');
      if (skeleton) skeleton.classList.add('hidden');
      if (swatchesContainer) {
        swatchesContainer.classList.remove('hidden');
        renderColorSwatches(swatchesContainer, activeColors, newColor.code);
      }
      const pSelect = document.getElementById('var-color-code-select') as HTMLSelectElement | null;
      populatePickerSelectOptions(pSelect, activeColors, newColor.code);
      selectColorInPicker('var-color-code', newColor);
      const mediaColor = document.getElementById('media-color') as HTMLSelectElement | null;
      populateMediaColorOptions(mediaColor, activeColors, newColor.code);
      updateSkuPreview();
      quickModal?.close();
      showToast(`Color ${newColor.code} creado y seleccionado.`, 'success');
    } catch (err: any) {
      if (quickError) {
        quickError.textContent = err?.error?.message || 'Error al registrar el color.';
        quickError.classList.remove('hidden');
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  };

  quickForm?.addEventListener('submit', handleQuickColorSubmit);
  document.getElementById('var-color-code-quick-submit')?.addEventListener('click', handleQuickColorSubmit);

  ['var-color-code-quick-code', 'var-color-code-quick-name', 'var-color-code-quick-hex'].forEach(inputId => {
    document.getElementById(inputId)?.addEventListener('keydown', (e) => {
      const ke = e as KeyboardEvent;
      if (ke.isComposing || (ke as any).keyCode === 229) return;
      if (ke.key === 'Enter') {
        e.preventDefault();
        handleQuickColorSubmit();
      }
    });
  });
}

export function initFormDatos(): void {
  const btnCareTemplate = document.getElementById('btn-insert-care-template');
  btnCareTemplate?.addEventListener('click', () => {
    const careInput = document.getElementById('detail-care') as HTMLTextAreaElement | null;
    if (!careInput) return;
    careInput.value = DEFAULT_CARE_INSTRUCTIONS_TEMPLATE;
    setUserClearedCareInstructions(false);
    careInput.focus();
    showToast('Plantilla de lavado y cuidado generada en el campo. Puedes editarla libremente.', 'success');
  });

  const formDatos = document.getElementById('form-product-datos') as HTMLFormElement | null;
  let isSubmittingDatos = false;
  formDatos?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isSubmittingDatos) return;
    const currentProduct = getCurrentProduct();
    if (!currentProduct) return;

    const alertEl = document.getElementById('form-datos-alert');
    if (alertEl) {
      alertEl.classList?.add('hidden');
      alertEl.textContent = '';
    }

    const currentCode = getCurrentCode();
    const currentCollections = getCurrentCollections();
    const title = (document.getElementById('detail-title') as HTMLInputElement).value;
    const priceCop = Number((document.getElementById('detail-price') as HTMLInputElement).value);
    const collectionId = Number((document.getElementById('detail-collection') as HTMLSelectElement).value);
    const description = (document.getElementById('detail-description') as HTMLTextAreaElement).value;

    const categoryIdRaw = (document.getElementById('detail-category') as HTMLSelectElement | null)?.value?.trim();
    const categoryId = categoryIdRaw ? Number(categoryIdRaw) : null;

    const fitSelectEl = document.getElementById('detail-fit-type') as HTMLSelectElement | null;
    const fitCatalogReady = getCatalogLoadState('fit-types') === 'success' && !fitSelectEl?.disabled;
    const fitTypeIdRaw = fitSelectEl?.value?.trim();
    const fitTypeId = fitCatalogReady ? (fitTypeIdRaw ? Number(fitTypeIdRaw) : null) : undefined;
    const fitTypeCode = undefined;

    const printSelectEl = document.getElementById('detail-print-technique') as HTMLSelectElement | null;
    const printCatalogReady = getCatalogLoadState('print-techniques') === 'success' && !printSelectEl?.disabled;
    const printTechniqueIdRaw = printSelectEl?.value?.trim();
    const printTechniqueId = printCatalogReady ? (printTechniqueIdRaw ? Number(printTechniqueIdRaw) : null) : undefined;
    const printTechniqueCode = undefined;
    const fabricCompositionSelect = document.getElementById('detail-fabric-composition') as HTMLSelectElement | null;
    const fabricCompositionIdRaw = fabricCompositionSelect?.value?.trim();
    const fabricCompositionId = fabricCompositionIdRaw ? Number(fabricCompositionIdRaw) : null;
    const fabricCompositionText = fabricCompositionSelect?.selectedOptions?.[0]?.textContent?.replace(/\s*\[Inactivo\]$/, '')?.trim();
    const fabricComposition = fabricCompositionText && fabricCompositionText !== '-- Seleccionar Composición --'
      ? fabricCompositionText
      : null;
    const weightRaw = (document.getElementById('detail-fabric-weight') as HTMLInputElement | null)?.value?.trim();
    const fabricWeightGsm = weightRaw ? Number(weightRaw) : null;
    const careInstructions = (document.getElementById('detail-care') as HTMLTextAreaElement | null)?.value ?? null;
    const specsVerified = Boolean((document.getElementById('detail-specs-verified') as HTMLInputElement | null)?.checked);

    if (careInstructions === null || careInstructions.trim() === '') {
      setUserClearedCareInstructions(true);
    } else {
      setUserClearedCareInstructions(false);
    }

    const { payload, error } = buildProductPatchPayload({
      title,
      priceCop,
      collectionId,
      description,
      categoryId,
      fitTypeId,
      fitTypeCode,
      printTechniqueId,
      printTechniqueCode,
      fabricCompositionId,
      fabricComposition,
      fabricWeightGsm,
      careInstructions,
      specsVerified,
    }, currentCollections);
    if (error) {
      if (alertEl) {
        alertEl.textContent = error;
        alertEl.classList?.remove('hidden');
        alertEl.focus?.();
      }
      showToast(error, 'warning');
      return;
    }

    const submitBtn = formDatos.querySelector('button[type="submit"]') as HTMLButtonElement | null;
    isSubmittingDatos = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.setAttribute?.('aria-busy', 'true');
    }

    try {
      const updated = await api.updateProduct(currentCode, payload);
      showToast('Datos generales guardados correctamente.', 'success');
      let prod = updated;
      let auditRefreshFailed = false;
      try {
        prod = await api.getProductByCode(currentCode);
      } catch {
        auditRefreshFailed = true;
      }
      if (!prod.variants && currentProduct.variants) {
        prod.variants = currentProduct.variants;
      }
      if (!prod.media && currentProduct.media) {
        prod.media = currentProduct.media;
      }
      setCurrentProduct(prod);
      renderHeader();
      populateDatosTab();
      if (auditRefreshFailed) {
        const retryAudit = async () => {
          try {
            const refreshed = await api.getProductByCode(currentCode);
            setCurrentProduct({
              ...prod,
              ...refreshed,
              variants: refreshed.variants ?? prod.variants,
              media: refreshed.media ?? prod.media,
            });
            renderHeader();
            populateDatosTab();
          } catch {
            renderReadinessSummary({ refreshFailed: true, onRetryAudit: retryAudit });
          }
        };
        renderReadinessSummary({ refreshFailed: true, onRetryAudit: retryAudit });
      }
    } catch (err: any) {
      const errCode = err?.error?.code;
      const msg =
        errCode === 'SESSION_INVALID'
          ? (err?.error?.message || 'Tu sesión administrativa ha expirado. Vuelve a iniciar sesión para guardar los cambios.')
          : errCode === 'forbidden_role'
            ? (err?.error?.message || 'No tienes permisos vigentes para guardar cambios en esta pieza.')
            : (err?.error?.message || err?.message || 'Error al guardar datos generales.');
      if (alertEl) {
        alertEl.textContent = msg;
        alertEl.classList?.remove('hidden');
      }
      const isFitFieldErr =
        errCode === 'fit_type_not_found' ||
        errCode === 'fit_type_inactive' ||
        /Corte\s*\/\s*Fit/i.test(msg);
      const isPrintFieldErr =
        errCode === 'print_technique_not_found' ||
        errCode === 'print_technique_inactive' ||
        /Técnica de Impresión Gráfica/i.test(msg);

      if (isFitFieldErr && fitSelectEl && !fitSelectEl.disabled && typeof fitSelectEl.focus === 'function') {
        fitSelectEl.focus();
      } else if (isPrintFieldErr && printSelectEl && !printSelectEl.disabled && typeof printSelectEl.focus === 'function') {
        printSelectEl.focus();
      } else {
        alertEl?.focus?.();
      }
      showToast(msg, 'error');
    } finally {
      isSubmittingDatos = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.removeAttribute?.('aria-busy');
      }
    }
  });
}

export function initFormVariant(): void {
  const formVariant = document.getElementById('form-add-variant') as HTMLFormElement | null;
  formVariant?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const currentProduct = getCurrentProduct();
    if (!currentProduct) return;

    const currentCode = getCurrentCode();
    const activeColors = getActiveColors();
    const colorInput = document.getElementById('var-color-code') as HTMLInputElement | HTMLSelectElement | null;
    const pSelect = document.getElementById('var-color-code-select') as HTMLSelectElement | null;
    const colorCode = colorInput?.value?.trim() || pSelect?.value?.trim() || '';
    if (!colorCode) {
      showToast('Por favor selecciona un color para la variante.', 'warning');
      return;
    }

    let colorName = '';
    if (colorInput && 'dataset' in colorInput && colorInput.dataset.colorName) {
      colorName = colorInput.dataset.colorName;
    } else if (pSelect && pSelect.selectedIndex >= 0) {
      const optText = pSelect.options[pSelect.selectedIndex]?.text || '';
      colorName = optText.includes('-') ? optText.split('-')[1]?.trim() : optText;
    } else {
      const found = activeColors.find(c => c.code === colorCode);
      colorName = found ? found.name : colorCode;
    }

    const sizeSelect = document.getElementById('var-size-code') as HTMLSelectElement | null;
    const sizeCode = sizeSelect?.value?.trim() || '';
    if (!sizeCode) {
      showToast('Por favor selecciona una talla para la variante.', 'warning');
      return;
    }

    const submitBtn = formVariant.querySelector('button[type="submit"]') as HTMLButtonElement | null;
    if (submitBtn) submitBtn.disabled = true;

    try {
      await api.createVariant(currentCode, {
        color_code: colorCode,
        color_name: colorName,
        size_code: sizeCode
      });
      showToast('Variante añadida con éxito.', 'success');
      const prod = await api.getProductByCode(currentCode);
      try {
        prod.variants = await api.getVariants(currentCode);
      } catch {}
      try {
        prod.media = await api.getProductMedia(currentCode);
      } catch {}
      setCurrentProduct(prod);
      renderVariantsTab();
      renderMediaTab();
      const mediaColor = document.getElementById('media-color') as HTMLSelectElement | null;
      populateMediaColorOptions(mediaColor, getActiveColors(), colorCode);
      updateSkuPreview();
    } catch (err: any) {
      const msg = err?.error?.message || err?.message || 'Error al añadir la variante.';
      showToast(msg, 'error');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

export function initFormMedia(): void {
  const formMedia = document.getElementById('form-add-media') as HTMLFormElement | null;
  formMedia?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const currentProduct = getCurrentProduct();
    if (!currentProduct) return;

    const currentCode = getCurrentCode();
    const fileInput = document.getElementById('media-file') as HTMLInputElement | null;
    const colorCode = (document.getElementById('media-color') as HTMLSelectElement).value;
    const altInput = document.getElementById('media-alt') as HTMLInputElement | null;
    const decorativeCheck = document.getElementById('media-decorative') as HTMLInputElement | null;
    const submitBtn = document.getElementById('btn-submit-media') as HTMLButtonElement | null;

    if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
      showToast('Por favor selecciona al menos un archivo de imagen para cargar.', 'warning');
      return;
    }

    const isDecorative = Boolean(decorativeCheck?.checked);
    const altText = altInput?.value.trim() || '';

    if (!isDecorative && !altText) {
      showToast('El texto alternativo es obligatorio salvo que marque la imagen como decorativa.', 'warning');
      return;
    }

    const files = Array.from(fileInput.files);
    const total = files.length;
    const errors: string[] = [];

    const mediaErrEl = document.getElementById('media-error-container');
    if (mediaErrEl) mediaErrEl.classList.add('hidden');

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Cargando imágenes...';
    }

    try {
      for (let i = 0; i < total; i++) {
        const file = files[i];
        const validation = validateProductImage(file);
        if (!validation.valid) {
          errors.push(`${file.name}: ${validation.error}`);
          continue;
        }

        try {
          const uploadResult = await api.uploadMedia(file, isDecorative ? undefined : altText, isDecorative);
          await api.addMedia(currentCode, {
            color_code: colorCode,
            media_asset_id: uploadResult.id
          });
          showToast(`Imagen ${i + 1}/${total} asociada con éxito a la pieza.`, 'success');
        } catch (err: any) {
          const errorCode = err?.error?.code;
          const errorMsg = err?.error?.message || err?.message || 'Error en subida';
          showToast(`Error al procesar ${file.name}: ${errorMsg}`, 'error');
          if (errorCode === 'cloudinary_not_configured' || errorCode === 'cloud_provider_error') {
            showBannerAlert(
              'media-error-container',
              `Almacenamiento en la nube no disponible (${errorCode}): ${errorMsg}`,
              'warning'
            );
            errors.push(`${file.name}: ${errorMsg}`);
            break;
          }
          errors.push(`${file.name}: ${errorMsg}`);
        }
      }

      if (errors.length > 0) {
        showBannerAlert(
          'media-error-container',
          `Se presentaron incidencias en ${errors.length} archivo(s):\n${errors.join('; ')}`,
          'warning'
        );
      } else if (total > 0) {
        showToast(`Se asociaron exitosamente ${total} imagen(es) a la pieza.`, 'success');
      }

      if (fileInput) fileInput.value = '';
      if (altInput) altInput.value = '';
      if (decorativeCheck) decorativeCheck.checked = false;

      const prod = await api.getProductByCode(currentCode);
      try {
        prod.media = await api.getProductMedia(currentCode);
      } catch {}
      if (!prod.variants && currentProduct.variants) {
        prod.variants = currentProduct.variants;
      }
      setCurrentProduct(prod);
      renderMediaTab();
    } catch {
      showToast('Error inesperado durante la carga de imágenes.', 'error');
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = '+ Cargar y Asociar';
      }
    }
  });
}
