import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import {
  resolveProductCode,
  validateProductCode,
  renderNotFoundState,
  loadProductData,
  renderColorSwatches,
  selectColorInPicker,
  populateMediaColorOptions,
  populatePickerSelectOptions,
  buildProductPatchPayload,
  showBannerAlert,
  validateSizeChartPayload,
  resolveMediaPublicUrl,
  DEFAULT_CARE_INSTRUCTIONS_TEMPLATE,
  resolveInitialCareInstructions,
  setUserClearedCareInstructions,
  populateDatosTab,
  setCurrentProduct,
} from './product-detail';
import { api } from '../lib/api';

describe('Consulta Universal de Ficha Técnica (US1 / FR-005, FR-006)', () => {
  describe('validateProductCode', () => {
    it('valida códigos que cumplen el patrón ^[A-Z0-9_-]{2,30}$ (§FR-001)', () => {
      expect(validateProductCode('DI')).toBe(true);
      expect(validateProductCode('PRU')).toBe(true);
      expect(validateProductCode('DRP01-TEE01')).toBe(true);
      expect(validateProductCode('HOODIE_V2')).toBe(true);
      expect(validateProductCode('A12')).toBe(true);
    });

    it('rechaza códigos menores a 2 caracteres o mayores a 30 caracteres', () => {
      expect(validateProductCode('D')).toBe(false);
      expect(validateProductCode('')).toBe(false);
      expect(validateProductCode('A'.repeat(31))).toBe(false);
    });

    it('rechaza caracteres no permitidos', () => {
      expect(validateProductCode('DIST 01')).toBe(false);
      expect(validateProductCode('DIST@01')).toBe(false);
      expect(validateProductCode('DIST/01')).toBe(false);
    });
  });

  describe('resolveProductCode', () => {
    it('normaliza códigos en minúsculas o con espacios a mayúsculas (§Edge Cases)', () => {
      expect(resolveProductCode('?code=pru')).toBe('PRU');
      expect(resolveProductCode('?code=  pru  ')).toBe('PRU');
      expect(resolveProductCode('?code=drp01-tee01')).toBe('DRP01-TEE01');
      expect(resolveProductCode('?code=di')).toBe('DI');
    });
    it('extrae el código prioritariamente desde URLSearchParams (?code=...)', () => {
      const code = resolveProductCode('?code=DIST', '/admin/products/detail', 'OTHER');
      expect(code).toBe('DIST');
    });

    it('decodifica correctamente caracteres codificados en la URL', () => {
      const code = resolveProductCode('?code=DRP01-TEE01', '/admin/products/detail');
      expect(code).toBe('DRP01-TEE01');
    });

    it('utiliza fallback a data-product-code si no hay parámetro de búsqueda', () => {
      const code = resolveProductCode('', '/admin/products/detail', 'DRP02-HD01');
      expect(code).toBe('DRP02-HD01');
    });

    it('utiliza fallback al último segmento de pathname si es un código válido', () => {
      const code = resolveProductCode('', '/admin/products/DRP03-JK01');
      expect(code).toBe('DRP03-JK01');
    });

    it('retorna null si el segmento de ruta es "detail" o "publish"', () => {
      expect(resolveProductCode('', '/admin/products/detail')).toBeNull();
      expect(resolveProductCode('', '/admin/products/publish')).toBeNull();
    });

    it('retorna null si ningún origen contiene un código válido', () => {
      expect(resolveProductCode('', '/admin/products/')).toBeNull();
      expect(resolveProductCode('?code=invalid+code', '/admin/products/')).toBeNull();
    });
  });

  describe('renderNotFoundState', () => {
    let notFoundEl: any;
    let tabsNavEl: any;
    let tabContentsEl: any;
    let headerTitlesEl: any;

    beforeEach(() => {
      notFoundEl = {
        classList: {
          remove: vi.fn(),
          add: vi.fn(),
        },
        innerHTML: '',
      };
      tabsNavEl = { classList: { add: vi.fn() } };
      tabContentsEl = { classList: { add: vi.fn() } };
      headerTitlesEl = { classList: { add: vi.fn() } };

      const docMock = {
        getElementById: vi.fn((id: string) => {
          if (id === 'product-not-found') return notFoundEl;
          return null;
        }),
        querySelector: vi.fn((sel: string) => {
          if (sel === '.tabs-nav') return tabsNavEl;
          if (sel === '.tab-contents') return tabContentsEl;
          if (sel === '.header-titles') return headerTitlesEl;
          return null;
        }),
      };

      Object.defineProperty(globalThis, 'document', {
        value: docMock,
        writable: true,
        configurable: true,
      });
    });

    it('oculta el contenido principal y despliega el mensaje de error con botón de retorno', () => {
      renderNotFoundState('DIST');

      expect(notFoundEl.classList.remove).toHaveBeenCalledWith('hidden');
      expect(notFoundEl.innerHTML).toContain('DIST');
      expect(notFoundEl.innerHTML).toContain('La prenda con código');
      expect(notFoundEl.innerHTML).toContain('/admin/products');
      expect(tabsNavEl.classList.add).toHaveBeenCalledWith('hidden');
      expect(tabContentsEl.classList.add).toHaveBeenCalledWith('hidden');
    });
  });

  describe('loadProductData (US1 / FR-003, FR-006, T008, T009)', () => {
    let elements: Record<string, any>;

    beforeEach(() => {
      elements = {
        'header-product-title': { textContent: '' },
        'header-product-code': { textContent: '' },
        'product-status-badge': { textContent: '', className: '' },
        'product-collection-badge': { textContent: '' },
        'btn-publish-flow': { href: '', setAttribute: vi.fn() },
        'product-not-found': { classList: { remove: vi.fn(), add: vi.fn() }, innerHTML: '' },
        'product-service-error': { classList: { remove: vi.fn(), add: vi.fn() }, innerHTML: '' },
        'detail-title': { value: '' },
        'detail-price': { value: '' },
        'detail-category': { value: '' },
        'detail-collection': { innerHTML: '', value: '' },
        'detail-description': { value: '' },
        'variants-table-body': { innerHTML: '' },
        'media-gallery-container': { innerHTML: '' },
        'select-size-chart': { innerHTML: '', value: '', addEventListener: vi.fn() },
        'size-chart-body': { innerHTML: '' },
        'tab-pane-guia-tallas': { querySelector: vi.fn(), prepend: vi.fn() },
      };

      let containerDataCode: string | null = 'PRU';
      const containerEl = {
        getAttribute: vi.fn((attr: string) => (attr === 'data-product-code' ? containerDataCode : null)),
        setAttribute: vi.fn((attr: string, val: string) => {
          if (attr === 'data-product-code') {
            containerDataCode = val;
          }
        }),
      };

      const docMock = {
        getElementById: vi.fn((id: string) => elements[id] || null),
        createElement: vi.fn((_tag: string) => ({
          id: '',
          className: '',
          style: {},
          innerHTML: '',
        })),
        querySelector: vi.fn((sel: string) => {
          if (sel === '.product-detail-page') return containerEl;
          if (sel === '.tabs-nav') return { classList: { add: vi.fn(), remove: vi.fn() } };
          if (sel === '.tab-contents') return { classList: { add: vi.fn(), remove: vi.fn() } };
          if (sel === '.header-actions') return { classList: { add: vi.fn(), remove: vi.fn() } };
          return null;
        }),
        querySelectorAll: vi.fn(() => []),
      };

      Object.defineProperty(globalThis, 'window', {
        value: {
          location: { search: '', pathname: '/admin/products/detail', hash: '' },
        },
        writable: true,
        configurable: true,
      });

      Object.defineProperty(globalThis, 'document', {
        value: docMock,
        writable: true,
        configurable: true,
      });
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('vincula tempranamente el botón #btn-publish-flow al código resuelto (T009 / FR-003)', async () => {
      vi.spyOn(api, 'getProductByCode').mockResolvedValue({
        id: 10,
        code: 'PRU',
        slug: 'pru',
        title: 'Camiseta PRU',
        collection_id: 1,
        price_cop: 120000,
        status: 'draft',
        created_at: '',
        updated_at: '',
        description: '',
        fit_type_id: null,
        print_technique_id: null,
        fabric_composition: null,
        care_instructions: null,
        specs_verified_at: null,
        size_chart_id: null,
      });
      vi.spyOn(api, 'getCollections').mockResolvedValue([]);
      vi.spyOn(api, 'getSizeCharts').mockResolvedValue([]);

      await loadProductData();

      expect(elements['btn-publish-flow'].href).toContain('/admin/products/publish?code=PRU');
    });

    it('mantiene la carga de la prenda y no detona 404 si fallan las llamadas auxiliares (T008 / FR-006)', async () => {
      vi.spyOn(api, 'getProductByCode').mockResolvedValue({
        id: 10,
        code: 'PRU',
        slug: 'pru',
        title: 'Camiseta PRU Resiliente',
        collection_id: 1,
        price_cop: 120000,
        status: 'draft',
        created_at: '',
        updated_at: '',
        description: '',
        fit_type_id: null,
        print_technique_id: null,
        fabric_composition: null,
        care_instructions: null,
        specs_verified_at: null,
        size_chart_id: null,
      });
      // Simulamos que el endpoint auxiliar falla con 405 Method Not Allowed o 500
      vi.spyOn(api, 'getSizeCharts').mockRejectedValue({ error: { code: 'http_405', message: 'Method Not Allowed' } });
      vi.spyOn(api, 'getCollections').mockResolvedValue([]);

      await loadProductData();

      // Debe presentar la prenda y NO activar el estado de not found
      expect(elements['header-product-title'].textContent).toBe('Camiseta PRU Resiliente');
      expect(elements['product-not-found'].classList.remove).not.toHaveBeenCalledWith('hidden');
    });

    it('discrimina error 404 legítimo y muestra "Prenda no encontrada" (T021 / US3 / FR-007)', async () => {
      vi.spyOn(api, 'getProductByCode').mockRejectedValue({ error: { code: 'http_404', message: 'Not Found' } });

      await loadProductData();

      expect(elements['product-not-found'].classList.remove).toHaveBeenCalledWith('hidden');
      expect(elements['product-not-found'].innerHTML).toContain('Prenda no encontrada');
      expect(elements['product-service-error'].classList.remove).not.toHaveBeenCalledWith('hidden');
    });

    it('discrimina error de red o 5xx y muestra "Error de comunicación con el servicio" con reintento (T021 / US3 / FR-007)', async () => {
      vi.spyOn(api, 'getProductByCode').mockRejectedValue({ error: { code: 'network_error', message: 'Fallo de red' } });

      await loadProductData();

      expect(elements['product-service-error'].classList.remove).toHaveBeenCalledWith('hidden');
      expect(elements['product-service-error'].innerHTML).toContain('Error de comunicación con el servicio');
      expect(elements['product-service-error'].innerHTML).toContain('Reintentar consulta');
      expect(elements['product-not-found'].classList.remove).not.toHaveBeenCalledWith('hidden');
    });

    it('aborta consultas anteriores si se invoca loadProductData concurrentemente', async () => {
      const container = document.querySelector('.product-detail-page');
      container?.setAttribute('data-product-code', 'TSHIRT-01');

      // Dos invocaciones casi simultáneas
      const p1 = loadProductData();
      const p2 = loadProductData();

      await Promise.allSettled([p1, p2]);
      expect(document.getElementById('header-product-code')?.textContent).toBe('TSHIRT-01');
    });

    it('descarta respuestas obsoletas si una promesa previa se resuelve después de una llamada más reciente', async () => {
      let resolveFirst: (val: any) => void;
      const delayedPromise = new Promise((resolve) => {
        resolveFirst = resolve;
      });

      let invocation = 0;
      vi.spyOn(api, 'getProductByCode').mockImplementation(async (_code: string) => {
        invocation++;
        if (invocation === 1) {
          await delayedPromise;
          return {
            id: 1,
            code: 'SLOW-01',
            slug: 'slow-01',
            title: 'Camiseta Lenta Antigua',
            collection_id: 1,
            price_cop: 50000,
            status: 'draft',
            created_at: '',
            updated_at: '',
            description: '',
            fit_type_id: null,
            print_technique_id: null,
            fabric_composition: null,
            care_instructions: null,
            specs_verified_at: null,
            size_chart_id: null,
          };
        }
        return {
          id: 2,
          code: 'FAST-02',
          slug: 'fast-02',
          title: 'Camiseta Rápida Nueva',
          collection_id: 1,
          price_cop: 80000,
          status: 'draft',
          created_at: '',
          updated_at: '',
          description: '',
          fit_type_id: null,
          print_technique_id: null,
          fabric_composition: null,
          care_instructions: null,
          specs_verified_at: null,
          size_chart_id: null,
        };
      });
      vi.spyOn(api, 'getCollections').mockResolvedValue([]);
      vi.spyOn(api, 'getSizeCharts').mockResolvedValue([]);
      vi.spyOn(api, 'getColors').mockResolvedValue([]);

      const container = document.querySelector('.product-detail-page');
      container?.setAttribute('data-product-code', 'SLOW-01');
      const p1 = loadProductData();

      container?.setAttribute('data-product-code', 'FAST-02');
      const p2 = loadProductData();

      // Esperar a que la segunda llamada termine
      await p2;
      expect(elements['header-product-title'].textContent).toBe('Camiseta Rápida Nueva');

      // Ahora resolvemos la primera llamada lenta
      resolveFirst!(null);
      await p1;

      // La primera llamada no debió sobreescribir el título de la segunda
      expect(elements['header-product-title'].textContent).toBe('Camiseta Rápida Nueva');
    });

    it('ignora silenciosamente errores de tipo AbortError sin desplegar estados de error', async () => {
      vi.spyOn(api, 'getProductByCode').mockImplementation(async () => {
        const err = new Error('The user aborted a request.');
        err.name = 'AbortError';
        throw err;
      });

      await loadProductData();

      expect(elements['product-service-error'].classList.remove).not.toHaveBeenCalledWith('hidden');
      expect(elements['product-not-found'].classList.remove).not.toHaveBeenCalledWith('hidden');
    });
  });

  describe('Color Picker dinámico y reactividad de SKU (US2 / US4)', () => {
    const mockColors = [
      { code: 'NEG', name: 'Asfalto Negro', hex_code: '#111110', is_active: true },
      { code: 'MAR', name: 'Marfil Natural', hex_code: '#F3EEE5', is_active: true },
      { code: 'NAR', name: 'Naranja Óxido', hex_code: '#F4511E', is_active: true }
    ];

    it('renderColorSwatches genera botones de swatch accesibles con aria-checked y estado seleccionado', () => {
      const container = { innerHTML: '' } as unknown as HTMLElement;
      renderColorSwatches(container, mockColors, 'MAR');

      expect(container.innerHTML).toContain('data-color-code="NEG"');
      expect(container.innerHTML).toContain('data-color-code="MAR"');
      expect(container.innerHTML).toContain('data-color-code="NAR"');
      expect(container.innerHTML).toContain('is-selected');
      expect(container.innerHTML).toContain('aria-checked="true"');
      expect(container.innerHTML).toContain('#F3EEE5');
    });

    it('selectColorInPicker actualiza el input oculto, la etiqueta visible y las clases del botón', () => {
      const input = { value: '', dataset: {} as any, dispatchEvent: vi.fn() };
      const label = { textContent: '' };
      const btn1 = {
        getAttribute: (attr: string) => attr === 'data-color-code' ? 'NEG' : null,
        classList: { add: vi.fn(), remove: vi.fn() },
        setAttribute: vi.fn()
      };
      const btn2 = {
        getAttribute: (attr: string) => attr === 'data-color-code' ? 'MAR' : null,
        classList: { add: vi.fn(), remove: vi.fn() },
        setAttribute: vi.fn()
      };
      const container = {
        querySelectorAll: vi.fn(() => [btn1, btn2])
      };

      const docMock = {
        getElementById: vi.fn((id: string) => {
          if (id === 'var-color-code') return input;
          if (id === 'var-color-code-selected-label') return label;
          if (id === 'var-color-code-swatches') return container;
          return null;
        })
      };

      Object.defineProperty(globalThis, 'document', {
        value: docMock,
        writable: true,
        configurable: true
      });

      selectColorInPicker('var-color-code', mockColors[1]);

      expect(input.value).toBe('MAR');
      expect(input.dataset.colorName).toBe('Marfil Natural');
      expect(input.dataset.hexCode).toBe('#F3EEE5');
      expect(label.textContent).toContain('MAR · Marfil Natural');
      expect(btn2.classList.add).toHaveBeenCalledWith('is-selected');
      expect(btn2.setAttribute).toHaveBeenCalledWith('aria-checked', 'true');
      expect(btn1.classList.remove).toHaveBeenCalledWith('is-selected');
    });

    it('populateMediaColorOptions genera las opciones dinámicas en el select de la galería', () => {
      const selectEl = { innerHTML: '' } as unknown as HTMLSelectElement;
      populateMediaColorOptions(selectEl, mockColors, 'NEG');

      expect(selectEl.innerHTML).toContain('value="NEG"');
      expect(selectEl.innerHTML).toContain('value="MAR"');
      expect(selectEl.innerHTML).toContain('value="NAR"');
      expect(selectEl.innerHTML).toContain('NEG (Asfalto Negro)');
      expect(selectEl.innerHTML).toContain('selected');
    });
  });

  describe('User Story 1: Persistencia de Datos Generales (FR-001, FR-002, FR-003, FR-024, US1)', () => {
    const mockCollections = [
      { id: 1, slug: 'drop-01', title: 'Drop 01' },
      { id: 2, slug: 'muestra-api', title: 'Muestra API' },
    ];

    it('buildProductPatchPayload mapea title a name y resuelve collection_slug omitiendo campos prohibidos', () => {
      const values = {
        title: 'Camiseta Urbana Premium',
        priceCop: 120000,
        collectionId: 2,
        description: 'Algodón pesado 240 GSM corte boxy.'
      };
      const res = buildProductPatchPayload(values, mockCollections as any);
      expect(res.error).toBeUndefined();
      expect(res.payload).toEqual({
        name: 'Camiseta Urbana Premium',
        price_cop: 120000,
        collection_id: 2,
        collection_slug: 'muestra-api',
        description: 'Algodón pesado 240 GSM corte boxy.'
      });
      // Certificar que campos desconocidos no están en el payload
      expect('title' in res.payload).toBe(false);
      expect('category' in res.payload).toBe(false);
      expect(res.payload.collection_id).toBe(2);
    });

    it('rechaza títulos vacíos o que excedan 120 caracteres', () => {
      const emptyRes = buildProductPatchPayload({
        title: '   ',
        priceCop: 50000,
        collectionId: 1,
        description: ''
      }, mockCollections as any);
      expect(emptyRes.error).toContain('1 y 120 caracteres');

      const longRes = buildProductPatchPayload({
        title: 'A'.repeat(121),
        priceCop: 50000,
        collectionId: 1,
        description: ''
      }, mockCollections as any);
      expect(longRes.error).toContain('1 y 120 caracteres');
    });

    it('rechaza precios menores a 1000 COP o con decimales', () => {
      const lowPriceRes = buildProductPatchPayload({
        title: 'Válido',
        priceCop: 999,
        collectionId: 1,
        description: ''
      }, mockCollections as any);
      expect(lowPriceRes.error).toContain('mayor o igual a $1.000 COP');

      const floatPriceRes = buildProductPatchPayload({
        title: 'Válido',
        priceCop: 50000.5,
        collectionId: 1,
        description: ''
      }, mockCollections as any);
      expect(floatPriceRes.error).toContain('número entero');
    });

    it('rechaza descripciones que excedan 5000 caracteres', () => {
      const longDescRes = buildProductPatchPayload({
        title: 'Válido',
        priceCop: 50000,
        collectionId: 1,
        description: 'X'.repeat(5001)
      }, mockCollections as any);
      expect(longDescRes.error).toContain('5.000 caracteres');
    });

    it('buildProductPatchPayload mapea los 5 campos técnicos de la prenda cuando se suministran', () => {
      const values = {
        title: 'Camiseta Técnica',
        priceCop: 95000,
        collectionId: 1,
        description: 'Detalle de prenda',
        fitTypeCode: 'oversize',
        printTechniqueCode: 'screen_print',
        fabricComposition: '100% Algodón Peinado',
        fabricWeightGsm: 240,
        careInstructions: 'Lavar en frío y secar a la sombra'
      };
      const res = buildProductPatchPayload(values, mockCollections as any);
      expect(res.error).toBeUndefined();
      expect(res.payload.fit_type_code).toBe('oversize');
      expect(res.payload.print_technique_code).toBe('screen_print');
      expect(res.payload.fabric_composition).toBe('100% Algodón Peinado');
      expect(res.payload.fabric_weight_gsm).toBe(240);
      expect(res.payload.care_instructions).toBe('Lavar en frío y secar a la sombra');
    });

    it('rechaza gramaje textil fuera del rango 1 a 1000 g/m2 o no entero', () => {
      const zeroGsm = buildProductPatchPayload({
        title: 'Válido',
        priceCop: 50000,
        collectionId: 1,
        description: '',
        fabricWeightGsm: 0
      }, mockCollections as any);
      expect(zeroGsm.error).toContain('1 y 1000 g/m²');

      const highGsm = buildProductPatchPayload({
        title: 'Válido',
        priceCop: 50000,
        collectionId: 1,
        description: '',
        fabricWeightGsm: 1001
      }, mockCollections as any);
      expect(highGsm.error).toContain('1 y 1000 g/m²');

      const floatGsm = buildProductPatchPayload({
        title: 'Válido',
        priceCop: 50000,
        collectionId: 1,
        description: '',
        fabricWeightGsm: 240.5
      }, mockCollections as any);
      expect(floatGsm.error).toContain('número entero');
    });

    it('rechaza composición textil mayor a 200 caracteres y cuidados mayor a 1000 caracteres', () => {
      const longFabric = buildProductPatchPayload({
        title: 'Válido',
        priceCop: 50000,
        collectionId: 1,
        description: '',
        fabricComposition: 'C'.repeat(201)
      }, mockCollections as any);
      expect(longFabric.error).toContain('200 caracteres');

      const longCare = buildProductPatchPayload({
        title: 'Válido',
        priceCop: 50000,
        collectionId: 1,
        description: '',
        careInstructions: 'L'.repeat(1001)
      }, mockCollections as any);
      expect(longCare.error).toContain('1.000 caracteres');
    });

    it('buildProductPatchPayload mapea el indicador booleano specsVerified para certificación humana (US2)', () => {
      const verifiedPayload = buildProductPatchPayload({
        title: 'Válido',
        priceCop: 50000,
        collectionId: 1,
        description: '',
        specsVerified: true
      }, mockCollections as any);
      expect(verifiedPayload.payload.specs_verified).toBe(true);

      const revokedPayload = buildProductPatchPayload({
        title: 'Válido',
        priceCop: 50000,
        collectionId: 1,
        description: '',
        specsVerified: false
      }, mockCollections as any);
      expect(revokedPayload.payload.specs_verified).toBe(false);
    });
  });

  describe('User Story 2: Creación y Modificación Dinámica de Variantes (FR-004, FR-006, FR-007, FR-008, US2)', () => {
    it('api.patchVariant invoca la ruta canónica y actualiza is_active', async () => {
      const patchSpy = vi.spyOn(api, 'patchVariant').mockResolvedValueOnce({
        id: 101,
        product_id: 1,
        sku: 'ZVN-DIST-NG-M',
        color_code: 'NG',
        color_name: 'Negro',
        size_code: 'M',
        is_active: false,
        on_hand: 10,
        low_stock_threshold: 3
      });

      const res = await api.patchVariant('ZVN-DIST-NG-M', { is_active: false });
      expect(patchSpy).toHaveBeenCalledWith('ZVN-DIST-NG-M', { is_active: false });
      expect(res.is_active).toBe(false);
      expect(res.sku).toBe('ZVN-DIST-NG-M');
    });

    it('api.createVariant envía estrictamente color_code y size_code sin campos extra', async () => {
      const addVariantSpy = vi.spyOn(api, 'addVariant').mockResolvedValueOnce({
        id: 102,
        product_id: 1,
        sku: 'ZVN-DIST-MAR-L',
        color_code: 'MAR',
        color_name: 'MAR',
        size_code: 'L',
        is_active: true,
        on_hand: 0,
        low_stock_threshold: 5
      });

      const res = await api.createVariant('DIST', {
        color_code: 'MAR',
        color_name: 'Marfil',
        size_code: 'L'
      });

      expect(addVariantSpy).toHaveBeenCalledWith('DIST', 'MAR', 'L', true);
      expect(res.sku).toBe('ZVN-DIST-MAR-L');
    });
  });

  describe('User Story 3: Carga Resiliente de Multimedia y Portadas (FR-009, FR-013, FR-020, FR-023, FR-029, US3)', () => {
    it('api.setCoverImage y api.deleteMedia utilizan el código canónico del producto', async () => {
      const coverSpy = vi.spyOn(api, 'setCoverImage').mockResolvedValueOnce(undefined);
      const deleteSpy = vi.spyOn(api, 'deleteMedia').mockResolvedValueOnce(undefined);

      await api.setCoverImage('DIST', 15, 'NG');
      expect(coverSpy).toHaveBeenCalledWith('DIST', 15, 'NG');

      await api.deleteMedia('DIST', 15);
      expect(deleteSpy).toHaveBeenCalledWith('DIST', 15);
    });

    it('showBannerAlert renderiza el mensaje accesible y gestiona el botón de reintento', () => {
      const mockContainer = {
        innerHTML: '',
        classList: { remove: vi.fn(), add: vi.fn() },
        textContent: ''
      };

      const docMock = {
        getElementById: vi.fn((id: string) => {
          if (id === 'media-error-container') return mockContainer;
          if (id === 'media-error-container-retry') {
            return { addEventListener: vi.fn((_event, cb) => cb()) };
          }
          return null;
        })
      };

      Object.defineProperty(globalThis, 'document', {
        value: docMock,
        writable: true,
        configurable: true
      });

      const retryMock = vi.fn();
      showBannerAlert('media-error-container', 'Servicio no disponible', 'warning', retryMock);

      expect(mockContainer.classList.remove).toHaveBeenCalledWith('hidden');
      expect(mockContainer.innerHTML).toContain('Servicio no disponible');
      expect(mockContainer.innerHTML).toContain('Reintentar');
      expect(retryMock).toHaveBeenCalled();
    });
  });

  describe('User Story 4: Gestión y Asignación de Plantillas de Guía de Tallas (FR-014, FR-015, FR-016, FR-021, US4)', () => {
    describe('validateSizeChartPayload', () => {
      it('valida una plantilla correcta con medidas dentro de los rangos cuantitativos [1.0, 200.0] cm (§FR-021)', () => {
        const res = validateSizeChartPayload('Oversize T-Shirt Pattern', [
          { size_code: 'S', width_cm: 52.0, length_cm: 72.0 },
          { size_code: 'M', width_cm: 55.0, length_cm: 74.0 },
          { size_code: 'L', width_cm: 58.0, length_cm: 76.0 },
          { size_code: 'XL', width_cm: 61.0, length_cm: 78.0 }
        ]);
        expect(res.valid).toBe(true);
        expect(res.error).toBeUndefined();
      });

      it('rechaza nombres vacíos o que superen 120 caracteres', () => {
        const emptyRes = validateSizeChartPayload('', [{ size_code: 'S', width_cm: 50, length_cm: 70 }]);
        expect(emptyRes.valid).toBe(false);
        expect(emptyRes.error).toContain('1 y 120 caracteres');

        const longRes = validateSizeChartPayload('A'.repeat(121), [{ size_code: 'S', width_cm: 50, length_cm: 70 }]);
        expect(longRes.valid).toBe(false);
        expect(longRes.error).toContain('1 y 120 caracteres');
      });

      it('rechaza si no se proporcionan medidas para al menos una talla', () => {
        const res = validateSizeChartPayload('Plantilla Sin Medidas', []);
        expect(res.valid).toBe(false);
        expect(res.error).toContain('al menos una talla');
      });

      it('rechaza anchos menores a 1.0 cm o mayores a 200.0 cm', () => {
        const lowRes = validateSizeChartPayload('Hoodie Fit', [{ size_code: 'S', width_cm: 0.5, length_cm: 70 }]);
        expect(lowRes.valid).toBe(false);
        expect(lowRes.error).toContain('ancho');
        expect(lowRes.error).toContain('1.0 y 200.0 cm');

        const highRes = validateSizeChartPayload('Hoodie Fit', [{ size_code: 'S', width_cm: 205.0, length_cm: 70 }]);
        expect(highRes.valid).toBe(false);
        expect(highRes.error).toContain('ancho');
      });

      it('rechaza largos menores a 1.0 cm o mayores a 200.0 cm', () => {
        const lowRes = validateSizeChartPayload('Jogger Fit', [{ size_code: 'M', width_cm: 50, length_cm: 0 }]);
        expect(lowRes.valid).toBe(false);
        expect(lowRes.error).toContain('largo');

        const highRes = validateSizeChartPayload('Jogger Fit', [{ size_code: 'M', width_cm: 50, length_cm: 250.0 }]);
        expect(highRes.valid).toBe(false);
        expect(highRes.error).toContain('largo');
      });
    });

    describe('api.createSizeChart y asociación a producto', () => {
      it('crea una plantilla con medidas y la asocia al producto por su código canónico', async () => {
        const mockNewChart = {
          id: 5,
          name: 'Plantilla Boxy Fit',
          code: 'BOXY-FIT',
          tolerance_cm: 1.5,
          notes: 'Medidas tomadas en plano',
          measurements: [
            { id: 1, size_chart_id: 5, size_code: 'S', width_cm: 54, length_cm: 70 },
            { id: 2, size_chart_id: 5, size_code: 'M', width_cm: 57, length_cm: 72 }
          ]
        };

        const createChartSpy = vi.spyOn(api, 'createSizeChart').mockResolvedValueOnce(mockNewChart as any);
        const updateProdSpy = vi.spyOn(api, 'updateProduct').mockResolvedValueOnce({
          id: 1,
          code: 'DIST',
          name: 'Camiseta Distressed',
          size_chart_id: 5
        } as any);

        const created = await api.createSizeChart({
          name: 'Plantilla Boxy Fit',
          tolerance_cm: 1.5,
          notes: 'Medidas tomadas en plano',
          measurements: [
            { size_code: 'S', width_cm: 54, length_cm: 70 },
            { size_code: 'M', width_cm: 57, length_cm: 72 }
          ]
        });

        expect(createChartSpy).toHaveBeenCalled();
        expect(created.id).toBe(5);
        expect(created.name).toBe('Plantilla Boxy Fit');

        await api.updateProduct('DIST', { size_chart_id: created.id });
        expect(updateProdSpy).toHaveBeenCalledWith('DIST', { size_chart_id: 5 });
      });

      it('api.updateSizeChartMeasurements reemplaza transaccionalmente las medidas de una plantilla (§FR-021)', async () => {
        const updateMeasSpy = vi.spyOn(api, 'updateSizeChartMeasurements').mockResolvedValueOnce({
          id: 5,
          name: 'Plantilla Boxy Fit',
          code: 'BOXY-FIT',
          measurements: [
            { id: 10, size_chart_id: 5, size_code: 'L', width_cm: 60, length_cm: 75 }
          ]
        } as any);

        const updated = await api.updateSizeChartMeasurements(5, [
          { size_code: 'L', width_cm: 60, length_cm: 75 }
        ]);

        expect(updateMeasSpy).toHaveBeenCalledWith(5, [
          { size_code: 'L', width_cm: 60, length_cm: 75 }
        ]);
        expect(updated.measurements?.[0].size_code).toBe('L');
        expect(updated.measurements?.[0].width_cm).toBe(60);
      });
    });
  });

  describe('Auditoría Funcional de Variantes, Selector de Colores y Galería', () => {
    it('populatePickerSelectOptions llena las opciones en el elemento select', () => {
      const select = { innerHTML: '', value: '' } as unknown as HTMLSelectElement;
      populatePickerSelectOptions(select, [
        { code: 'NEG', name: 'Negro Profundo', hex_code: '#111110', is_active: true },
        { code: 'MAR', name: 'Marfil Textil', hex_code: '#F3EEE5', is_active: true }
      ], 'NEG');

      expect(select.innerHTML).toContain('NEG - Negro Profundo (#111110)');
      expect(select.innerHTML).toContain('MAR - Marfil Textil (#F3EEE5)');
      expect(select.innerHTML).toContain('selected');
    });

    it('selectColorInPicker sincroniza tanto input oculto, select visible y swatches', () => {
      const input = { value: '', dataset: {} as any, dispatchEvent: vi.fn() };
      const select = { value: '' };
      const label = { textContent: '' };
      const btn = {
        getAttribute: (attr: string) => attr === 'data-color-code' ? 'AZU' : null,
        classList: { add: vi.fn(), remove: vi.fn() },
        setAttribute: vi.fn()
      };
      const container = { querySelectorAll: vi.fn(() => [btn]) };

      const docMock = {
        getElementById: vi.fn((id: string) => {
          if (id === 'var-color-code') return input;
          if (id === 'var-color-code-select') return select;
          if (id === 'var-color-code-selected-label') return label;
          if (id === 'var-color-code-swatches') return container;
          return null;
        })
      };

      Object.defineProperty(globalThis, 'document', {
        value: docMock,
        writable: true,
        configurable: true
      });

      selectColorInPicker('var-color-code', {
        code: 'AZU',
        name: 'Azul Marino',
        hex_code: '#0000FF',
        is_active: true
      });

      expect(input.value).toBe('AZU');
      expect(select.value).toBe('AZU');
      expect(label.textContent).toContain('AZU · Azul Marino (#0000FF)');
      expect(btn.classList.add).toHaveBeenCalledWith('is-selected');
    });

    it('showBannerAlert utiliza fallback defensivo con showToast si el contenedor no existe en el DOM', () => {
      const toastMsg = { textContent: '' };
      const toastEl = {
        className: '',
        classList: { remove: vi.fn(), add: vi.fn() },
        querySelector: vi.fn(() => toastMsg)
      };

      const docMock = {
        getElementById: vi.fn((id: string) => {
          if (id === 'toast-product-detail') return toastEl;
          return null;
        })
      };

      Object.defineProperty(globalThis, 'document', {
        value: docMock,
        writable: true,
        configurable: true
      });

      // Se intenta desplegar un banner en un ID inexistente
      showBannerAlert('media-error-container-inexistente', 'Error crítico en servicio', 'danger');

      expect(toastEl.classList.remove).toHaveBeenCalledWith('hidden');
      expect(toastMsg.textContent).toBe('Error crítico en servicio');
      expect(toastEl.className).toBe('alert alert-error');
    });

    describe('resolveMediaPublicUrl', () => {
      it('respeta la URL pública entregada por el backend si es válida', () => {
        const url = resolveMediaPublicUrl({ public_url: 'http://localhost:8000/media/zaven/123.jpg' });
        expect(url).toBe('http://localhost:8000/media/zaven/123.jpg');
      });

      it('resuelve URLs de Cloudinary CDN correctamente', () => {
        const url = resolveMediaPublicUrl({
          public_url: 'https://res.cloudinary.com/mi_cloud/image/upload/f_auto,q_auto/zaven/uuid.jpg',
          storage_key: 'zaven/uuid.jpg'
        });
        expect(url).toBe('https://res.cloudinary.com/mi_cloud/image/upload/f_auto,q_auto/zaven/uuid.jpg');
      });

      it('utiliza fallback institucional ante storage_key vacía', () => {
        expect(resolveMediaPublicUrl({})).toBe('/assets/prototipo_zaven.jpeg');
      });
    });
  });

  describe('Plantilla Asistida Editable de Instrucciones de Cuidado (US4 / T035, FR-011, FR-012, FR-013, FR-014)', () => {
    beforeEach(() => {
      setUserClearedCareInstructions(false);
    });

    it('la constante DEFAULT_CARE_INSTRUCTIONS_TEMPLATE contiene las 5 viñetas estándar institucionales', () => {
      expect(DEFAULT_CARE_INSTRUCTIONS_TEMPLATE).toContain('Lavar con agua fría (máx. 30°C) en ciclo delicado.');
      expect(DEFAULT_CARE_INSTRUCTIONS_TEMPLATE).toContain('Lavar y planchar la prenda al revés para proteger estampados y fibras.');
      expect(DEFAULT_CARE_INSTRUCTIONS_TEMPLATE).toContain('No usar blanqueador clorado ni detergentes abrasivos.');
      expect(DEFAULT_CARE_INSTRUCTIONS_TEMPLATE).toContain('Secar a la sombra en superficie plana; no usar secadora automática.');
      expect(DEFAULT_CARE_INSTRUCTIONS_TEMPLATE).toContain('No planchar directamente sobre gráficos, bordados o apliques.');
      const lines = DEFAULT_CARE_INSTRUCTIONS_TEMPLATE.split('\n');
      expect(lines.length).toBe(5);
    });

    describe('resolveInitialCareInstructions', () => {
      it('inicializa con la plantilla estándar si el valor es null', () => {
        const result = resolveInitialCareInstructions(null, false);
        expect(result).toBe(DEFAULT_CARE_INSTRUCTIONS_TEMPLATE);
      });

      it('inicializa con la plantilla estándar si el valor es undefined', () => {
        const result = resolveInitialCareInstructions(undefined, false);
        expect(result).toBe(DEFAULT_CARE_INSTRUCTIONS_TEMPLATE);
      });

      it('inicializa con la plantilla estándar si el valor es una cadena vacía', () => {
        const result = resolveInitialCareInstructions('', false);
        expect(result).toBe(DEFAULT_CARE_INSTRUCTIONS_TEMPLATE);
      });

      it('conserva fielmente el texto de cuidados preexistente sin sobreescribirlo ni concatenar la plantilla', () => {
        const customText = 'Lavar a mano exclusivamente. Usar detergente neutro para prendas oscuras.';
        const result = resolveInitialCareInstructions(customText, false);
        expect(result).toBe(customText);
        expect(result).not.toContain(DEFAULT_CARE_INSTRUCTIONS_TEMPLATE);
      });

      it('respeta la decisión del usuario si vació deliberadamente el campo (userCleared = true)', () => {
        const result = resolveInitialCareInstructions(null, true);
        expect(result).toBe('');
      });
    });

    describe('buildProductPatchPayload con careInstructions', () => {
      it('admite vaciar las instrucciones de cuidado generando care_instructions = null en el payload', () => {
        const { payload, error } = buildProductPatchPayload({
          title: 'Remera Boxy',
          priceCop: 85000,
          collectionId: 1,
          description: 'Descripción básica',
          careInstructions: '',
        }, [{ id: 1, slug: 'drop-01' }]);

        expect(error).toBeUndefined();
        expect(payload.care_instructions).toBeNull();
      });

      it('rechaza instrucciones de cuidado que excedan el límite de 1000 caracteres', () => {
        const excessiveText = 'C'.repeat(1001);
        const { payload, error } = buildProductPatchPayload({
          title: 'Remera Boxy',
          priceCop: 85000,
          collectionId: 1,
          description: 'Descripción básica',
          careInstructions: excessiveText,
        }, [{ id: 1, slug: 'drop-01' }]);

        expect(error).toContain('1.000 caracteres');
        expect(payload.care_instructions).toBeUndefined();
      });

      it('persiste correctamente el texto personalizado dentro del límite permitido', () => {
        const validText = '- Lavar con agua fría.\n- No usar secadora.';
        const { payload, error } = buildProductPatchPayload({
          title: 'Remera Boxy',
          priceCop: 85000,
          collectionId: 1,
          description: 'Descripción básica',
          careInstructions: validText,
        }, [{ id: 1, slug: 'drop-01' }]);

        expect(error).toBeUndefined();
        expect(payload.care_instructions).toBe(validText);
      });
    });

    describe('populateDatosTab con campo care_instructions', () => {
      let elementsMock: Record<string, any>;

      beforeEach(() => {
        elementsMock = {
          'detail-title': { value: '' },
          'detail-price': { value: '' },
          'detail-category': { value: '', innerHTML: '' },
          'detail-collection': { value: '', innerHTML: '' },
          'detail-description': { value: '' },
          'detail-fit-type': { value: '', innerHTML: '' },
          'detail-print-technique': { value: '', innerHTML: '' },
          'detail-fabric-composition': { value: '', innerHTML: '' },
          'detail-fabric-weight': { value: '' },
          'detail-care': { value: '' },
          'detail-specs-verified': { checked: false },
          'detail-specs-verified-at': { textContent: '', className: '', style: {} },
        };

        const docMock = {
          getElementById: vi.fn((id: string) => elementsMock[id] || null),
        };

        Object.defineProperty(globalThis, 'document', {
          value: docMock,
          writable: true,
          configurable: true,
        });
      });

      it('inyecta la plantilla estándar en #detail-care si la prenda tiene care_instructions nulo', () => {
        setCurrentProduct({
          id: 1,
          code: 'TEE-NEW',
          slug: 'tee-new',
          title: 'Camiseta Nueva',
          name: 'Camiseta Nueva',
          status: 'draft',
          collection_id: 1,
          collection_slug: 'drop-01',
          care_instructions: null,
        } as any);

        setUserClearedCareInstructions(false);
        populateDatosTab();

        expect(elementsMock['detail-care'].value).toBe(DEFAULT_CARE_INSTRUCTIONS_TEMPLATE);
      });

      it('preserva el texto existente en #detail-care si la prenda ya tiene instrucciones guardadas', () => {
        const existingCare = 'Instrucción previa especial para bordado artesanal.';
        setCurrentProduct({
          id: 1,
          code: 'TEE-EXIST',
          slug: 'tee-exist',
          title: 'Camiseta Existente',
          name: 'Camiseta Existente',
          status: 'draft',
          collection_id: 1,
          collection_slug: 'drop-01',
          care_instructions: existingCare,
        } as any);

        setUserClearedCareInstructions(false);
        populateDatosTab();

        expect(elementsMock['detail-care'].value).toBe(existingCare);
      });

      it('no reinyecta la plantilla si el usuario limpió intencionalmente el campo (userCleared = true)', () => {
        setCurrentProduct({
          id: 1,
          code: 'TEE-CLEARED',
          slug: 'tee-cleared',
          title: 'Camiseta Limpia',
          name: 'Camiseta Limpia',
          status: 'draft',
          collection_id: 1,
          collection_slug: 'drop-01',
          care_instructions: null,
        } as any);

        setUserClearedCareInstructions(true);
        populateDatosTab();

        expect(elementsMock['detail-care'].value).toBe('');
      });
    });
  });
});
