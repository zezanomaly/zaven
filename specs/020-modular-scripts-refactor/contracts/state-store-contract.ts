/**
 * Contrato de interfaz para el contenedor de estado desacoplado e inmutable (*.state.ts).
 */

export interface IModuleStateStore<T> {
  /**
   * Retorna una instantánea congelada o inmutable del estado actual.
   */
  getState(): Readonly<T>;

  /**
   * Actualiza el estado derivando una nueva instancia sin mutación in-place.
   */
  setState(updater: Partial<T> | ((prevState: Readonly<T>) => Partial<T>)): void;

  /**
   * Suscribe un observador a las emisiones de cambio de estado.
   * Retorna una función para cancelar la suscripción.
   */
  subscribe(listener: (state: Readonly<T>) => void): () => void;

  /**
   * Restablece el estado a sus valores iniciales para aislamiento de pruebas unitarias.
   */
  resetState(): void;
}

/**
 * Creador de almacén de estado funcional.
 */
export type StateStoreFactory = <T extends Record<string, unknown>>(
  initialState: T
) => IModuleStateStore<T>;
