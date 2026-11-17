/**
 * Fábrica de contenedores de estado reactivo e inmutable para módulos de ZAVEN.
 * Cumple con el Principio III de la Constitución: pureza funcional y desacoplamiento de estado.
 */

export interface IModuleStateStore<T> {
  getState(): Readonly<T>;
  setState(updater: Partial<T> | ((prevState: Readonly<T>) => Partial<T>)): void;
  subscribe(listener: (state: Readonly<T>) => void): () => void;
  resetState(): void;
}

/**
 * Crea un almacén de estado encapsulado e inmutable.
 */
export function createStateStore<T extends object>(initialState: T): IModuleStateStore<T> {
  const initialSnapshot = Object.freeze({ ...initialState });
  let currentState: Readonly<T> = initialSnapshot;
  const listeners = new Set<(state: Readonly<T>) => void>();

  return {
    getState(): Readonly<T> {
      return currentState;
    },

    setState(updater: Partial<T> | ((prevState: Readonly<T>) => Partial<T>)): void {
      const patch = typeof updater === 'function' ? updater(currentState) : updater;
      if (!patch || Object.keys(patch).length === 0) {
        return;
      }

      currentState = Object.freeze({
        ...currentState,
        ...patch,
      });

      listeners.forEach(listener => {
        try {
          listener(currentState);
        } catch (err) {
          console.error('[StateStore] Error en listener de estado:', err);
        }
      });
    },

    subscribe(listener: (state: Readonly<T>) => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    resetState(): void {
      currentState = Object.freeze({ ...initialSnapshot });
      listeners.forEach(listener => {
        try {
          listener(currentState);
        } catch (err) {
          console.error('[StateStore] Error en reset listener:', err);
        }
      });
    },
  };
}
