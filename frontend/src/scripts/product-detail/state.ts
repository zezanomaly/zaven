import { createStateStore } from '../../lib/state-store';
import type { Product, Collection, SizeChart, Color, ReferenceItem, ReferenceCatalogSlug } from '../../types/catalog';

export type CatalogLoadState = 'loading' | 'success' | 'empty' | 'error';

const DEFAULT_CATALOG_LOAD_STATES: Record<ReferenceCatalogSlug, CatalogLoadState> = {
  categories: 'loading',
  'fit-types': 'loading',
  'print-techniques': 'loading',
  'fabric-compositions': 'loading',
};

export const PRODUCT_CODE_PATTERN = /^[A-Z0-9_-]{2,30}$/;

export function validateProductCode(code: string): boolean {
  if (!code || typeof code !== 'string') return false;
  return PRODUCT_CODE_PATTERN.test(code.trim().toUpperCase());
}

export interface GeneralDataFormValues {
  title: string;
  priceCop: number;
  collectionId: number;
  description: string;
  categoryId?: number | null;
  fitTypeId?: number | null;
  fitTypeCode?: string | null;
  printTechniqueId?: number | null;
  printTechniqueCode?: string | null;
  fabricCompositionId?: number | null;
  fabricComposition?: string | null;
  fabricWeightGsm?: number | null;
  careInstructions?: string | null;
  specsVerified?: boolean;
}

export function buildProductPatchPayload(
  values: GeneralDataFormValues,
  collections: { id: number; slug: string }[]
): { payload: Record<string, unknown>; error?: string } {
  const cleanTitle = values.title ? values.title.trim() : '';
  if (!cleanTitle || cleanTitle.length < 1 || cleanTitle.length > 120) {
    return { payload: {}, error: 'El nombre comercial debe tener entre 1 y 120 caracteres.' };
  }
  if (!Number.isInteger(values.priceCop) || values.priceCop < 1000) {
    return { payload: {}, error: 'El precio de venta debe ser un número entero mayor o igual a $1.000 COP.' };
  }
  const cleanDesc = values.description ? values.description.trim() : '';
  if (cleanDesc.length > 5000) {
    return { payload: {}, error: 'La descripción técnica no puede exceder 5.000 caracteres.' };
  }

  const payload: Record<string, unknown> = {
    name: cleanTitle,
    price_cop: values.priceCop,
    description: cleanDesc || null,
  };

  if (values.categoryId !== undefined && values.categoryId !== null) {
    const catNum = Number(values.categoryId);
    if (!isNaN(catNum) && catNum > 0) {
      payload.category_id = catNum;
    }
  }

  if (values.fitTypeId !== undefined) {
    if (values.fitTypeId === null) {
      payload.fit_type_id = null;
    } else {
      const fitNum = Number(values.fitTypeId);
      if (Number.isInteger(fitNum) && fitNum > 0) {
        payload.fit_type_id = fitNum;
      }
    }
  } else if (values.fitTypeCode !== undefined && values.fitTypeCode !== null && String(values.fitTypeCode).trim() !== '') {
    payload.fit_type_code = String(values.fitTypeCode).trim();
  }

  if (values.printTechniqueId !== undefined) {
    if (values.printTechniqueId === null) {
      payload.print_technique_id = null;
    } else {
      const ptNum = Number(values.printTechniqueId);
      if (Number.isInteger(ptNum) && ptNum > 0) {
        payload.print_technique_id = ptNum;
      }
    }
  } else if (values.printTechniqueCode !== undefined && values.printTechniqueCode !== null && String(values.printTechniqueCode).trim() !== '') {
    payload.print_technique_code = String(values.printTechniqueCode).trim();
  }

  if (values.fabricCompositionId !== undefined && values.fabricCompositionId !== null) {
    const fcNum = Number(values.fabricCompositionId);
    if (!isNaN(fcNum) && fcNum > 0) {
      payload.fabric_composition_id = fcNum;
    }
  }

  if (values.fabricComposition !== undefined && values.fabricComposition !== null) {
    const cleanFabric = values.fabricComposition.trim();
    if (cleanFabric.length > 200) {
      return { payload: {}, error: 'La composición textil no puede exceder 200 caracteres.' };
    }
    payload.fabric_composition = cleanFabric || null;
  }

  if (values.fabricWeightGsm !== undefined && values.fabricWeightGsm !== null && String(values.fabricWeightGsm).trim() !== '') {
    const gsmNum = Number(values.fabricWeightGsm);
    if (!Number.isInteger(gsmNum)) {
      return { payload: {}, error: 'El gramaje textil debe ser un número entero.' };
    }
    if (gsmNum < 1 || gsmNum > 1000) {
      return { payload: {}, error: 'El gramaje textil debe estar dentro del rango textil de 1 y 1000 g/m².' };
    }
    payload.fabric_weight_gsm = gsmNum;
  } else if (values.fabricWeightGsm === null) {
    payload.fabric_weight_gsm = null;
  }

  if (values.careInstructions !== undefined) {
    if (values.careInstructions === null || values.careInstructions.trim() === '') {
      payload.care_instructions = null;
    } else {
      const cleanCare = values.careInstructions.trim();
      if (cleanCare.length > 1000) {
        return { payload: {}, error: 'Las instrucciones de cuidado no pueden exceder 1.000 caracteres.' };
      }
      payload.care_instructions = cleanCare;
    }
  }

  if (typeof values.specsVerified === 'boolean') {
    payload.specs_verified = values.specsVerified;
  }

  if (values.collectionId !== undefined && values.collectionId !== null) {
    const colIdNum = Number(values.collectionId);
    if (!isNaN(colIdNum) && colIdNum > 0) {
      payload.collection_id = colIdNum;
    }
  }

  const foundCol = collections.find(c =>
    Number(c.id) === Number(values.collectionId) ||
    String(c.slug) === String(values.collectionId)
  );
  if (foundCol) {
    payload.collection_id = Number(foundCol.id);
    payload.collection_slug = foundCol.slug;
  }
  return { payload };
}

export interface MeasurementCardInput {
  size_code: string;
  width_cm: number;
  length_cm: number;
}

export function validateSizeChartPayload(
  name: string,
  measurements: MeasurementCardInput[]
): { valid: boolean; error?: string } {
  const cleanName = name ? name.trim() : '';
  if (!cleanName || cleanName.length < 1 || cleanName.length > 120) {
    return { valid: false, error: 'El nombre de la plantilla debe tener entre 1 y 120 caracteres.' };
  }
  if (!measurements || measurements.length === 0) {
    return { valid: false, error: 'Debe ingresar medidas para al menos una talla.' };
  }
  for (const m of measurements) {
    if (isNaN(m.width_cm) || m.width_cm < 1.0 || m.width_cm > 200.0) {
      return { valid: false, error: `El ancho para la talla ${m.size_code} debe estar entre 1.0 y 200.0 cm.` };
    }
    if (isNaN(m.length_cm) || m.length_cm < 1.0 || m.length_cm > 200.0) {
      return { valid: false, error: `El largo para la talla ${m.size_code} debe estar entre 1.0 y 200.0 cm.` };
    }
  }
  return { valid: true };
}

export function resolveProductCode(search?: string, pathname?: string, dataAttr?: string): string | null {
  const currentSearch = search !== undefined ? search : (typeof window !== 'undefined' ? window.location.search : '');
  const currentPath = pathname !== undefined ? pathname : (typeof window !== 'undefined' ? window.location.pathname : '');

  // 1. Prioridad: URLSearchParams ?code=...
  if (currentSearch) {
    const params = new URLSearchParams(currentSearch);
    const codeParam = params.get('code');
    if (codeParam) {
      const normalized = decodeURIComponent(codeParam).trim().toUpperCase();
      if (PRODUCT_CODE_PATTERN.test(normalized)) return normalized;
    }
  }

  // 2. Fallback: data-product-code en el contenedor
  if (dataAttr) {
    const normalized = dataAttr.trim().toUpperCase();
    if (PRODUCT_CODE_PATTERN.test(normalized)) return normalized;
  }

  // 3. Fallback: último segmento del pathname
  if (currentPath) {
    const segments = currentPath.split('/').filter(Boolean);
    const last = segments[segments.length - 1];
    if (last && last !== 'detail' && last !== 'publish' && last !== 'products') {
      const normalized = decodeURIComponent(last).trim().toUpperCase();
      if (PRODUCT_CODE_PATTERN.test(normalized)) return normalized;
    }
  }

  return null;
}

export const DEFAULT_CARE_INSTRUCTIONS_TEMPLATE = [
  '- Lavar con agua fría (máx. 30°C) en ciclo delicado.',
  '- Lavar y planchar la prenda al revés para proteger estampados y fibras.',
  '- No usar blanqueador clorado ni detergentes abrasivos.',
  '- Secar a la sombra en superficie plana; no usar secadora automática.',
  '- No planchar directamente sobre gráficos, bordados o apliques.',
].join('\n');

export function resolveInitialCareInstructions(
  storedCare: string | null | undefined,
  userCleared = false
): string {
  if (userCleared) return '';
  if (storedCare === null || storedCare === undefined || storedCare.trim() === '') {
    return DEFAULT_CARE_INSTRUCTIONS_TEMPLATE;
  }
  return storedCare;
}

export interface ProductDetailState {
  currentProduct: Product | null;
  currentCollections: Collection[];
  currentSizeCharts: SizeChart[];
  activeColors: Color[];
  categories: ReferenceItem[];
  fitTypes: ReferenceItem[];
  printTechniques: ReferenceItem[];
  fabricCompositions: ReferenceItem[];
  catalogLoadStates: Record<ReferenceCatalogSlug, CatalogLoadState>;
  currentCode: string;
  userClearedCareInstructions: boolean;
}

export const productDetailStore = createStateStore<ProductDetailState>({
  currentProduct: null,
  currentCollections: [],
  currentSizeCharts: [],
  activeColors: [],
  categories: [],
  fitTypes: [],
  printTechniques: [],
  fabricCompositions: [],
  catalogLoadStates: { ...DEFAULT_CATALOG_LOAD_STATES },
  currentCode: '',
  userClearedCareInstructions: false,
});

let activeAbortController: AbortController | null = null;

export function getActiveAbortController(): AbortController | null {
  return activeAbortController;
}

export function setActiveAbortController(ctrl: AbortController | null): void {
  activeAbortController = ctrl;
}

export function abortActiveProductLoad(): void {
  if (activeAbortController) {
    activeAbortController.abort();
    activeAbortController = null;
  }
}

export function getCurrentProduct(): Product | null {
  return productDetailStore.getState().currentProduct;
}

export function setCurrentProduct(prod: Product | null): void {
  productDetailStore.setState({ currentProduct: prod });
}

export function getCurrentCollections(): Collection[] {
  return productDetailStore.getState().currentCollections as Collection[];
}

export function setCurrentCollections(cols: Collection[]): void {
  productDetailStore.setState({ currentCollections: cols });
}

export function getCurrentSizeCharts(): SizeChart[] {
  return productDetailStore.getState().currentSizeCharts as SizeChart[];
}

export function setCurrentSizeCharts(charts: SizeChart[]): void {
  productDetailStore.setState({ currentSizeCharts: charts });
}

export function getActiveColors(): Color[] {
  return productDetailStore.getState().activeColors as Color[];
}

export function setActiveColors(colors: Color[]): void {
  productDetailStore.setState({ activeColors: colors });
}

export function getCurrentCode(): string {
  return productDetailStore.getState().currentCode;
}

export function setCurrentCode(code: string): void {
  productDetailStore.setState({ currentCode: code });
}

export function getCategories(): ReferenceItem[] {
  return productDetailStore.getState().categories;
}

export function setCategories(items: ReferenceItem[]): void {
  productDetailStore.setState({ categories: items });
}

export function getFitTypes(): ReferenceItem[] {
  return productDetailStore.getState().fitTypes;
}

export function setFitTypes(items: ReferenceItem[]): void {
  productDetailStore.setState({ fitTypes: items });
}

export function getPrintTechniques(): ReferenceItem[] {
  return productDetailStore.getState().printTechniques;
}

export function setPrintTechniques(items: ReferenceItem[]): void {
  productDetailStore.setState({ printTechniques: items });
}

export function getFabricCompositions(): ReferenceItem[] {
  return productDetailStore.getState().fabricCompositions;
}

export function setFabricCompositions(items: ReferenceItem[]): void {
  productDetailStore.setState({ fabricCompositions: items });
}

export function getUserClearedCareInstructions(): boolean {
  return productDetailStore.getState().userClearedCareInstructions;
}

export function setUserClearedCareInstructions(cleared: boolean): void {
  productDetailStore.setState({ userClearedCareInstructions: cleared });
}

export function getCatalogLoadState(slug: ReferenceCatalogSlug): CatalogLoadState {
  return productDetailStore.getState().catalogLoadStates[slug] ?? 'loading';
}

export function setCatalogLoadState(slug: ReferenceCatalogSlug, state: CatalogLoadState): void {
  const prev = productDetailStore.getState().catalogLoadStates;
  productDetailStore.setState({
    catalogLoadStates: { ...prev, [slug]: state },
  });
}

export function resetCatalogLoadStates(): void {
  productDetailStore.setState({
    catalogLoadStates: { ...DEFAULT_CATALOG_LOAD_STATES },
  });
}
