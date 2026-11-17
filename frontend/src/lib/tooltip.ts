export interface TooltipPositionResult {
  top: number;
  left: number;
  placement: 'top' | 'bottom';
}

export function calculateTooltipPosition(
  triggerRect: DOMRect,
  tooltipRect: { width: number; height: number },
  viewport: { width: number; height: number }
): TooltipPositionResult {
  const gap = 8;
  const margin = 12;

  let placement: 'top' | 'bottom' = 'top';
  let top = triggerRect.top - tooltipRect.height - gap;

  // Si no cabe arriba (menos de 40px desde el borde superior del viewport), conmutar a abajo
  if (triggerRect.top < 40 || top < margin) {
    placement = 'bottom';
    top = triggerRect.bottom + gap;
  }

  // Centrar horizontalmente respecto al elemento disparador
  let left = triggerRect.left + triggerRect.width / 2 - tooltipRect.width / 2;

  // Evitar desbordamiento por la izquierda
  if (left < margin) {
    left = margin;
  }

  // Evitar desbordamiento por la derecha
  if (left + tooltipRect.width > viewport.width - margin) {
    left = Math.max(margin, viewport.width - margin - tooltipRect.width);
  }

  return { top, left, placement };
}

let activeTooltipEl: HTMLElement | null = null;
let activeTriggerEl: HTMLElement | null = null;

export function showTooltip(triggerEl: HTMLElement): void {
  const message = triggerEl.getAttribute('data-tooltip');
  if (!message || !message.trim()) return;

  hideTooltip();

  const tooltipId = `tt-${Date.now()}`;
  const tooltip = document.createElement('div');
  tooltip.id = tooltipId;
  tooltip.setAttribute('role', 'tooltip');
  tooltip.className = 'admin-tooltip';
  tooltip.textContent = message.trim();

  // Estilos de presentación base
  Object.assign(tooltip.style, {
    position: 'fixed',
    zIndex: '9999',
    pointerEvents: 'none',
    backgroundColor: 'var(--color-surface-overlay, #383838)',
    color: 'var(--color-text-primary, #F0EDE4)',
    border: '1px solid var(--color-border-subtle, #484848)',
    borderRadius: 'var(--radius-xs, 4px)',
    padding: '0.35rem 0.65rem',
    fontSize: '0.75rem',
    lineHeight: '1.2',
    maxWidth: '280px',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.35)',
    whiteSpace: 'normal',
    wordBreak: 'break-word',
  });

  document.body.appendChild(tooltip);
  triggerEl.setAttribute('aria-describedby', tooltipId);

  activeTooltipEl = tooltip;
  activeTriggerEl = triggerEl;

  // Posicionamiento dinámico
  const triggerRect = triggerEl.getBoundingClientRect();
  const tooltipRect = {
    width: tooltip.offsetWidth || 150,
    height: tooltip.offsetHeight || 30,
  };
  const viewport = {
    width: window.innerWidth || 1024,
    height: window.innerHeight || 768,
  };

  const pos = calculateTooltipPosition(triggerRect, tooltipRect, viewport);
  tooltip.style.top = `${pos.top}px`;
  tooltip.style.left = `${pos.left}px`;
  tooltip.setAttribute('data-placement', pos.placement);
}

export function hideTooltip(): void {
  if (activeTooltipEl) {
    activeTooltipEl.remove();
    activeTooltipEl = null;
  }
  if (activeTriggerEl) {
    activeTriggerEl.removeAttribute('aria-describedby');
    activeTriggerEl = null;
  }
}

export function initTooltips(root: Document | HTMLElement = document): () => void {
  if (typeof window === 'undefined' || !root) {
    return () => {};
  }

  const handleOver = (e: Event) => {
    const target = (e.target as HTMLElement).closest('[data-tooltip]') as HTMLElement | null;
    if (target) showTooltip(target);
  };

  const handleOut = (e: Event) => {
    const target = (e.target as HTMLElement).closest('[data-tooltip]') as HTMLElement | null;
    if (target && target === activeTriggerEl) hideTooltip();
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') hideTooltip();
  };

  root.addEventListener('mouseover', handleOver);
  root.addEventListener('mouseout', handleOut);
  root.addEventListener('focusin', handleOver);
  root.addEventListener('focusout', handleOut);
  window.addEventListener('keydown', handleKeyDown);

  return () => {
    root.removeEventListener('mouseover', handleOver);
    root.removeEventListener('mouseout', handleOut);
    root.removeEventListener('focusin', handleOver);
    root.removeEventListener('focusout', handleOut);
    window.removeEventListener('keydown', handleKeyDown);
    hideTooltip();
  };
}
