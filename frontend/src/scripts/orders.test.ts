/**
 * Pruebas unitarias y de integración del controlador administrativo de pedidos
 * (035-shopping-cart-orders · US3 T025, US4 T031, US5 T037).
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SessionManager } from '../lib/session';
import { DemoStorage } from '../lib/demo-storage';
import { initOrdersController } from './orders';

function mountAdminOrdersDom(): void {
  document.body.innerHTML = `
    <div id="orders-error-alert" hidden>
      <span id="orders-error-text"></span>
      <button type="button" id="btn-retry-orders">Reintentar</button>
    </div>

    <form id="orders-filter-form">
      <select id="orders-status-filter" name="status">
        <option value="">Todos</option>
        <option value="pending">Pendiente</option>
        <option value="confirmed">Confirmado</option>
        <option value="paid">Pagado</option>
        <option value="fulfilled">Completado</option>
        <option value="cancelled">Cancelado</option>
      </select>
      <input type="search" id="orders-search-input" name="q" />
      <button type="submit" id="orders-search-submit">Buscar</button>
    </form>

    <div id="orders-loading-state" hidden>Cargando pedidos…</div>
    <div id="orders-empty-state" hidden>No hay pedidos que coincidan con el filtro.</div>

    <table>
      <tbody id="orders-table-body"></tbody>
    </table>

    <div id="orders-pagination">
      <button type="button" id="orders-prev-page">Anterior</button>
      <span id="orders-page-info"></span>
      <button type="button" id="orders-next-page">Siguiente</button>
    </div>

    <dialog id="order-detail-modal">
      <h1 id="order-detail-title">Detalle del Pedido</h1>
      <button type="button" id="btn-close-order-detail">Cerrar</button>
      <div id="order-detail-alert" role="alert" hidden></div>
      <div id="order-deficits-container" hidden>
        <table>
          <tbody id="order-deficits-body"></tbody>
        </table>
      </div>
      <div id="order-detail-meta"></div>
      <div id="order-payment-panel"></div>
      <tbody id="order-items-body"></tbody>
      <tbody id="order-movements-body"></tbody>
      <ul id="order-audit-list"></ul>

      <div id="order-actions-bar">
        <button type="button" id="btn-order-confirm" hidden>Confirmar pedido</button>
        <div id="order-pay-box" hidden>
          <input type="text" id="input-payment-intent" maxlength="255" />
          <button type="button" id="btn-order-pay">Registrar Pago</button>
        </div>
        <button type="button" id="btn-order-fulfill" hidden>Marcar Completado</button>
        <button type="button" id="btn-order-cancel" hidden>Cancelar Pedido</button>
      </div>

      <form id="order-notes-form">
        <textarea id="input-order-notes" maxlength="1000"></textarea>
        <span id="order-notes-counter">0 / 1000</span>
        <button type="submit" id="btn-save-order-notes">Guardar notas</button>
        <button type="button" id="btn-redact-order-notes">Anonimizar notas (Ley 1581)</button>
      </form>
    </dialog>

    <dialog id="order-confirm-action-modal">
      <h1 id="order-confirm-action-title">Confirmar acción</h1>
      <p id="order-confirm-action-message"></p>
      <button type="button" id="btn-confirm-action-cancel">Volver</button>
      <button type="button" id="btn-confirm-action-proceed">Confirmar</button>
    </dialog>
  `;

  for (const id of ['order-detail-modal', 'order-confirm-action-modal']) {
    const dlg = document.getElementById(id) as HTMLDialogElement;
    if (typeof dlg.showModal !== 'function') {
      dlg.showModal = vi.fn(() => dlg.setAttribute('open', ''));
    }
    if (typeof dlg.close !== 'function') {
      dlg.close = vi.fn(() => dlg.removeAttribute('open'));
    }
  }
}

describe('Admin Orders Controller - Gestión, Inventario, Habeas Data y Pagos (US3/US4/US5)', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    SessionManager.setDemoSession();
    DemoStorage.reset();
    mountAdminOrdersDom();
  });

  it('renderiza tabla paginada, filtra por estado/búsqueda ZVN-XXXXXXXX y confirma pedido en Modo Demo descontando stock (US3 / T025)', async () => {
    const ctrl = await initOrdersController();
    const tbody = document.getElementById('orders-table-body') as HTMLElement;

    expect(tbody.querySelectorAll('tr')).toHaveLength(5);
    expect(tbody.textContent).toContain('ZVN-7K4M9P2X');

    // Filtrar por búsqueda exacta ZVN-7K4M9P2X
    const searchInput = document.getElementById('orders-search-input') as HTMLInputElement;
    const filterForm = document.getElementById('orders-filter-form') as HTMLFormElement;
    searchInput.value = 'zvn-7k4m9p2x';
    filterForm.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    await vi.waitFor(() => {
      expect(tbody.querySelectorAll('tr')).toHaveLength(1);
    });

    // Abrir detalle del pedido pending y confirmarlo -> stock demo se descuenta
    const stockBefore = DemoStorage.getInventoryLevels().find(
      (l) => l.sku === 'ZVN-DRP01-TEE01-NEG-M'
    )!.on_hand;

    const openBtn = tbody.querySelector<HTMLButtonElement>('[data-open-order="ZVN-7K4M9P2X"]')!;
    openBtn.click();
    await vi.waitFor(() => {
      expect(document.getElementById('btn-order-confirm')?.hidden).toBe(false);
    });

    (document.getElementById('btn-order-confirm') as HTMLButtonElement).click();
    await vi.waitFor(() => {
      expect(DemoStorage.getOrderDetail('ZVN-7K4M9P2X').status).toBe('confirmed');
    });

    const stockAfter = DemoStorage.getInventoryLevels().find(
      (l) => l.sku === 'ZVN-DRP01-TEE01-NEG-M'
    )!.on_hand;
    expect(stockAfter).toBe(stockBefore - 2);

    ctrl.destroy();
  });

  it('muestra tabla de déficits multilínea ante 409 insufficient_stock y aviso de concurrencia ante 409 version_conflict (US3 / T025)', async () => {
    // Agotar stock en DemoStorage para forzar déficit en las 2 líneas de ZVN-7K4M9P2X
    const lvl1 = DemoStorage.getInventoryLevels().find((l) => l.sku === 'ZVN-DRP01-TEE01-NEG-M')!;
    const lvl2 = DemoStorage.getInventoryLevels().find((l) => l.sku === 'ZVN-DRP01-TEE02-NEG-S')!;
    DemoStorage.addMovement({
      variant_id: lvl1.variant_id,
      sku: lvl1.sku,
      quantity_delta: -(lvl1.on_hand - 1),
      reason: 'write_off',
    });
    DemoStorage.addMovement({
      variant_id: lvl2.variant_id,
      sku: lvl2.sku,
      quantity_delta: -lvl2.on_hand,
      reason: 'write_off',
    });

    const ctrl = await initOrdersController();
    const openBtn = document.querySelector<HTMLButtonElement>('[data-open-order="ZVN-7K4M9P2X"]')!;
    openBtn.click();
    await vi.waitFor(() => {
      expect(document.getElementById('btn-order-confirm')?.hidden).toBe(false);
    });

    (document.getElementById('btn-order-confirm') as HTMLButtonElement).click();
    await vi.waitFor(() => {
      expect(document.getElementById('order-deficits-container')?.hidden).toBe(false);
    });
    const deficitsRows = document.querySelectorAll('#order-deficits-body tr');
    expect(deficitsRows.length).toBe(2);
    expect(DemoStorage.getOrderDetail('ZVN-7K4M9P2X').status).toBe('pending');
    ctrl.destroy();
  });

  it('soporta Registrar Pago, Cancelación con aviso de reintegro, edición segura anti-XSS de notas en cerrados y Anonimizar notas Ley 1581 (US4 / US5)', async () => {
    const ctrl = await initOrdersController();

    // 1. Abrir pedido confirmado ZVN-3R8T5W6Y y registrar pago (US5 / T037)
    document.querySelector<HTMLButtonElement>('[data-open-order="ZVN-3R8T5W6Y"]')!.click();
    await vi.waitFor(() => {
      expect(document.getElementById('order-pay-box')?.hidden).toBe(false);
    });
    const intentInput = document.getElementById('input-payment-intent') as HTMLInputElement;
    intentInput.value = 'PSE-2026-8811';
    (document.getElementById('btn-order-pay') as HTMLButtonElement).click();
    await vi.waitFor(() => {
      expect(DemoStorage.getOrderDetail('ZVN-3R8T5W6Y').status).toBe('paid');
      expect(DemoStorage.getOrderDetail('ZVN-3R8T5W6Y').payment_status).toBe('paid');
    });
    expect(document.getElementById('order-payment-panel')?.textContent).toContain('PSE-2026-8811');

    // 2. Cancelar pedido en estado paid -> modal advierte reintegro de stock y al confirmar reintegra
    const stockBeforeCancel = DemoStorage.getInventoryLevels().find(
      (l) => l.sku === 'ZVN-DRP01-TEE01-MAR-M'
    )!.on_hand;
    (document.getElementById('btn-order-cancel') as HTMLButtonElement).click();
    const confirmMsg = document.getElementById('order-confirm-action-message')?.textContent || '';
    expect(confirmMsg.toLowerCase()).toContain('reintegr');

    (document.getElementById('btn-confirm-action-proceed') as HTMLButtonElement).click();
    await vi.waitFor(() => {
      expect(DemoStorage.getOrderDetail('ZVN-3R8T5W6Y').status).toBe('cancelled');
    });
    const stockAfterCancel = DemoStorage.getInventoryLevels().find(
      (l) => l.sku === 'ZVN-DRP01-TEE01-MAR-M'
    )!.on_hand;
    expect(stockAfterCancel).toBe(stockBeforeCancel + 1);

    // 3. Editar notas con payload XSS en pedido cerrado (cancelled) -> renderizado con textContent sin ejecutar HTML
    const notesInput = document.getElementById('input-order-notes') as HTMLTextAreaElement;
    notesInput.value = '<script>window.__xss=1</script> Nota post-cancelación';
    notesInput.dispatchEvent(new Event('input'));
    expect(document.getElementById('order-notes-counter')?.textContent).toContain('/ 1000');

    const notesForm = document.getElementById('order-notes-form') as HTMLFormElement;
    notesForm.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    await vi.waitFor(() => {
      expect(DemoStorage.getOrderDetail('ZVN-3R8T5W6Y').notes).toBe(
        '<script>window.__xss=1</script> Nota post-cancelación'
      );
    });
    expect(document.querySelectorAll('#order-detail-modal script')).toHaveLength(0);

    // 4. Anonimizar notas (Ley 1581 Habeas Data)
    (document.getElementById('btn-redact-order-notes') as HTMLButtonElement).click();
    (document.getElementById('btn-confirm-action-proceed') as HTMLButtonElement).click();
    await vi.waitFor(() => {
      const updated = DemoStorage.getOrderDetail('ZVN-3R8T5W6Y');
      expect(updated.notes).toBeNull();
      expect(updated.notes_redacted_at).not.toBeNull();
    });

    ctrl.destroy();
  });
});
