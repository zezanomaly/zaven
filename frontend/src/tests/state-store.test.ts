import { describe, it, expect, vi } from 'vitest';
import { createStateStore } from '../lib/state-store';

describe('Module State Store (US3 / FR-004, SC-004)', () => {
  interface DemoState {
    query: string;
    itemsCount: number;
    isLoading: boolean;
    tags: string[];
  }

  const initialDemoState: DemoState = {
    query: '',
    itemsCount: 0,
    isLoading: false,
    tags: ['ropa', 'moda'],
  };

  it('inicializa con el estado previsto y garantiza inmutabilidad mediante Object.freeze', () => {
    const store = createStateStore<DemoState>(initialDemoState);
    const state = store.getState();

    expect(state).toEqual(initialDemoState);
    expect(Object.isFrozen(state)).toBe(true);

    // Intentar mutar directamente una propiedad congelada
    expect(() => {
      (state as any).query = 'intento-mutacion';
    }).toThrow();
  });

  it('actualiza el estado parcialmente mediante un objeto y emite el nuevo snapshot congelado', () => {
    const store = createStateStore<DemoState>(initialDemoState);

    store.setState({ query: 'camisetas' });
    const nextState = store.getState();

    expect(nextState.query).toBe('camisetas');
    expect(nextState.itemsCount).toBe(0);
    expect(Object.isFrozen(nextState)).toBe(true);
  });

  it('soporta actualizadores funcionales que reciben el estado previo', () => {
    const store = createStateStore<DemoState>(initialDemoState);

    store.setState(prev => ({ itemsCount: prev.itemsCount + 5 }));
    expect(store.getState().itemsCount).toBe(5);

    store.setState(prev => ({ itemsCount: prev.itemsCount * 2 }));
    expect(store.getState().itemsCount).toBe(10);
  });

  it('notifica a los suscriptores ante mutaciones y permite desuscripción limpia', () => {
    const store = createStateStore<DemoState>(initialDemoState);
    const listener = vi.fn();

    const unsubscribe = store.subscribe(listener);
    store.setState({ isLoading: true });

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(expect.objectContaining({ isLoading: true }));

    unsubscribe();
    store.setState({ isLoading: false });

    // No debe haber recibido la segunda notificación
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('resetState restaura el estado a su instantánea original congelada y notifica a los suscriptores', () => {
    const store = createStateStore<DemoState>(initialDemoState);
    const listener = vi.fn();
    store.subscribe(listener);

    store.setState({ query: 'busqueda', itemsCount: 15, isLoading: true });
    expect(store.getState().query).toBe('busqueda');

    store.resetState();
    const resetSnapshot = store.getState();

    expect(resetSnapshot).toEqual(initialDemoState);
    expect(Object.isFrozen(resetSnapshot)).toBe(true);
    expect(listener).toHaveBeenLastCalledWith(initialDemoState);
  });

  it('aísla excepciones generadas dentro de un suscriptor evitando afectar a los demás', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const store = createStateStore<DemoState>(initialDemoState);

    const failingListener = vi.fn(() => {
      throw new Error('Fallo simulado en listener reactivo');
    });
    const normalListener = vi.fn();

    store.subscribe(failingListener);
    store.subscribe(normalListener);

    expect(() => {
      store.setState({ query: 'tolerancia' });
    }).not.toThrow();

    expect(failingListener).toHaveBeenCalledTimes(1);
    expect(normalListener).toHaveBeenCalledTimes(1);
    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining('[StateStore] Error en listener de estado:'),
      expect.any(Error)
    );

    consoleSpy.mockRestore();
  });
});
