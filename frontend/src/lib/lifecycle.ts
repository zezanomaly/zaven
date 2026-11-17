/**
 * Orquestador estandarizado de ciclo de vida de vistas e inicialización para ZAVEN.
 */

export interface ViewLifecycleConfig {
  pageId: string;
  tableSelector?: string;
  searchInputSelector?: string;
  onReady: () => Promise<void> | void;
  cleanup?: () => void;
}

/**
 * Función utilitaria pura de debouncing (250ms por defecto).
 */
export function debounce<T extends (...args: any[]) => void>(fn: T, delayMs = 250): (...args: Parameters<T>) => void {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  return function (...args: Parameters<T>) {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
    timeoutId = setTimeout(() => {
      fn(...args);
      timeoutId = null;
    }, delayMs);
  };
}

/**
 * Inicializa el ciclo de vida de una vista administrativa de forma segura y tolerante a SSR/headless.
 */
export function initViewLifecycle(config: ViewLifecycleConfig): void {
  if (typeof document === 'undefined') {
    return;
  }

  const runBootstrap = async () => {
    try {
      // Configurar debouncing automático si se proporciona un selector de búsqueda
      if (config.searchInputSelector) {
        const searchInput = document.querySelector(config.searchInputSelector) as HTMLInputElement | null;
        if (searchInput) {
          const originalHandler = (searchInput as any)._onSearchInput;
          if (typeof originalHandler === 'function') {
            const debounced = debounce(originalHandler, 250);
            searchInput.addEventListener('input', debounced);
          }
        }
      }

      await config.onReady();
    } catch (err) {
      console.error(`[Lifecycle:${config.pageId}] Error durante bootstrap de vista:`, err);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', runBootstrap, { once: true });
  } else {
    // Si el DOM ya cargó, despachar asíncronamente para no bloquear hilo actual
    setTimeout(runBootstrap, 0);
  }

  if (config.cleanup) {
    window.addEventListener('beforeunload', () => {
      try {
        config.cleanup?.();
      } catch (err) {
        console.error(`[Lifecycle:${config.pageId}] Error en cleanup:`, err);
      }
    }, { once: true });
  }
}
