/**
 * ZAVEN - Feature 029: Sincronización Determinista de Aterrizaje por Ancla (#) o Deep-Link
 * Conforme a Edge Cases en spec.md, Decisión 7 en research.md y data-model.md
 */

import type { AnchorLandingSyncState } from '../../types/scroll-animations';

/**
 * Ejecuta una pasada de sincronización inmediata (0ms) si la página se carga con scroll previo o ancla hash.
 * Aplica temporalmente la clase .is-instant-scroll-sync para neutralizar transiciones intermedias.
 */
export function syncDirectAnchorLanding(): AnchorLandingSyncState {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      targetHash: null,
      initialScrollY: 0,
      isSynchronized: true,
      timestamp: new Date().toISOString(),
    };
  }

  const hash = window.location.hash ? window.location.hash : null;
  const scrollY = window.scrollY || window.pageYOffset || 0;

  const state: AnchorLandingSyncState = {
    targetHash: hash,
    initialScrollY: scrollY,
    isSynchronized: false,
    timestamp: new Date().toISOString(),
  };

  if (scrollY > 0 || Boolean(hash)) {
    const root = document.documentElement;
    root.classList.add('is-instant-scroll-sync');

    if (hash) {
      try {
        const targetElement = document.querySelector(hash);
        if (targetElement) {
          targetElement.scrollIntoView({ behavior: 'auto' });
        }
      } catch {
        // Selector inválido en hash ignorado de forma segura
      }
    }

    // Retirar clase instantánea en el siguiente frame para restablecer dinamismo fluido
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        root.classList.remove('is-instant-scroll-sync');
        state.isSynchronized = true;
      });
    });
  } else {
    state.isSynchronized = true;
  }

  return state;
}

/**
 * Registra los escuchadores de evento para disparo automático en carga de documento.
 */
export function initAnchorSync(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => syncDirectAnchorLanding(), { once: true });
  } else {
    syncDirectAnchorLanding();
  }

  window.addEventListener('hashchange', () => {
    syncDirectAnchorLanding();
  });
}
