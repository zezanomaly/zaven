/**
 * Pruebas de accesibilidad WCAG 2.1 AA, estados UI, foco y coexistencia de CTAs del carrito (T014).
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  addItem,
  resetCartForTests,
} from '../lib/cart-store';
import {
  initCartDrawerController,
  isVariantPurchasable,
} from '../scripts/cart-drawer';
import { buildProductInquiryWhatsAppLink } from '../lib/whatsapp';

function mountDrawerFixture(): void {
  document.body.innerHTML = `
    <header>
      <button
        type="button"
        id="header-cart-trigger"
        class="cart-trigger-btn"
        data-cart-trigger
        aria-expanded="false"
        aria-controls="cart-drawer"
        aria-label="Abrir carrito de compras"
      >
        <span>Carrito</span>
        <span class="cart-trigger-badge" data-cart-badge hidden>0</span>
      </button>
    </header>

    <dialog id="cart-drawer" class="cart-drawer" aria-labelledby="cart-drawer-title">
      <div class="cart-drawer__header">
        <h1 id="cart-drawer-title" class="cart-drawer__title">Tu Carrito</h1>
        <button type="button" id="cart-drawer-close" class="cart-drawer__close" aria-label="Cerrar carrito" autofocus>
          ✕
        </button>
      </div>
      <div class="cart-drawer__body">
        <div id="cart-status-banner" class="cart-banner" role="alert" hidden></div>
        <div id="cart-loading-state" hidden>Validando disponibilidad y precios vigentes…</div>
        <div id="cart-recovery-view" class="cart-banner cart-banner--success" hidden>
          <p id="cart-recovery-summary"></p>
          <a id="cart-recovery-whatsapp" class="cart-checkout-btn" href="#" target="_blank" rel="noopener noreferrer">
            Reabrir conversación en WhatsApp
          </a>
        </div>
        <div id="cart-empty-state" class="cart-empty">
          <p>Tu carrito está vacío. Explora las piezas numeradas del drop vigente.</p>
          <a href="/colecciones" class="cart-empty__cta">Explorar colecciones</a>
        </div>
        <ul id="cart-items-list" class="cart-items-list" role="list" hidden></ul>
      </div>
      <form id="cart-checkout-form" class="cart-drawer__footer" hidden>
        <div class="cart-honeypot" aria-hidden="true">
          <label for="cart-hp-website">Sitio web</label>
          <input id="cart-hp-website" type="text" name="website" tabindex="-1" autocomplete="off" />
        </div>
        <div class="cart-summary-row">
          <span>Total estimado</span>
          <strong id="cart-total-cop" class="cart-summary-total">$0 COP</strong>
        </div>
        <button type="submit" id="cart-checkout-submit" class="cart-checkout-btn">
          Finalizar por WhatsApp
        </button>
        <button type="button" id="cart-clear-btn" class="cart-clear-btn">
          Vaciar carrito
        </button>
      </form>
    </dialog>
  `;

  const dialog = document.getElementById('cart-drawer') as HTMLDialogElement;
  if (typeof dialog.showModal !== 'function') {
    dialog.showModal = vi.fn(() => {
      dialog.setAttribute('open', '');
    });
  }
  if (typeof dialog.close !== 'function') {
    dialog.close = vi.fn(() => {
      dialog.removeAttribute('open');
      dialog.dispatchEvent(new Event('close'));
    });
  }
}

describe('Cart Drawer & VariantSelector Coexistence - UI y Accesibilidad WCAG 2.1 AA (US1 / T014)', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    resetCartForTests();
    mountDrawerFixture();
  });

  it('clasifica variantes comprables ("available", "low_stock", "in_stock") y mantiene enlace secundario sin orden', () => {
    expect(isVariantPurchasable('available')).toBe(true);
    expect(isVariantPurchasable('low_stock')).toBe(true);
    expect(isVariantPurchasable('in_stock')).toBe(true);
    expect(isVariantPurchasable('sold_out')).toBe(false);
    expect(isVariantPurchasable('out_of_stock')).toBe(false);
    expect(isVariantPurchasable(undefined)).toBe(false);

    const inquiryUrl = buildProductInquiryWhatsAppLink({
      productName: 'DISTORSIÓN',
      sku: 'ZVN-DIST-NEG-M',
      colorName: 'Negro Asfalto',
      sizeLabel: 'M',
    });
    expect(inquiryUrl.startsWith('https://wa.me/573009876543?text=')).toBe(true);
    expect(decodeURIComponent(inquiryUrl)).not.toContain('Referencia: ZVN-');
  });

  it('actualiza insignia en vivo, alterna los 4 estados UI, escapa texto sin innerHTML y restaura el foco al cerrar con Escape', () => {
    const cleanup = initCartDrawerController();
    const trigger = document.getElementById('header-cart-trigger') as HTMLButtonElement;
    const badge = trigger.querySelector('[data-cart-badge]') as HTMLElement;
    const dialog = document.getElementById('cart-drawer') as HTMLDialogElement;
    const closeBtn = document.getElementById('cart-drawer-close') as HTMLButtonElement;
    const emptyState = document.getElementById('cart-empty-state') as HTMLElement;
    const listEl = document.getElementById('cart-items-list') as HTMLElement;

    // Estado inicial vacío
    expect(badge.hidden).toBe(true);
    expect(emptyState.hidden).toBe(false);
    expect(listEl.hidden).toBe(true);

    // Agregar artículo con intento de inyección HTML/XSS en el nombre
    addItem({
      sku: 'ZVN-DIST-NEG-M',
      product_slug: 'distorsion',
      product_name: '<img src=x onerror=alert(1)> DISTORSIÓN',
      color_code: 'NEG',
      color_name: 'Negro Asfalto',
      size_code: 'M',
      size_label: 'M',
      cover_url: '/media/distorsion.webp',
      cover_alt: 'Distorsión frente',
      unit_price_cop: 125000,
      quantity: 2,
    });

    expect(badge.hidden).toBe(false);
    expect(badge.textContent).toBe('2');
    expect(emptyState.hidden).toBe(true);
    expect(listEl.hidden).toBe(false);
    expect(listEl.querySelectorAll('img[onerror]')).toHaveLength(0);
    expect(listEl.textContent).toContain('<img src=x onerror=alert(1)> DISTORSIÓN');
    expect(document.getElementById('cart-total-cop')?.textContent).toBe('$250.000 COP');

    // Abrir drawer desde el disparador y verificar foco y aria-expanded
    trigger.focus();
    trigger.click();
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(closeBtn);

    // Cerrar con Escape (evento cancel nativo en <dialog>) y verificar retorno de foco al disparador
    const cancelEvt = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(cancelEvt);
    expect(dialog.hasAttribute('open')).toBe(false);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);

    cleanup();
  });

  it('verifica áreas táctiles >= 44px y soporte prefers-reduced-motion en cart.css', () => {
    const cssPath = resolve(process.cwd(), 'src/styles/components/cart.css');
    const css = readFileSync(cssPath, 'utf-8');
    expect(css).toContain('var(--min-touch-target)');
    expect(css).toContain('prefers-reduced-motion: reduce');
    expect(css).toContain('overscroll-behavior: contain');
  });

  it('gestiona flujo de checkout: bloqueo en vuelo, confirmación 409 price_changed, preservación en error y recuperación sessionStorage (US2 / T020)', async () => {
    addItem({
      sku: 'ZVN-DIST-NEG-M',
      product_slug: 'distorsion',
      product_name: 'DISTORSIÓN',
      color_code: 'NEG',
      color_name: 'Negro Asfalto',
      size_code: 'M',
      size_label: 'M',
      cover_url: '/media/distorsion.webp',
      cover_alt: 'Distorsión',
      unit_price_cop: 110000,
      quantity: 2,
    });

    let resolveInFlight!: (val: any) => void;
    const createCheckoutMock = vi.fn();

    // 1er intento: falla 409 price_changed actualizando precio oficial a 125.000
    createCheckoutMock.mockRejectedValueOnce({
      status: 409,
      code: 'price_changed',
      message: 'El precio oficial cambió.',
      cartState: {
        valid_for_checkout: false,
        has_price_changes: true,
        has_unavailable_items: false,
        authoritative_total_cop: 250000,
        items: [
          {
            sku: 'ZVN-DIST-NEG-M',
            product_slug: 'distorsion',
            product_name: 'DISTORSIÓN',
            color_name: 'Negro Asfalto',
            size_label: 'M',
            is_published: true,
            availability_status: 'available',
            can_fulfill_requested_quantity: true,
            current_unit_price_cop: 125000,
            subtotal_cop: 250000,
            price_changed: true,
          },
        ],
      },
    });

    // 2do intento: falla de red preservando carrito intacto
    createCheckoutMock.mockRejectedValueOnce(new Error('Fallo temporal de red'));

    // 3er intento: en vuelo -> resuelve 201 Created
    createCheckoutMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveInFlight = resolve;
        })
    );

    const openExternalUrl = vi.fn();
    const cleanup = initCartDrawerController({
      createCheckout: createCheckoutMock,
      openExternalUrl,
    });

    const form = document.getElementById('cart-checkout-form') as HTMLFormElement;
    const submitBtn = document.getElementById('cart-checkout-submit') as HTMLButtonElement;
    const banner = document.getElementById('cart-status-banner') as HTMLElement;

    // Intento 1 -> 409 price_changed
    form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    await vi.waitFor(() => {
      expect(banner.hidden).toBe(false);
    });
    expect(document.getElementById('cart-total-cop')?.textContent).toBe('$250.000 COP');
    expect(submitBtn.textContent).toContain('Confirmar nuevo total');
    expect(createCheckoutMock).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ confirm_price_change: false })
    );

    // Intento 2 -> Error de red: carrito intacto
    form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    await vi.waitFor(() => {
      expect(banner.textContent).toContain('Fallo temporal de red');
    });
    expect(document.querySelectorAll('#cart-items-list li')).toHaveLength(1);

    // Intento 3 -> Verificar botón deshabilitado mientras está en vuelo y éxito final
    form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    expect(submitBtn.disabled).toBe(true);
    expect(submitBtn.textContent).toContain('Validando');

    resolveInFlight({
      public_id: '770e8400-e29b-41d4-a716-446655440199',
      order_code: 'ZVN-8P4Q6R2S',
      status: 'pending',
      total_cop: 250000,
      whatsapp_url: 'https://wa.me/573009876543?text=Hola%20ZVN-8P4Q6R2S',
      created_at: '2026-11-25T12:00:00.000Z',
      items: [
        {
          sku: 'ZVN-DIST-NEG-M',
          product_slug: 'distorsion',
          product_name: 'DISTORSIÓN',
          color_name: 'Negro Asfalto',
          size_label: 'M',
          quantity: 2,
          unit_price_cop: 125000,
          subtotal_cop: 250000,
        },
      ],
    });

    await vi.waitFor(() => {
      expect(openExternalUrl).toHaveBeenCalledWith(
        'https://wa.me/573009876543?text=Hola%20ZVN-8P4Q6R2S'
      );
    });
    cleanup();

    // Simular recarga completa de página y comprobar vista de recuperación desde sessionStorage
    mountDrawerFixture();
    const cleanupReload = initCartDrawerController();
    const recoveryView = document.getElementById('cart-recovery-view') as HTMLElement;
    const recoveryLink = document.getElementById('cart-recovery-whatsapp') as HTMLAnchorElement;
    expect(recoveryView.hidden).toBe(false);
    expect(recoveryView.textContent).toContain('ZVN-8P4Q6R2S');
    expect(recoveryLink.href).toBe('https://wa.me/573009876543?text=Hola%20ZVN-8P4Q6R2S');

    // Al agregar una nueva prenda, desaparece la recuperación previa
    addItem({
      sku: 'ZVN-NUEV-NEG-S',
      product_slug: 'nueva',
      product_name: 'NUEVA',
      color_code: 'NEG',
      color_name: 'Negro Asfalto',
      size_code: 'S',
      size_label: 'S',
      cover_url: '/media/nueva.webp',
      cover_alt: 'Nueva',
      unit_price_cop: 120000,
      quantity: 1,
    });
    expect(recoveryView.hidden).toBe(true);
    cleanupReload();
  });
});
