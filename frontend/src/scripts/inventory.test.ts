import { describe, it, expect, beforeEach, vi } from 'vitest';
import { api } from '../lib/api';
import { loadInventory, resolveInventoryErrorMessage } from './inventory';

describe('Resiliencia de interfaz de inventario (/admin/inventory) (US4 / FR-007)', () => {
  let elements: Record<string, any> = {};

  beforeEach(() => {
    vi.restoreAllMocks();

    const classListMock = (classes: Set<string>) => ({
      add: (c: string) => classes.add(c),
      remove: (c: string) => classes.delete(c),
      contains: (c: string) => classes.has(c)
    });

    const errorClasses = new Set<string>(['hidden']);
    const errorSpan = { textContent: '' };

    elements['inventory-error'] = {
      classList: classListMock(errorClasses),
      querySelector: vi.fn((sel: string) => {
        if (sel.includes('span')) return errorSpan;
        return null;
      })
    };

    elements['btn-retry-inventory'] = {
      disabled: false,
      textContent: 'Reintentar',
      addEventListener: vi.fn()
    };

    elements['input-search-sku'] = {
      value: '',
      addEventListener: vi.fn()
    };

    elements['inventory-levels-body'] = { innerHTML: '' };
    elements['inventory-movements-body'] = { innerHTML: '' };

    // Mock document
    Object.defineProperty(globalThis, 'document', {
      value: {
        getElementById: vi.fn((id: string) => elements[id] || null),
        querySelectorAll: vi.fn(() => []),
        addEventListener: vi.fn()
      },
      writable: true,
      configurable: true
    });
  });

  describe('T023: Discriminación de errores (HTTP 503 vs Error de Red)', () => {
    it('genera el mensaje correspondiente ante HTTP 503 (modo degradado / busy)', () => {
      const err503 = { error: { code: 'busy', message: 'El servicio está ocupado; reintente.' } };
      const msg = resolveInventoryErrorMessage(err503);
      expect(msg).toBe(
        'Base de datos temporalmente no disponible. El servicio está en modo degradado; reintente en unos instantes.'
      );

      const errHttp503 = { error: { code: 'http_503', message: 'Service Unavailable' } };
      expect(resolveInventoryErrorMessage(errHttp503)).toBe(
        'Base de datos temporalmente no disponible. El servicio está en modo degradado; reintente en unos instantes.'
      );
    });

    it('genera el mensaje de error de red ante fallos de conexión o caídas del servidor', () => {
      const errNet = { error: { code: 'network_error', message: 'Failed to fetch' } };
      const msg = resolveInventoryErrorMessage(errNet);
      expect(msg).toBe('Error de red: no fue posible comunicarse con el servidor.');
    });

    it('despliega el banner y actualiza el texto según el tipo de fallo al invocar loadInventory()', async () => {
      vi.spyOn(api, 'getInventoryLevels').mockRejectedValue({
        error: { code: 'busy', message: 'DB timeout' }
      });
      vi.spyOn(api, 'getMovements').mockResolvedValue([]);

      await loadInventory();

      const banner = elements['inventory-error'];
      expect(banner.classList.contains('hidden')).toBe(false);
      const span = banner.querySelector('span');
      expect(span.textContent).toBe(
        'Base de datos temporalmente no disponible. El servicio está en modo degradado; reintente en unos instantes.'
      );
    });
  });

  describe('T024: Estado interactivo del botón Reintentar', () => {
    it('deshabilita el botón con texto "Sincronizando..." durante la petición y lo restaura al finalizar', async () => {
      let resolveLevels: (val: any) => void;
      const levelsPromise = new Promise(resolve => { resolveLevels = resolve; });

      vi.spyOn(api, 'getInventoryLevels').mockReturnValue(levelsPromise as any);
      vi.spyOn(api, 'getMovements').mockResolvedValue([]);

      const btn = elements['btn-retry-inventory'];

      const invocation = loadInventory();

      // Durante la ejecución en vuelo:
      expect(btn.disabled).toBe(true);
      expect(btn.textContent).toBe('Sincronizando...');

      // Resolver la petición
      resolveLevels!([]);
      await invocation;

      // Tras finalizar:
      expect(btn.disabled).toBe(false);
      expect(btn.textContent).toBe('Reintentar');
    });
  });

  describe('T025: Preservación de búsqueda de SKU tras sincronización', () => {
    it('preserva el valor del filtro #input-search-sku y re-filtra las variantes cargadas', async () => {
      elements['input-search-sku'].value = 'TEE02';

      const mockLevels = [
        { variant_id: 1, sku: 'ZVN-DRP01-TEE01-NEG-S', product_title: 'Camiseta 01', on_hand: 5, low_stock_threshold: 2 },
        { variant_id: 2, sku: 'ZVN-DRP01-TEE02-NEG-M', product_title: 'Camiseta 02', on_hand: 3, low_stock_threshold: 2 },
      ];

      vi.spyOn(api, 'getInventoryLevels').mockResolvedValue(mockLevels as any);
      vi.spyOn(api, 'getMovements').mockResolvedValue([]);

      await loadInventory();

      // El body solo debe renderizar la variante coincidente con 'TEE02'
      const tbody = elements['inventory-levels-body'];
      expect(tbody.innerHTML).toContain('ZVN-DRP01-TEE02-NEG-M');
      expect(tbody.innerHTML).not.toContain('ZVN-DRP01-TEE01-NEG-S');
      expect(elements['input-search-sku'].value).toBe('TEE02');
    });
  });

  describe('US2 / T013: Validación y proyección de movimientos de inventario', () => {
    it('rechaza una variación de unidades igual a 0 con el mensaje exacto de error', async () => {
      const { validateMovementInput } = await import('./inventory');
      const res = validateMovementInput(0, 10, 'restock');
      expect(res.valid).toBe(false);
      expect(res.error).toBe('La variación de unidades no puede ser igual a 0.');
    });

    it('bloquea bajas que resulten en saldo negativo con mensaje de existencias insuficientes', async () => {
      const { validateMovementInput } = await import('./inventory');
      const res = validateMovementInput(-15, 10, 'write_off');
      expect(res.valid).toBe(false);
      expect(res.error).toBe('Rechazado: La baja solicitada excede las existencias físicas en bodega.');
    });

    it('rechaza envíos sin motivo contable seleccionado', async () => {
      const { validateMovementInput } = await import('./inventory');
      const res = validateMovementInput(5, 10, '');
      expect(res.valid).toBe(false);
      expect(res.error).toBe('Debe seleccionar un motivo contable justificado.');
    });

    it('aprueba movimientos válidos de entrada o salida con saldo proyectado >= 0', async () => {
      const { validateMovementInput } = await import('./inventory');
      expect(validateMovementInput(10, 5, 'restock').valid).toBe(true);
      expect(validateMovementInput(-5, 5, 'write_off').valid).toBe(true);
      expect(validateMovementInput(-2, 10, 'adjustment').valid).toBe(true);
    });

    it('calcula la proyección de saldo reactivo correctamente', async () => {
      const { calculateProjectedStock } = await import('./inventory');
      expect(calculateProjectedStock(10, 5)).toBe(15);
      expect(calculateProjectedStock(10, -4)).toBe(6);
      expect(calculateProjectedStock(5, -5)).toBe(0);
      expect(calculateProjectedStock(5, -6)).toBe(-1);
    });
  });

  describe('Pruebas funcionales obligatorias: Flujo unificado de movimientos (Pruebas 1, 2 y 3)', () => {
    let listeners: Record<string, Record<string, Array<(e: any) => any>>> = {};
    let docListeners: Record<string, Array<(e: any) => any>> = {};

    function setupFullInventoryDom() {
      listeners = {};
      docListeners = {};

      const makeClassList = (initial: string[] = []) => {
        const set = new Set<string>(initial);
        return {
          add: (...cls: string[]) => cls.forEach(c => set.add(c)),
          remove: (...cls: string[]) => cls.forEach(c => set.delete(c)),
          contains: (c: string) => set.has(c),
        };
      };

      const registerEl = (id: string, props: Record<string, any> = {}, initialClasses: string[] = []) => {
        listeners[id] = {};
        const el: Record<string, any> = {
          id,
          value: '',
          textContent: '',
          innerHTML: '',
          disabled: false,
          classList: makeClassList(initialClasses),
          addEventListener: vi.fn((evt: string, cb: (e: any) => any) => {
            listeners[id][evt] = listeners[id][evt] || [];
            listeners[id][evt].push(cb);
          }),
          removeEventListener: vi.fn((evt: string, cb: (e: any) => any) => {
            if (listeners[id][evt]) {
              listeners[id][evt] = listeners[id][evt].filter(fn => fn !== cb);
            }
          }),
          getAttribute: vi.fn((attr: string) => el[attr] ?? null),
          setAttribute: vi.fn((attr: string, val: string) => { el[attr] = val; }),
          querySelector: vi.fn(() => null),
          querySelectorAll: vi.fn(() => []),
          ...props,
        };
        elements[id] = el;
        return el;
      };

      registerEl('inventory-error', {}, ['hidden']);
      registerEl('btn-retry-inventory', { textContent: 'Reintentar' });
      registerEl('input-search-sku', { value: '' });
      registerEl('inventory-levels-body');
      registerEl('inventory-movements-body');
      registerEl('inventory-levels-pagination');
      registerEl('inventory-movements-pagination');

      registerEl('modal-movement', {
        open: false,
        showModal: vi.fn(function (this: any) { this.open = true; }),
        close: vi.fn(function (this: any) {
          this.open = false;
          (listeners['modal-movement']?.['close'] || []).forEach(cb => cb({ target: this }));
        }),
      });

      registerEl('form-movement', {
        reset: vi.fn(() => {
          elements['mov-delta'].value = '';
          elements['mov-reason'].value = '';
          elements['mov-notes'].value = '';
          elements['mov-variant-select'].value = '';
        }),
      });

      registerEl('mov-variant-id', { value: '' });
      registerEl('mov-variant-select-group', {}, ['hidden']);
      registerEl('mov-variant-select', { value: '' });
      registerEl('mov-sku-display', { textContent: '--' });
      registerEl('mov-title-display', { textContent: '--' });
      registerEl('mov-current-stock-display', { textContent: '-- un.' });
      registerEl('mov-delta', { value: '' });
      registerEl('mov-projected-stock', { textContent: '-- un.' });
      registerEl('mov-reason', { value: '' });
      registerEl('mov-notes', { value: '' });
      registerEl('modal-movement-error', { textContent: '' }, ['hidden']);
      registerEl('btn-cancel-movement');
      registerEl('btn-submit-movement', { textContent: 'Registrar en Libro Mayor' });
      registerEl('toast-inventory', {}, ['hidden']);

      Object.defineProperty(globalThis, 'document', {
        value: {
          getElementById: vi.fn((id: string) => elements[id] || null),
          querySelector: vi.fn(() => null),
          querySelectorAll: vi.fn(() => []),
          addEventListener: vi.fn((evt: string, cb: (e: any) => any) => {
            docListeners[evt] = docListeners[evt] || [];
            docListeners[evt].push(cb);
          }),
          removeEventListener: vi.fn((evt: string, cb: (e: any) => any) => {
            if (docListeners[evt]) {
              docListeners[evt] = docListeners[evt].filter(fn => fn !== cb);
            }
          }),
        },
        writable: true,
        configurable: true,
      });
    }

    it('Prueba 1: Registro desde el botón general (+ MOVIMIENTO esquina superior derecha) carga variantes, permite seleccionar y registra el movimiento', async () => {
      setupFullInventoryDom();
      const { init, getAllLevels } = await import('./inventory');

      // Simular respuesta del backend con product_name y variant_id (caso real de PostgreSQL ZVN-DIST-MAR-M)
      const backendLevels = [
        {
          variant_id: 26,
          sku: 'ZVN-DIST-MAR-M',
          product_code: 'DIST',
          product_name: 'DISTORSIÓN OVERSIZE',
          color_code: 'MAR',
          size_code: 'M',
          on_hand: 25,
          low_stock_threshold: 5,
          is_low_stock: false,
          availability_status: 'available' as const,
        },
        {
          variant_id: 14,
          sku: 'ZVN-DIST-NEG-M',
          product_code: 'DIST',
          product_name: 'DISTORSIÓN OVERSIZE',
          color_code: 'NEG',
          size_code: 'M',
          on_hand: 10,
          low_stock_threshold: 5,
          is_low_stock: false,
          availability_status: 'available' as const,
        },
      ];

      vi.spyOn(api, 'getInventoryLevels').mockResolvedValue(backendLevels as any);
      vi.spyOn(api, 'getMovements').mockResolvedValue([]);
      const createMovSpy = vi.spyOn(api, 'createMovement').mockResolvedValue({
        movement: {
          id: 101,
          variant_id: 26,
          sku: 'ZVN-DIST-MAR-M',
          quantity_delta: 10,
          reason: 'initial_stock',
          notes: 'prueba',
          created_by: 'admin@zaven.co',
          created_at: new Date().toISOString(),
        },
        new_on_hand: 35,
      });

      init();
      await new Promise(r => setTimeout(r, 10));
      expect(getAllLevels()).toHaveLength(2);

      // 1. Clic en + MOVIMIENTO general
      const headerClickTarget = {
        closest: (sel: string) => (sel === '#btn-open-create-movement' ? {} : null),
      };
      docListeners['click'].forEach(cb => cb({ target: headerClickTarget }));

      expect(elements['modal-movement'].showModal).toHaveBeenCalled();
      expect(elements['mov-variant-select-group'].classList.contains('hidden')).toBe(false);
      expect(elements['mov-variant-select'].innerHTML).toContain('value="26"');
      expect(elements['mov-variant-select'].innerHTML).toContain('ZVN-DIST-MAR-M');
      expect(elements['mov-variant-select'].innerHTML).toContain('DISTORSIÓN OVERSIZE');
      expect(elements['mov-variant-select'].innerHTML).toContain('MAR / M');

      // 2. Diligenciar campos ANTES de seleccionar la variante (reproduciendo orden exacto del reporte)
      elements['mov-delta'].value = '10';
      (listeners['mov-delta']['input'] || []).forEach(cb => cb({ target: elements['mov-delta'] }));
      elements['mov-reason'].value = 'initial_stock';
      elements['mov-notes'].value = 'prueba';

      // 3. Seleccionar la variante 26 en el selector desplegable
      elements['mov-variant-select'].value = '26';
      (listeners['mov-variant-select']['change'] || []).forEach(cb => cb({ target: elements['mov-variant-select'] }));

      expect(elements['mov-variant-id'].value).toBe('26');
      expect(elements['mov-sku-display'].textContent).toBe('ZVN-DIST-MAR-M');
      expect(elements['mov-title-display'].textContent).toContain('DISTORSIÓN OVERSIZE');
      expect(elements['mov-title-display'].textContent).toContain('MAR / M');
      expect(elements['mov-current-stock-display'].textContent).toBe('25 un.');
      expect(elements['mov-projected-stock'].textContent).toBe('35 un.');

      // 4. Registrar el movimiento
      for (const cb of listeners['form-movement']['submit'] || []) {
        await cb({ preventDefault: vi.fn() });
      }

      expect(createMovSpy).toHaveBeenCalledWith({
        variant_id: 26,
        quantity_delta: 10,
        reason: 'initial_stock',
        notes: 'prueba',
      });
      expect(elements['modal-movement'].close).toHaveBeenCalled();
    });

    it('Prueba 2: Registro desde la tabla de existencias (.btn-open-mov) abre el modal con la variante precargada y registra el movimiento', async () => {
      setupFullInventoryDom();
      const { init } = await import('./inventory');

      const backendLevels = [
        {
          variant_id: 26,
          sku: 'ZVN-DIST-MAR-M',
          product_code: 'DIST',
          product_name: 'DISTORSIÓN OVERSIZE',
          color_code: 'MAR',
          size_code: 'M',
          on_hand: 25,
          low_stock_threshold: 5,
          is_low_stock: false,
          availability_status: 'available' as const,
        },
      ];

      vi.spyOn(api, 'getInventoryLevels').mockResolvedValue(backendLevels as any);
      vi.spyOn(api, 'getMovements').mockResolvedValue([]);
      const createMovSpy = vi.spyOn(api, 'createMovement').mockResolvedValue({
        movement: {
          id: 102,
          variant_id: 26,
          sku: 'ZVN-DIST-MAR-M',
          quantity_delta: -5,
          reason: 'write_off',
          notes: 'Baja por muestra',
          created_by: 'admin@zaven.co',
          created_at: new Date().toISOString(),
        },
        new_on_hand: 20,
      });

      init();
      await new Promise(r => setTimeout(r, 10));

      // Verificar que la fila renderizada contiene data-variant-id="26" y data-sku="ZVN-DIST-MAR-M"
      expect(elements['inventory-levels-body'].innerHTML).toContain('data-variant-id="26"');
      expect(elements['inventory-levels-body'].innerHTML).toContain('data-sku="ZVN-DIST-MAR-M"');
      expect(elements['inventory-levels-body'].innerHTML).toContain('DISTORSIÓN OVERSIZE');

      // Simular clic en el botón + Movimiento de la fila
      const rowButtonMock = {
        getAttribute: (attr: string) => {
          if (attr === 'data-variant-id') return '26';
          if (attr === 'data-sku') return 'ZVN-DIST-MAR-M';
          return null;
        },
      };
      const rowClickTarget = {
        closest: (sel: string) => (sel === '.btn-open-mov' ? rowButtonMock : null),
      };
      docListeners['click'].forEach(cb => cb({ target: rowClickTarget }));

      // Comprobar que se abrió el modal con la variante precargada
      expect(elements['modal-movement'].showModal).toHaveBeenCalledTimes(1);
      expect(elements['mov-variant-select-group'].classList.contains('hidden')).toBe(true);
      expect(elements['mov-variant-id'].value).toBe('26');
      expect(elements['mov-sku-display'].textContent).toBe('ZVN-DIST-MAR-M');
      expect(elements['mov-title-display'].textContent).toBe('DISTORSIÓN OVERSIZE (MAR / M)');
      expect(elements['mov-current-stock-display'].textContent).toBe('25 un.');

      // Diligenciar delta y motivo
      elements['mov-delta'].value = '-5';
      (listeners['mov-delta']['input'] || []).forEach(cb => cb({ target: elements['mov-delta'] }));
      expect(elements['mov-projected-stock'].textContent).toBe('20 un.');

      elements['mov-reason'].value = 'write_off';
      elements['mov-notes'].value = 'Baja por muestra';

      for (const cb of listeners['form-movement']['submit'] || []) {
        await cb({ preventDefault: vi.fn() });
      }

      expect(createMovSpy).toHaveBeenCalledWith({
        variant_id: 26,
        quantity_delta: -5,
        reason: 'write_off',
        notes: 'Baja por muestra',
      });
    });

    it('Prueba 3: Integridad, deselección limpia, variante inexistente, prevención de doble clic y limpieza de estado residual entre variantes', async () => {
      setupFullInventoryDom();
      const { init, openMovementModal } = await import('./inventory');

      const levelA = {
        variant_id: 14,
        sku: 'ZVN-DIST-NEG-M',
        product_name: 'DISTORSIÓN OVERSIZE',
        color_code: 'NEG',
        size_code: 'M',
        on_hand: 10,
        low_stock_threshold: 5,
        is_low_stock: false,
      };
      const levelB = {
        variant_id: 26,
        sku: 'ZVN-DIST-MAR-M',
        product_name: 'DISTORSIÓN OVERSIZE',
        color_code: 'MAR',
        size_code: 'M',
        on_hand: 25,
        low_stock_threshold: 5,
        is_low_stock: false,
      };

      vi.spyOn(api, 'getInventoryLevels').mockResolvedValue([levelA, levelB] as any);
      vi.spyOn(api, 'getMovements').mockResolvedValue([]);

      init();
      await new Promise(r => setTimeout(r, 10));

      // 3.1 Abrir para variante A, luego cerrar y abrir desde botón general: no debe quedar seleccionada la variante A
      openMovementModal(levelA as any);
      expect(elements['mov-variant-id'].value).toBe('14');
      elements['modal-movement'].close();
      expect(elements['mov-variant-id'].value).toBe('');

      // 3.2 Abrir para variante B: debe mostrar los datos de B y no de A
      openMovementModal(levelB as any);
      expect(elements['mov-variant-id'].value).toBe('26');
      expect(elements['mov-sku-display'].textContent).toBe('ZVN-DIST-MAR-M');

      // 3.3 Abrir modal general, seleccionar variante A y luego volver a opción vacía (""): debe limpiar selección y rechazar envío
      openMovementModal(null);
      elements['mov-variant-select'].value = '14';
      (listeners['mov-variant-select']['change'] || []).forEach(cb => cb({ target: elements['mov-variant-select'] }));
      expect(elements['mov-variant-id'].value).toBe('14');

      elements['mov-variant-select'].value = '';
      (listeners['mov-variant-select']['change'] || []).forEach(cb => cb({ target: elements['mov-variant-select'] }));
      expect(elements['mov-variant-id'].value).toBe('');
      expect(elements['mov-sku-display'].textContent).toBe('Selecciona una variante');

      elements['mov-delta'].value = '5';
      elements['mov-reason'].value = 'restock';
      for (const cb of listeners['form-movement']['submit'] || []) {
        await cb({ preventDefault: vi.fn() });
      }
      expect(elements['modal-movement-error'].classList.contains('hidden')).toBe(false);
      expect(elements['modal-movement-error'].textContent).toBe('Debes seleccionar una variante para registrar el movimiento.');

      // 3.4 Variante inexistente manipulada en el input oculto debe ser rechazada
      elements['mov-variant-id'].value = '999999';
      for (const cb of listeners['form-movement']['submit'] || []) {
        await cb({ preventDefault: vi.fn() });
      }
      expect(elements['modal-movement-error'].classList.contains('hidden')).toBe(false);
      expect(elements['modal-movement-error'].textContent).toContain('no existe');

      // 3.5 Prevención de doble clic (envíos concurrentes mientras la petición está en vuelo)
      openMovementModal(levelA as any);
      elements['mov-delta'].value = '5';
      elements['mov-reason'].value = 'restock';

      let resolvePost: (v: any) => void;
      const slowPost = new Promise(resolve => { resolvePost = resolve; });
      const createSpy = vi.spyOn(api, 'createMovement').mockReturnValue(slowPost as any);

      const submitHandler = listeners['form-movement']['submit'][0];
      const firstSubmit = submitHandler({ preventDefault: vi.fn() });
      const secondSubmit = submitHandler({ preventDefault: vi.fn() }); // Doble clic en vuelo

      expect(createSpy).toHaveBeenCalledTimes(1);
      expect(elements['btn-submit-movement'].disabled).toBe(true);

      resolvePost!({ movement: {}, new_on_hand: 15 });
      await Promise.all([firstSubmit, secondSubmit]);
      expect(elements['btn-submit-movement'].disabled).toBe(false);
    });
  });
});
