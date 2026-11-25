/**
 * Controlador accesible del panel deslizable de Carrito y Checkout por WhatsApp
 * (035-shopping-cart-orders · T018 / T023).
 *
 * Cumple WCAG 2.1 AA y Modern Web Guidance (dialog, forms, accessibility, form-factor-adaptation):
 * - Uso de <dialog> nativo con showModal() / close(), manejo de evento 'cancel' (Escape)
 *   y retorno determinista del foco al disparador que abrió el panel.
 * - Renderizado 100% libre de innerHTML sobre datos de prendas o mensajes dinámicos (anti-XSS).
 * - Cobertura de 4 estados UI (empty, loading, error/warning, success/recovery).
 */

import {
  CART_OPEN_EVENT,
  applyServerValidation,
  cartStore,
  clearCart,
  getCartSummary,
  getLastOrderRecovery,
  initCartMultiTabSync,
  removeItem,
  rotateCheckoutAttemptKey,
  saveLastOrderRecovery,
  updateQuantity,
} from '../lib/cart-store';
import { formatCopThousands } from '../lib/whatsapp';
import type {
  CartItem,
  CartValidateOut,
  WhatsAppCheckoutIn,
  WhatsAppCheckoutOut,
} from '../types/orders';

export interface CheckoutApiErrorShape {
  status?: number;
  code?: string;
  message?: string;
  cartState?: CartValidateOut;
  retryAfterSeconds?: number;
}

export interface CartDrawerControllerOptions {
  createCheckout?: (payload: WhatsAppCheckoutIn) => Promise<WhatsAppCheckoutOut>;
  openExternalUrl?: (url: string) => void;
}

export function isVariantPurchasable(availabilityStatus?: string | null): boolean {
  return (
    availabilityStatus === 'available' ||
    availabilityStatus === 'low_stock' ||
    availabilityStatus === 'in_stock'
  );
}

export function formatCopCurrency(amountCop: number): string {
  return `$${formatCopThousands(Math.max(0, Math.trunc(amountCop)))} COP`;
}

export function initCartDrawerController(options: CartDrawerControllerOptions = {}): () => void {
  const dialog = document.getElementById('cart-drawer') as HTMLDialogElement | null;
  const triggers = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-cart-trigger]'));

  if (!dialog) {
    return () => {};
  }

  const closeBtn = document.getElementById('cart-drawer-close') as HTMLButtonElement | null;
  const bannerEl = document.getElementById('cart-status-banner') as HTMLElement | null;
  const loadingEl = document.getElementById('cart-loading-state') as HTMLElement | null;
  const recoveryViewEl = document.getElementById('cart-recovery-view') as HTMLElement | null;
  const recoverySummaryEl = document.getElementById('cart-recovery-summary') as HTMLElement | null;
  const recoveryLinkEl = document.getElementById('cart-recovery-whatsapp') as HTMLAnchorElement | null;
  const emptyStateEl = document.getElementById('cart-empty-state') as HTMLElement | null;
  const listEl = document.getElementById('cart-items-list') as HTMLUListElement | null;
  const formEl = document.getElementById('cart-checkout-form') as HTMLFormElement | null;
  const totalEl = document.getElementById('cart-total-cop') as HTMLElement | null;
  const submitBtn = document.getElementById('cart-checkout-submit') as HTMLButtonElement | null;
  const clearBtn = document.getElementById('cart-clear-btn') as HTMLButtonElement | null;
  const honeypotInput = document.getElementById('cart-hp-website') as HTMLInputElement | null;

  let activeTrigger: HTMLElement | null = triggers[0] ?? null;
  let isSubmitting = false;
  let pendingPriceChangeConfirmation = false;
  let unavailableSkus = new Set<string>();

  function syncTriggersExpanded(isOpen: boolean): void {
    for (const btn of triggers) {
      btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    }
  }

  function syncBadges(): void {
    const { totalUnits } = getCartSummary();
    for (const btn of triggers) {
      const badge = btn.querySelector<HTMLElement>('[data-cart-badge]');
      if (!badge) continue;
      if (totalUnits > 0) {
        badge.textContent = String(totalUnits);
        badge.hidden = false;
      } else {
        badge.textContent = '0';
        badge.hidden = true;
      }
    }
  }

  function setBanner(
    kind: 'warning' | 'error' | 'success' | null,
    message?: string
  ): void {
    if (!bannerEl) return;
    bannerEl.replaceChildren();
    if (!kind || !message) {
      bannerEl.hidden = true;
      bannerEl.className = 'cart-banner';
      return;
    }
    bannerEl.className = `cart-banner cart-banner--${kind}`;
    const p = document.createElement('p');
    p.style.margin = '0';
    p.textContent = message;
    bannerEl.appendChild(p);
    bannerEl.hidden = false;
  }

  function buildLineElement(item: CartItem): HTMLLIElement {
    const li = document.createElement('li');
    li.className = unavailableSkus.has(item.sku)
      ? 'cart-line cart-line--unavailable'
      : 'cart-line';
    li.dataset.sku = item.sku;

    const img = document.createElement('img');
    img.className = 'cart-line__media';
    img.src = item.cover_url || '/assets/prototipo_zaven.jpeg';
    img.alt = item.cover_alt || item.product_name;
    img.width = 72;
    img.height = 92;
    img.loading = 'lazy';

    const details = document.createElement('div');
    details.className = 'cart-line__details';

    const titleLink = document.createElement('a');
    titleLink.className = 'cart-line__name';
    titleLink.href = `/productos/${encodeURIComponent(item.product_slug)}`;
    titleLink.textContent = item.product_name;

    const meta = document.createElement('span');
    meta.className = 'cart-line__meta';
    meta.textContent = `Color: ${item.color_name} · Talla: ${item.size_label}`;

    const pricing = document.createElement('div');
    pricing.className = 'cart-line__pricing';
    const unitSpan = document.createElement('span');
    unitSpan.className = 'cart-line__meta';
    unitSpan.textContent = `${formatCopCurrency(item.unit_price_cop)} c/u`;
    const subStrong = document.createElement('strong');
    subStrong.textContent = formatCopCurrency(item.quantity * item.unit_price_cop);
    pricing.append(unitSpan, subStrong);

    const controls = document.createElement('div');
    controls.className = 'cart-line__controls';

    const stepper = document.createElement('div');
    stepper.className = 'cart-qty-stepper';

    const decBtn = document.createElement('button');
    decBtn.type = 'button';
    decBtn.className = 'cart-qty-btn';
    decBtn.textContent = '−';
    decBtn.disabled = isSubmitting || item.quantity <= 1;
    decBtn.setAttribute('aria-label', `Disminuir cantidad de ${item.product_name}`);
    decBtn.addEventListener('click', () => {
      pendingPriceChangeConfirmation = false;
      unavailableSkus.delete(item.sku);
      setBanner(null);
      updateQuantity(item.sku, item.quantity - 1);
    });

    const qtyVal = document.createElement('span');
    qtyVal.className = 'cart-qty-value';
    qtyVal.textContent = String(item.quantity);

    const incBtn = document.createElement('button');
    incBtn.type = 'button';
    incBtn.className = 'cart-qty-btn';
    incBtn.textContent = '+';
    incBtn.disabled = isSubmitting || item.quantity >= 10;
    incBtn.setAttribute('aria-label', `Aumentar cantidad de ${item.product_name}`);
    incBtn.addEventListener('click', () => {
      pendingPriceChangeConfirmation = false;
      unavailableSkus.delete(item.sku);
      setBanner(null);
      updateQuantity(item.sku, item.quantity + 1);
    });

    stepper.append(decBtn, qtyVal, incBtn);

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'cart-remove-btn';
    removeBtn.textContent = 'Eliminar';
    removeBtn.disabled = isSubmitting;
    removeBtn.setAttribute('aria-label', `Eliminar ${item.product_name} del carrito`);
    removeBtn.addEventListener('click', () => {
      pendingPriceChangeConfirmation = false;
      unavailableSkus.delete(item.sku);
      setBanner(null);
      removeItem(item.sku);
    });

    controls.append(stepper, removeBtn);
    details.append(titleLink, meta, pricing, controls);

    if (unavailableSkus.has(item.sku)) {
      const warn = document.createElement('span');
      warn.className = 'cart-line__meta';
      warn.style.color = 'var(--color-error)';
      warn.textContent = 'Sin disponibilidad suficiente para la cantidad solicitada.';
      details.appendChild(warn);
    }

    li.append(img, details);
    return li;
  }

  function render(): void {
    syncBadges();
    const state = cartStore.getState();
    const summary = getCartSummary(state);
    const recovery = getLastOrderRecovery();

    if (loadingEl) {
      loadingEl.hidden = !isSubmitting;
    }

    if (state.items.length === 0) {
      if (listEl) {
        listEl.replaceChildren();
        listEl.hidden = true;
      }
      if (formEl) {
        formEl.hidden = true;
      }

      if (recovery && recoveryViewEl && recoverySummaryEl && recoveryLinkEl) {
        recoverySummaryEl.textContent =
          `Pedido registrado: ${recovery.order_code} · Total: ${formatCopCurrency(recovery.total_cop)}`;
        recoveryLinkEl.href = recovery.whatsapp_url;
        recoveryViewEl.hidden = false;
        if (emptyStateEl) emptyStateEl.hidden = true;
      } else {
        if (recoveryViewEl) recoveryViewEl.hidden = true;
        if (emptyStateEl) emptyStateEl.hidden = false;
      }
      return;
    }

    if (recoveryViewEl) recoveryViewEl.hidden = true;
    if (emptyStateEl) emptyStateEl.hidden = true;

    if (listEl) {
      listEl.replaceChildren(...state.items.map(buildLineElement));
      listEl.hidden = false;
    }

    if (totalEl) {
      totalEl.textContent = formatCopCurrency(summary.totalCop);
    }

    if (submitBtn) {
      submitBtn.disabled = isSubmitting;
      if (isSubmitting) {
        submitBtn.textContent = 'Validando pedido…';
      } else if (pendingPriceChangeConfirmation) {
        submitBtn.textContent = 'Confirmar nuevo total y abrir WhatsApp';
      } else {
        submitBtn.textContent = 'Finalizar por WhatsApp';
      }
    }

    if (clearBtn) {
      clearBtn.disabled = isSubmitting;
    }

    if (formEl) {
      formEl.hidden = false;
    }
  }

  function openDrawer(invoker?: HTMLElement | null): void {
    if (invoker) {
      activeTrigger = invoker;
    } else if (document.activeElement instanceof HTMLElement) {
      activeTrigger = document.activeElement;
    }
    if (!dialog!.hasAttribute('open')) {
      dialog!.showModal();
    }
    syncTriggersExpanded(true);
    closeBtn?.focus();
  }

  function closeDrawer(): void {
    if (dialog!.hasAttribute('open')) {
      dialog!.close();
    }
    syncTriggersExpanded(false);
    if (activeTrigger && typeof activeTrigger.focus === 'function') {
      activeTrigger.focus();
    }
  }

  const onTriggerClick = (event: Event): void => {
    const target = event.currentTarget as HTMLElement | null;
    openDrawer(target);
  };

  for (const btn of triggers) {
    btn.addEventListener('click', onTriggerClick);
  }

  const onCustomOpen = (event: Event): void => {
    const custom = event as CustomEvent<{ trigger?: HTMLElement | null }>;
    openDrawer(custom.detail?.trigger ?? null);
  };
  window.addEventListener(CART_OPEN_EVENT, onCustomOpen);

  const onCloseClick = (): void => {
    closeDrawer();
  };
  closeBtn?.addEventListener('click', onCloseClick);

  const onCancel = (event: Event): void => {
    event.preventDefault();
    closeDrawer();
  };
  dialog.addEventListener('cancel', onCancel);

  const onDialogBackdropClick = (event: MouseEvent): void => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const clickedOutside =
      rect.width > 0 &&
      (event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom);
    if (clickedOutside) {
      closeDrawer();
    }
  };
  dialog.addEventListener('click', onDialogBackdropClick);

  const onClearClick = (): void => {
    pendingPriceChangeConfirmation = false;
    unavailableSkus.clear();
    setBanner(null);
    clearCart();
  };
  clearBtn?.addEventListener('click', onClearClick);

  const onCheckoutSubmit = async (event: SubmitEvent): Promise<void> => {
    event.preventDefault();
    if (isSubmitting) return;

    const state = cartStore.getState();
    if (state.items.length === 0 || !options.createCheckout) return;

    isSubmitting = true;
    setBanner(null);
    render();

    try {
      const response = await options.createCheckout({
        checkout_idempotency_key: state.checkout_attempt_key,
        confirm_price_change: pendingPriceChangeConfirmation,
        website: honeypotInput?.value || undefined,
        items: state.items.map((item) => ({
          sku: item.sku,
          quantity: item.quantity,
          expected_unit_price_cop: item.unit_price_cop,
        })),
      });

      pendingPriceChangeConfirmation = false;
      unavailableSkus.clear();

      saveLastOrderRecovery({
        schema_version: 1,
        order_code: response.order_code,
        total_cop: response.total_cop,
        whatsapp_url: response.whatsapp_url,
        created_at: response.created_at,
        items: response.items.map((line) => ({
          sku: line.sku,
          product_name: line.product_name,
          color_name: line.color_name,
          size_label: line.size_label,
          quantity: line.quantity,
          unit_price_cop: line.unit_price_cop,
          subtotal_cop: line.subtotal_cop,
        })),
      });

      clearCart();
      setBanner(
        'success',
        `Pedido ${response.order_code} registrado. Te redirigimos a nuestro WhatsApp oficial.`
      );

      if (options.openExternalUrl) {
        options.openExternalUrl(response.whatsapp_url);
      } else if (typeof window !== 'undefined' && typeof window.open === 'function') {
        window.open(response.whatsapp_url, '_blank', 'noopener,noreferrer');
      }
    } catch (rawErr: unknown) {
      const err = (rawErr ?? {}) as CheckoutApiErrorShape;

      if (err.code === 'price_changed' && err.cartState) {
        applyServerValidation(err.cartState);
        pendingPriceChangeConfirmation = true;
        unavailableSkus.clear();
        setBanner(
          'warning',
          err.message ||
            'El precio oficial de una o más prendas cambió. Revisa el nuevo total actualizado y confirma para continuar.'
        );
      } else if (err.code === 'items_unavailable') {
        pendingPriceChangeConfirmation = false;
        rotateCheckoutAttemptKey();
        unavailableSkus = new Set(
          (err.cartState?.items ?? [])
            .filter((line) => !line.is_published || !line.can_fulfill_requested_quantity)
            .map((line) => line.sku)
        );
        if (err.cartState) {
          applyServerValidation(err.cartState);
        }
        setBanner(
          'error',
          err.message ||
            'Una o más variantes seleccionadas ya no tienen disponibilidad suficiente. Ajusta las cantidades o retira las prendas marcadas.'
        );
      } else if (err.code === 'rate_limited' || err.status === 429) {
        const waitSec = err.retryAfterSeconds ?? 60;
        setBanner(
          'error',
          `Demasiados intentos seguidos. Tu carrito sigue intacto; intenta nuevamente en ${waitSec} segundos.`
        );
      } else {
        setBanner(
          'error',
          err.message ||
            'No pudimos registrar tu pedido en este momento. Tu carrito permanece intacto; intenta nuevamente.'
        );
      }
    } finally {
      isSubmitting = false;
      render();
    }
  };
  formEl?.addEventListener('submit', onCheckoutSubmit);

  const unsubscribeStore = cartStore.subscribe(() => {
    render();
  });
  const cleanupMultiTab = initCartMultiTabSync();

  render();

  return () => {
    for (const btn of triggers) {
      btn.removeEventListener('click', onTriggerClick);
    }
    window.removeEventListener(CART_OPEN_EVENT, onCustomOpen);
    closeBtn?.removeEventListener('click', onCloseClick);
    dialog.removeEventListener('cancel', onCancel);
    dialog.removeEventListener('click', onDialogBackdropClick);
    clearBtn?.removeEventListener('click', onClearClick);
    formEl?.removeEventListener('submit', onCheckoutSubmit);
    unsubscribeStore();
    cleanupMultiTab();
  };
}
