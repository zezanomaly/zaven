import { api } from '../../lib/api';
import { showToast } from '../../lib/toast';
import type { Product, SizeChart, ProductVariant, ProductMediaDetail } from '../../types/catalog';
import type { PublicationMissingRequirement } from '../../types/api';
import {
  getCurrentProduct,
  setCurrentProduct,
  setCurrentCollections,
  getCurrentSizeCharts,
  setCurrentSizeCharts,
  getCurrentVariants,
  setCurrentVariants,
  getCurrentMedia,
  setCurrentMedia,
  getCurrentCode,
  setCurrentCode,
} from './state';
import {
  renderSummary,
  updateRequirementCard,
  renderMissingAlert,
} from './render';

export const CANONICAL_SKU_REGEX = /^ZVN-[A-Z0-9]{2,8}-[A-Z0-9]{2,4}-[A-Z0-9]{1,4}$/;

export function resolveAuditCode(search?: string): string | null {
  const currentSearch = search !== undefined ? search : (typeof window !== 'undefined' ? window.location.search : '');
  if (!currentSearch) return null;
  const params = new URLSearchParams(currentSearch);
  const code = params.get('code');
  if (!code) return null;
  const normalized = decodeURIComponent(code).trim().toUpperCase();
  return normalized || null;
}

export function showInlineError(message: string): void {
  const serviceErr = document.getElementById('publish-service-error');
  const msgEl = document.getElementById('publish-error-msg');
  if (serviceErr) {
    if (msgEl) msgEl.textContent = message;
    serviceErr.classList.remove('hidden');
    serviceErr.scrollIntoView({ behavior: 'smooth' });
  }
}

export function hideInlineError(): void {
  const serviceErr = document.getElementById('publish-service-error');
  if (serviceErr) {
    serviceErr.classList.add('hidden');
  }
}

export async function loadData(): Promise<void> {
  const resolved = resolveAuditCode();
  const currentCode = resolved || '';
  setCurrentCode(currentCode);

  const emptyStateEl = document.getElementById('publish-empty-state');
  const summaryCard = document.querySelector('.product-summary-card');
  const checklistSection = document.querySelector('.checklist-section');
  const actionBar = document.querySelector('.publish-action-bar');
  const backLink = document.getElementById('link-back-product') as HTMLAnchorElement | null;

  hideInlineError();

  if (!currentCode) {
    if (emptyStateEl) emptyStateEl.classList.remove('hidden');
    if (summaryCard) summaryCard.classList.add('hidden');
    if (checklistSection) checklistSection.classList.add('hidden');
    if (actionBar) actionBar.classList.add('hidden');
    if (backLink) backLink.href = '/admin/products';
    return;
  }

  if (emptyStateEl) emptyStateEl.classList.add('hidden');
  if (summaryCard) summaryCard.classList.remove('hidden');
  if (checklistSection) checklistSection.classList.remove('hidden');
  if (actionBar) actionBar.classList.remove('hidden');
  if (backLink) {
    backLink.href = `/admin/products/detail?code=${encodeURIComponent(currentCode)}`;
  }

  try {
    const [productRes, collectionsRes, chartsRes, variantsRes, mediaRes] = await Promise.allSettled([
      api.getProductByCode(currentCode),
      api.getCollections(),
      api.getSizeCharts(),
      api.getVariants(currentCode),
      api.getProductMedia(currentCode),
    ]);

    if (productRes.status === 'rejected') {
      const err = productRes.reason;
      const msg = err?.error?.message || err?.message || 'Error al consultar los datos de la prenda en el catálogo.';
      showInlineError(msg);
      return;
    }

    const product = productRes.value;
    const variants = variantsRes.status === 'fulfilled' ? variantsRes.value : [];
    const media = mediaRes.status === 'fulfilled' ? mediaRes.value : [];
    product.variants = variants;
    product.media = media;

    setCurrentProduct(product);
    setCurrentCollections(collectionsRes.status === 'fulfilled' ? collectionsRes.value : []);
    setCurrentSizeCharts(chartsRes.status === 'fulfilled' ? chartsRes.value : []);
    setCurrentVariants(variants);
    setCurrentMedia(media);

    renderSummary();
    evaluateRequirements();
  } catch (err: unknown) {
    showInlineError('Error al consultar los datos de la prenda.');
  }
}

export interface AuditEvaluationResult {
  passPrice: boolean;
  passFit: boolean;
  passPrint: boolean;
  passFabric: boolean;
  passCare: boolean;
  passVerified: boolean;
  passVariants: boolean;
  passCover: boolean;
  passSizeChart: boolean;
  passedCount: number;
}

export function evaluateRequirements(
  productOverride?: Product,
  chartsOverride?: SizeChart[],
  variantsOverride?: ProductVariant[],
  mediaOverride?: ProductMediaDetail[]
): AuditEvaluationResult {
  const product = productOverride || getCurrentProduct();
  const sizeCharts = chartsOverride || getCurrentSizeCharts();

  if (!product) {
    return {
      passPrice: false,
      passFit: false,
      passPrint: false,
      passFabric: false,
      passCare: false,
      passVerified: false,
      passVariants: false,
      passCover: false,
      passSizeChart: false,
      passedCount: 0,
    };
  }

  const variants: ProductVariant[] = variantsOverride ?? (
    product.variants && product.variants.length > 0 ? product.variants : getCurrentVariants()
  );
  const mediaList: ProductMediaDetail[] = mediaOverride ?? (
    product.media && product.media.length > 0 ? product.media : getCurrentMedia()
  );

  let passedCount = 0;

  // 1. Precio Comercial Definido (>= $1.000 COP, entero sin decimales)
  const passPrice = typeof product.price_cop === 'number' && Number.isInteger(product.price_cop) && product.price_cop >= 1000;
  updateRequirementCard('chk-req-price', passPrice, 'datos');
  if (passPrice) passedCount++;

  // 2. Corte / Fit Asignado
  const passFit = Boolean(product.fit_type_id || (product as any).fit_type_code);
  updateRequirementCard('chk-req-fit', passFit, 'datos');
  if (passFit) passedCount++;

  // 3. Técnica de Impresión Gráfica
  const passPrint = Boolean(product.print_technique_id || (product as any).print_technique_code);
  updateRequirementCard('chk-req-print', passPrint, 'datos');
  if (passPrint) passedCount++;

  // 4. Composición Textil y Gramaje (1..1000 g/m²)
  const hasFabric = Boolean(
    (product.fabric_composition && product.fabric_composition.trim().length > 0) ||
    (product.fabric_composition_id !== undefined && product.fabric_composition_id !== null && product.fabric_composition_id > 0)
  );
  const hasWeight = typeof product.fabric_weight_gsm === 'number' && Number.isInteger(product.fabric_weight_gsm) && product.fabric_weight_gsm >= 1 && product.fabric_weight_gsm <= 1000;
  const passFabric = hasFabric && hasWeight;
  updateRequirementCard('chk-req-fabric', passFabric, 'datos');
  if (passFabric) passedCount++;

  // 5. Instrucciones de Lavado y Cuidado
  const passCare = Boolean(product.care_instructions && product.care_instructions.trim().length > 0);
  updateRequirementCard('chk-req-care', passCare, 'datos');
  if (passCare) passedCount++;

  // 6. Verificación Técnica Humana
  const passVerified = Boolean(product.specs_verified_at);
  updateRequirementCard('chk-req-verified', passVerified, 'datos');
  if (passVerified) passedCount++;

  // 7. Al menos una Variante Activa con SKU Canónico
  const activeVariants: ProductVariant[] = (variants || []).filter((v: ProductVariant) => v.is_active);
  const passVariants = activeVariants.length > 0 && activeVariants.some(v => Boolean(v.sku && CANONICAL_SKU_REGEX.test(v.sku.trim())));
  updateRequirementCard('chk-req-variants', passVariants, 'variantes');
  if (passVariants) passedCount++;

  // 8. Imagen de Portada por Cada Color Activo
  const activeColors = Array.from(new Set(activeVariants.map(v => (v.color_code || '').trim().toUpperCase()))).filter(Boolean);
  const coveredColors = activeColors.filter(col =>
    (mediaList || []).some(m => {
      const mCol = (m.color_code || '').trim().toUpperCase();
      const isCoverRole = m.is_cover || (m as any).role === 'cover';
      return mCol === col && isCoverRole;
    })
  );
  const missingColors = activeColors.filter(col => !coveredColors.includes(col));
  const passCover = activeColors.length > 0 && missingColors.length === 0;
  const coverDetailText = activeColors.length === 0
    ? 'Registra primero al menos una variante activa para validar las portadas por color.'
    : passCover
      ? `Portada verificada para todos los colores activos (${activeColors.join(', ')}).`
      : `Con portada: ${coveredColors.length > 0 ? coveredColors.join(', ') : 'ninguno'} · Falta portada para: ${missingColors.join(', ')}.`;
  updateRequirementCard('chk-req-cover', passCover, 'imagenes', coverDetailText);
  if (passCover) passedCount++;

  // 9. Guía de Tallas con Medidas Completas
  let passSizeChart = false;
  if (product.size_chart_id) {
    const chart = sizeCharts.find(c => c.id === product.size_chart_id);
    const measuredCodes = new Set(
      (chart?.measurements || [])
        .filter(m => (m.width_cm !== undefined && m.width_cm > 0 || m.chest_cm !== undefined && m.chest_cm > 0) && m.length_cm !== undefined && m.length_cm > 0)
        .map(m => (m.size_code || '').trim().toUpperCase())
    );
    const activeSizes = Array.from(new Set(activeVariants.map(v => (v.size_code || '').trim().toUpperCase()))).filter(Boolean);
    passSizeChart = activeSizes.length > 0 && activeSizes.every(s => measuredCodes.has(s));
  }
  updateRequirementCard('chk-req-sizechart', passSizeChart, 'guia-tallas');
  if (passSizeChart) passedCount++;

  if (typeof document !== 'undefined') {
    const counterEl = document.getElementById('checklist-progress-counter');
    if (counterEl) {
      counterEl.textContent = `${passedCount} / 9 Cumplidos`;
    }
    const submitBtn = document.getElementById('btn-submit-publish') as HTMLButtonElement | null;
    if (submitBtn) {
      submitBtn.disabled = passedCount !== 9;
    }
  }

  return {
    passPrice,
    passFit,
    passPrint,
    passFabric,
    passCare,
    passVerified,
    passVariants,
    passCover,
    passSizeChart,
    passedCount,
  };
}

export function init(): void {
  loadData();

  const retryBtn = document.getElementById('btn-retry-publish-load');
  retryBtn?.addEventListener('click', () => {
    loadData();
  });

  const submitBtn = document.getElementById('btn-submit-publish');
  submitBtn?.addEventListener('click', async () => {
    const currentCode = getCurrentCode();
    if (!currentCode) return;
    const alertContainer = document.getElementById('alert-422-container');
    if (alertContainer) alertContainer.classList.add('hidden');
    hideInlineError();

    try {
      await api.publishProduct(currentCode);
      showToast('¡Prenda publicada exitosamente en la tienda!');

      const updatedProduct = await api.getProductByCode(currentCode);
      setCurrentProduct(updatedProduct);
      renderSummary();
      evaluateRequirements();
    } catch (err: unknown) {
      const apiErr = err as {
        error?: {
          code?: string;
          message?: string;
          details?: { missing?: PublicationMissingRequirement[] };
        };
      };

      if (apiErr?.error?.code === 'publication_requirements_not_met' && apiErr.error.details?.missing) {
        renderMissingAlert(apiErr.error.details.missing);
      } else {
        showInlineError(apiErr?.error?.message || 'Error al procesar la publicación.');
      }
    }
  });
}
