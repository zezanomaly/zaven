/**
 * Servicio centralizado y accesible de notificaciones toast para ZAVEN.
 * Cumple con WCAG 2.1 AA (role="status", aria-live="polite").
 */

import { escapeHtml } from './html';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastOptions {
  durationMs?: number;
  dismissible?: boolean;
}

const activeTimers = new Set<ReturnType<typeof setTimeout>>();

/**
 * Obtiene o crea bajo demanda el contenedor unificado de notificaciones toast.
 */
function getOrCreateContainer(): HTMLElement | null {
  if (typeof document === 'undefined') {
    return null;
  }

  let container = document.getElementById('toast-container') || document.getElementById('zaven-toast-container');
  if (!container && document.body) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    container.setAttribute('role', 'status');
    container.setAttribute('aria-live', 'polite');
    container.setAttribute('aria-atomic', 'true');
    container.style.cssText = 'position: fixed; top: 1.5rem; right: 1.5rem; z-index: 9999; display: flex; flex-direction: column; gap: 0.5rem; pointer-events: none;';
    document.body.appendChild(container);
  }
  return container;
}

/**
 * Muestra una notificación emergente en la interfaz.
 * Soporta sobrecarga de boolean para retrocompatibilidad con scripts legados (isError).
 */
export function showToast(
  message: string,
  typeOrError: ToastType | boolean = 'success',
  options: ToastOptions = {}
): void {
  // Manejo de retrocompatibilidad con scripts que pasaban boolean
  const type: ToastType = typeof typeOrError === 'boolean'
    ? (typeOrError ? 'error' : 'success')
    : (typeOrError || 'success');

  const { durationMs = 4000, dismissible = true } = options;

  if (typeof document === 'undefined') {
    console.warn(`[Toast:${type}] ${message}`);
    return;
  }

  // Compatibilidad con vistas con contenedores específicos preexistentes
  const legacyContainers = [
    document.getElementById('toast-colors'),
    document.getElementById('toast-collections'),
    document.getElementById('toast-leads'),
    document.getElementById('toast-inventory'),
    document.getElementById('toast-product-detail'),
  ].filter(Boolean) as HTMLElement[];

  legacyContainers.forEach(leg => {
    leg.className = `alert alert-${type}`;
    const msgEl = typeof leg.querySelector === 'function' ? leg.querySelector('.toast-message') : null;
    if (msgEl) {
      msgEl.textContent = message;
    } else {
      leg.textContent = message;
    }
    if (leg.classList) {
      leg.classList.remove('hidden');
      if (type === 'error') {
        leg.classList.add('toast-error');
      } else {
        leg.classList.remove('toast-error');
      }
    }
  });

  const container = getOrCreateContainer();
  if (!container && legacyContainers.length === 0) {
    console.warn(`[Toast:${type}] ${message}`);
    return;
  }

  if (typeof document.createElement !== 'function') {
    return;
  }

  const toastEl = document.createElement('div');
  toastEl.className = `alert alert-${type} toast-item toast-${type}`;
  toastEl.style.cssText = 'pointer-events: auto; min-width: 260px; max-width: 420px; box-shadow: 0 4px 12px rgba(0,0,0,0.25); display: flex; align-items: center; justify-content: space-between; gap: 0.75rem;';
  
  toastEl.innerHTML = `
    <span class="toast-message" style="word-break: break-word;">${escapeHtml(message)}</span>
    ${dismissible ? '<button type="button" class="toast-close" aria-label="Cerrar notificación" style="background: none; border: none; font-size: 1.25rem; line-height: 1; cursor: pointer; color: inherit; opacity: 0.7;">&times;</button>' : ''}
  `;

  if (container) {
    container.appendChild(toastEl);
  }

  // Notificar también a contenedores legados visibles en Astro si existen
  legacyContainers.forEach(leg => {
    const msgEl = leg.querySelector('.toast-message');
    if (msgEl) msgEl.textContent = message;
    leg.classList.remove('hidden');
    if (type === 'error') {
      leg.classList.add('toast-error');
    } else {
      leg.classList.remove('toast-error');
    }
  });

  let timer: any = null;

  const removeToast = () => {
    if (timer) {
      clearTimeout(timer);
      activeTimers.delete(timer);
      timer = null;
    }
    toastEl.style.opacity = '0';
    toastEl.style.transition = 'opacity 5ms ease-out';
    setTimeout(() => {
      if (toastEl.parentNode) {
        toastEl.parentNode.removeChild(toastEl);
      }
    }, 5);

    if (activeTimers.size === 0) {
      legacyContainers.forEach(leg => leg.classList.add('hidden'));
    }
  };

  const closeBtn = toastEl.querySelector('.toast-close');
  if (closeBtn) {
    closeBtn.addEventListener('click', removeToast, { once: true });
  }

  timer = setTimeout(() => {
    removeToast();
  }, durationMs);

  activeTimers.add(timer);
}

/**
 * Limpia todas las alertas visibles y cancela sus temporizadores.
 */
export function clearAllToasts(): void {
  activeTimers.forEach(t => clearTimeout(t));
  activeTimers.clear();

  if (typeof document !== 'undefined') {
    const container = document.getElementById('toast-container');
    if (container) {
      if (typeof container.replaceChildren === 'function') {
        container.replaceChildren();
      } else {
        container.innerHTML = '';
      }
    }
  }
}
