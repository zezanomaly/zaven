/**
 * Controlador de Gestión Administrativa de Pedidos (/admin/orders)
 * (035-shopping-cart-orders · US3 T029, US4 T034, US5 T037).
 *
 * Garantías de Seguridad y UX:
 * - Cero innerHTML sobre notas, nombres de producto o datos provenientes de API/DemoStorage (textContent puro).
 * - Paginación de 20 pedidos por página, filtro por estado y búsqueda por ZVN-XXXXXXXX.
 * - Confirmación atómica con desglose completo de déficits multilínea y gestión de conflictos de versión.
 * - Confirmación explícita para cancelaciones con reintegro de stock y anonimización irreversible (Ley 1581).
 * - Panel desacoplado de información comercial de pago (OrderPaymentInfo).
 */

import { api } from '../lib/api';
import { formatCopThousands } from '../lib/whatsapp';
import type { ApiResponseError } from '../types/api';
import type {
  AdminOrderDetailOut,
  AdminOrderSummaryOut,
  OrderStatus,
  PaymentStatus,
  StockDeficitItem,
} from '../types/orders';

const PAGE_SIZE = 20;

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pendiente',
  confirmed: 'Confirmado',
  paid: 'Pagado',
  fulfilled: 'Completado',
  cancelled: 'Cancelado',
};

const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: 'Cobro pendiente',
  paid: 'Cobro acreditado',
  failed: 'Cobro fallido',
};

function formatCop(amount: number): string {
  return `$${formatCopThousands(Math.max(0, Math.trunc(amount)))} COP`;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('es-CO', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  } catch {
    return iso;
  }
}

export interface OrdersControllerHandle {
  reload(): Promise<void>;
  destroy(): void;
}

export async function initOrdersController(): Promise<OrdersControllerHandle> {
  const errorAlertEl = document.getElementById('orders-error-alert') as HTMLElement | null;
  const errorTextEl = document.getElementById('orders-error-text') as HTMLElement | null;
  const retryBtn = document.getElementById('btn-retry-orders') as HTMLButtonElement | null;

  const filterForm = document.getElementById('orders-filter-form') as HTMLFormElement | null;
  const statusSelect = document.getElementById('orders-status-filter') as HTMLSelectElement | null;
  const searchInput = document.getElementById('orders-search-input') as HTMLInputElement | null;

  const loadingEl = document.getElementById('orders-loading-state') as HTMLElement | null;
  const emptyEl = document.getElementById('orders-empty-state') as HTMLElement | null;
  const tableBody = document.getElementById('orders-table-body') as HTMLElement | null;
  const prevBtn = document.getElementById('orders-prev-page') as HTMLButtonElement | null;
  const nextBtn = document.getElementById('orders-next-page') as HTMLButtonElement | null;
  const pageInfoEl = document.getElementById('orders-page-info') as HTMLElement | null;

  const detailDialog = document.getElementById('order-detail-modal') as HTMLDialogElement | null;
  const detailTitle = document.getElementById('order-detail-title') as HTMLElement | null;
  const closeDetailBtn = document.getElementById('btn-close-order-detail') as HTMLButtonElement | null;
  const detailAlert = document.getElementById('order-detail-alert') as HTMLElement | null;
  const deficitsBox = document.getElementById('order-deficits-container') as HTMLElement | null;
  const deficitsBody = document.getElementById('order-deficits-body') as HTMLElement | null;
  const detailMeta = document.getElementById('order-detail-meta') as HTMLElement | null;
  const paymentPanel = document.getElementById('order-payment-panel') as HTMLElement | null;
  const itemsBody = document.getElementById('order-items-body') as HTMLElement | null;
  const movementsBody = document.getElementById('order-movements-body') as HTMLElement | null;
  const auditList = document.getElementById('order-audit-list') as HTMLElement | null;

  const btnConfirm = document.getElementById('btn-order-confirm') as HTMLButtonElement | null;
  const payBox = document.getElementById('order-pay-box') as HTMLElement | null;
  const paymentIntentInput = document.getElementById('input-payment-intent') as HTMLInputElement | null;
  const btnPay = document.getElementById('btn-order-pay') as HTMLButtonElement | null;
  const btnFulfill = document.getElementById('btn-order-fulfill') as HTMLButtonElement | null;
  const btnCancel = document.getElementById('btn-order-cancel') as HTMLButtonElement | null;

  const notesForm = document.getElementById('order-notes-form') as HTMLFormElement | null;
  const notesInput = document.getElementById('input-order-notes') as HTMLTextAreaElement | null;
  const notesCounter = document.getElementById('order-notes-counter') as HTMLElement | null;
  const btnRedactNotes = document.getElementById('btn-redact-order-notes') as HTMLButtonElement | null;

  const confirmDialog = document.getElementById('order-confirm-action-modal') as HTMLDialogElement | null;
  const confirmTitle = document.getElementById('order-confirm-action-title') as HTMLElement | null;
  const confirmMsg = document.getElementById('order-confirm-action-message') as HTMLElement | null;
  const confirmCancelBtn = document.getElementById('btn-confirm-action-cancel') as HTMLButtonElement | null;
  const confirmProceedBtn = document.getElementById('btn-confirm-action-proceed') as HTMLButtonElement | null;

  let currentOffset = 0;
  let currentTotal = 0;
  let activeOrder: AdminOrderDetailOut | null = null;
  let pendingConfirmHandler: (() => Promise<void>) | null = null;

  function setDetailAlert(message: string | null): void {
    if (!detailAlert) return;
    if (!message) {
      detailAlert.textContent = '';
      detailAlert.hidden = true;
      return;
    }
    detailAlert.textContent = message;
    detailAlert.hidden = false;
  }

  function renderDeficits(deficits: readonly StockDeficitItem[] | null): void {
    if (!deficitsBox || !deficitsBody) return;
    deficitsBody.replaceChildren();
    if (!deficits || deficits.length === 0) {
      deficitsBox.hidden = true;
      return;
    }
    for (const d of deficits) {
      const tr = document.createElement('tr');
      for (const val of [
        d.sku,
        d.product_name,
        `${d.color_name} / ${d.size_label}`,
        String(d.requested_qty),
        String(d.available_qty),
      ]) {
        const td = document.createElement('td');
        td.textContent = val;
        tr.appendChild(td);
      }
      deficitsBody.appendChild(tr);
    }
    deficitsBox.hidden = false;
  }

  function updateNotesCounter(): void {
    if (!notesCounter || !notesInput) return;
    notesCounter.textContent = `${notesInput.value.length} / 1000`;
  }

  function renderOrdersTable(items: readonly AdminOrderSummaryOut[]): void {
    if (!tableBody) return;
    tableBody.replaceChildren();

    if (items.length === 0) {
      if (emptyEl) emptyEl.hidden = false;
      return;
    }
    if (emptyEl) emptyEl.hidden = true;

    for (const order of items) {
      const tr = document.createElement('tr');

      const thCode = document.createElement('th');
      thCode.scope = 'row';
      const codeEl = document.createElement('code');
      codeEl.textContent = order.order_code;
      thCode.appendChild(codeEl);

      const tdDate = document.createElement('td');
      tdDate.textContent = formatDate(order.created_at);

      const tdStatus = document.createElement('td');
      const statusBadge = document.createElement('span');
      statusBadge.className = `badge badge-order-${order.status}`;
      statusBadge.textContent = STATUS_LABELS[order.status] ?? order.status;
      tdStatus.appendChild(statusBadge);

      const tdPayment = document.createElement('td');
      tdPayment.textContent = `${order.payment_method.toUpperCase()} · ${PAYMENT_STATUS_LABELS[order.payment_status]}`;

      const tdItems = document.createElement('td');
      tdItems.textContent = `${order.item_count} línea(s)`;

      const tdTotal = document.createElement('td');
      tdTotal.textContent = formatCop(order.total_cop);

      const tdAction = document.createElement('td');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-secondary btn-sm';
      btn.dataset.openOrder = order.order_code;
      btn.textContent = 'Gestionar';
      btn.setAttribute('aria-label', `Gestionar pedido ${order.order_code}`);
      btn.addEventListener('click', () => {
        void openOrderDetail(order.order_code);
      });
      tdAction.appendChild(btn);

      tr.append(thCode, tdDate, tdStatus, tdPayment, tdItems, tdTotal, tdAction);
      tableBody.appendChild(tr);
    }
  }

  function renderPagination(): void {
    const pageNum = Math.floor(currentOffset / PAGE_SIZE) + 1;
    const totalPages = Math.max(1, Math.ceil(currentTotal / PAGE_SIZE));
    if (pageInfoEl) {
      pageInfoEl.textContent = `Página ${pageNum} de ${totalPages} (${currentTotal} pedido(s))`;
    }
    if (prevBtn) prevBtn.disabled = currentOffset <= 0;
    if (nextBtn) nextBtn.disabled = currentOffset + PAGE_SIZE >= currentTotal;
  }

  async function loadOrders(): Promise<void> {
    if (loadingEl) loadingEl.hidden = false;
    if (errorAlertEl) errorAlertEl.hidden = true;
    try {
      const statusVal = (statusSelect?.value || '') as OrderStatus | '';
      const qVal = searchInput?.value?.trim() || '';
      const page = await api.getOrders({
        status: statusVal || undefined,
        q: qVal || undefined,
        limit: PAGE_SIZE,
        offset: currentOffset,
      });
      currentTotal = page.total;
      renderOrdersTable(page.items);
      renderPagination();
    } catch (rawErr: unknown) {
      const err = rawErr as ApiResponseError;
      if (errorTextEl) {
        errorTextEl.textContent = err?.error?.message || 'Error al cargar los pedidos.';
      }
      if (errorAlertEl) errorAlertEl.hidden = false;
    } finally {
      if (loadingEl) loadingEl.hidden = true;
    }
  }

  function renderOrderDetail(detail: AdminOrderDetailOut): void {
    activeOrder = detail;
    if (detailTitle) {
      detailTitle.textContent = `Pedido ${detail.order_code}`;
    }

    if (detailMeta) {
      detailMeta.replaceChildren();
      const summaryLine = document.createElement('p');
      summaryLine.style.margin = '0';
      summaryLine.textContent =
        `Estado: ${STATUS_LABELS[detail.status]} · Total: ${formatCop(detail.total_cop)} · ` +
        `Versión: v${detail.version} · Creado: ${formatDate(detail.created_at)}`;
      detailMeta.appendChild(summaryLine);
      if (detail.notes_redacted_at) {
        const redactedNote = document.createElement('p');
        redactedNote.style.margin = '0.25rem 0 0';
        redactedNote.textContent = `Notas anonimizadas (Ley 1581): ${formatDate(detail.notes_redacted_at)}`;
        detailMeta.appendChild(redactedNote);
      }
    }

    if (paymentPanel) {
      paymentPanel.replaceChildren();
      const p1 = document.createElement('p');
      p1.style.margin = '0';
      p1.textContent =
        `Método: ${detail.payment_method.toUpperCase()} · ` +
        `Estado de cobro: ${PAYMENT_STATUS_LABELS[detail.payment_status]}`;
      const p2 = document.createElement('p');
      p2.style.margin = '0.25rem 0 0';
      p2.textContent =
        `Referencia de pago: ${detail.payment_intent_id || 'Sin referencia externa'} · ` +
        `Fecha de acreditación: ${formatDate(detail.paid_at)}`;
      paymentPanel.append(p1, p2);
    }

    if (itemsBody) {
      itemsBody.replaceChildren();
      for (const item of detail.items) {
        const tr = document.createElement('tr');
        for (const val of [
          item.sku,
          item.product_name,
          `${item.color_name} / ${item.size_label}`,
          String(item.quantity),
          formatCop(item.unit_price_cop),
          formatCop(item.subtotal_cop),
        ]) {
          const td = document.createElement('td');
          td.textContent = val;
          tr.appendChild(td);
        }
        itemsBody.appendChild(tr);
      }
    }

    if (movementsBody) {
      movementsBody.replaceChildren();
      if (detail.movements.length === 0) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 5;
        td.textContent = 'Sin movimientos de inventario asociados aún.';
        tr.appendChild(td);
        movementsBody.appendChild(tr);
      } else {
        for (const mv of detail.movements) {
          const tr = document.createElement('tr');
          const sign = mv.quantity_delta > 0 ? `+${mv.quantity_delta}` : String(mv.quantity_delta);
          for (const val of [
            formatDate(mv.created_at),
            mv.sku,
            mv.reason === 'cart_confirm' ? 'Confirmación Pedido' : 'Reintegro Cancelación',
            sign,
            mv.created_by,
          ]) {
            const td = document.createElement('td');
            td.textContent = val;
            tr.appendChild(td);
          }
          movementsBody.appendChild(tr);
        }
      }
    }

    if (auditList) {
      auditList.replaceChildren();
      for (const ev of detail.audit_trail) {
        const li = document.createElement('li');
        li.textContent = `${formatDate(ev.changed_at)} · ${ev.actor} · ${ev.action}`;
        auditList.appendChild(li);
      }
    }

    if (notesInput) {
      notesInput.value = detail.notes ?? '';
      updateNotesCounter();
    }

    if (paymentIntentInput) {
      paymentIntentInput.value = detail.payment_intent_id ?? '';
    }

    // Visibilidad contextual de acciones según máquina de estados
    if (btnConfirm) btnConfirm.hidden = detail.status !== 'pending';
    if (payBox) payBox.hidden = detail.status !== 'confirmed';
    if (btnFulfill) btnFulfill.hidden = !(detail.status === 'confirmed' || detail.status === 'paid');
    if (btnCancel) {
      btnCancel.hidden = !(
        detail.status === 'pending' ||
        detail.status === 'confirmed' ||
        detail.status === 'paid'
      );
    }
  }

  async function openOrderDetail(orderCode: string): Promise<void> {
    setDetailAlert(null);
    renderDeficits(null);
    try {
      const detail = await api.getOrderDetail(orderCode);
      renderOrderDetail(detail);
      if (detailDialog && !detailDialog.hasAttribute('open')) {
        detailDialog.showModal();
      }
    } catch (rawErr: unknown) {
      const err = rawErr as ApiResponseError;
      if (errorTextEl) errorTextEl.textContent = err?.error?.message || 'No se pudo cargar el pedido.';
      if (errorAlertEl) errorAlertEl.hidden = false;
    }
  }

  function askConfirmation(title: string, message: string, onConfirm: () => Promise<void>): void {
    if (!confirmDialog || !confirmTitle || !confirmMsg) {
      void onConfirm();
      return;
    }
    confirmTitle.textContent = title;
    confirmMsg.textContent = message;
    pendingConfirmHandler = onConfirm;
    if (!confirmDialog.hasAttribute('open')) {
      confirmDialog.showModal();
    }
  }

  function handleMutationError(rawErr: unknown): void {
    const err = rawErr as ApiResponseError;
    const code = err?.error?.code;
    const details = err?.error?.details as
      | { deficits?: StockDeficitItem[]; current_status?: string; current_version?: number }
      | undefined;

    if (code === 'insufficient_stock' && Array.isArray(details?.deficits)) {
      renderDeficits(details.deficits);
      setDetailAlert(
        err.error.message || 'Existencias insuficientes para confirmar el pedido.'
      );
      return;
    }

    if (code === 'version_conflict') {
      setDetailAlert(
        'Conflicto de concurrencia: otro operador actualizó este pedido. Recargando estado más reciente.'
      );
      if (activeOrder) {
        void openOrderDetail(activeOrder.order_code);
      }
      return;
    }

    setDetailAlert(err?.error?.message || 'No se pudo completar la operación solicitada.');
  }

  const onFilterSubmit = (e: SubmitEvent): void => {
    e.preventDefault();
    currentOffset = 0;
    void loadOrders();
  };
  filterForm?.addEventListener('submit', onFilterSubmit);

  const onStatusChange = (): void => {
    currentOffset = 0;
    void loadOrders();
  };
  statusSelect?.addEventListener('change', onStatusChange);

  const onRetryClick = (): void => {
    void loadOrders();
  };
  retryBtn?.addEventListener('click', onRetryClick);

  const onPrevClick = (): void => {
    if (currentOffset >= PAGE_SIZE) {
      currentOffset -= PAGE_SIZE;
      void loadOrders();
    }
  };
  prevBtn?.addEventListener('click', onPrevClick);

  const onNextClick = (): void => {
    if (currentOffset + PAGE_SIZE < currentTotal) {
      currentOffset += PAGE_SIZE;
      void loadOrders();
    }
  };
  nextBtn?.addEventListener('click', onNextClick);

  const onCloseDetail = (): void => {
    detailDialog?.close();
  };
  closeDetailBtn?.addEventListener('click', onCloseDetail);

  const onConfirmOrderClick = async (): Promise<void> => {
    if (!activeOrder) return;
    setDetailAlert(null);
    renderDeficits(null);
    try {
      const updated = await api.confirmOrder(activeOrder.order_code, {
        expected_version: activeOrder.version,
      });
      renderOrderDetail(updated);
      await loadOrders();
    } catch (err) {
      handleMutationError(err);
    }
  };
  btnConfirm?.addEventListener('click', onConfirmOrderClick);

  const onPayOrderClick = async (): Promise<void> => {
    if (!activeOrder) return;
    setDetailAlert(null);
    try {
      const intentVal = paymentIntentInput?.value?.trim() || undefined;
      const updated = await api.transitionOrderStatus(activeOrder.order_code, {
        target_status: 'paid',
        expected_version: activeOrder.version,
        payment_status: 'paid',
        payment_intent_id: intentVal,
      });
      renderOrderDetail(updated);
      await loadOrders();
    } catch (err) {
      handleMutationError(err);
    }
  };
  btnPay?.addEventListener('click', onPayOrderClick);

  const onFulfillClick = async (): Promise<void> => {
    if (!activeOrder) return;
    setDetailAlert(null);
    try {
      const updated = await api.transitionOrderStatus(activeOrder.order_code, {
        target_status: 'fulfilled',
        expected_version: activeOrder.version,
      });
      renderOrderDetail(updated);
      await loadOrders();
    } catch (err) {
      handleMutationError(err);
    }
  };
  btnFulfill?.addEventListener('click', onFulfillClick);

  const onCancelOrderClick = (): void => {
    if (!activeOrder) return;
    const willRestoreStock = activeOrder.status === 'confirmed' || activeOrder.status === 'paid';
    const message = willRestoreStock
      ? `Al cancelar el pedido ${activeOrder.order_code} en estado ${STATUS_LABELS[activeOrder.status]}, se reintegrará automáticamente el inventario descontado en el libro mayor.`
      : `¿Confirmas cancelar el pedido pendiente ${activeOrder.order_code}? No se generarán movimientos de inventario.`;

    askConfirmation('Confirmar cancelación de pedido', message, async () => {
      if (!activeOrder) return;
      setDetailAlert(null);
      try {
        const updated = await api.transitionOrderStatus(activeOrder.order_code, {
          target_status: 'cancelled',
          expected_version: activeOrder.version,
        });
        renderOrderDetail(updated);
        await loadOrders();
      } catch (err) {
        handleMutationError(err);
      }
    });
  };
  btnCancel?.addEventListener('click', onCancelOrderClick);

  const onNotesInput = (): void => {
    updateNotesCounter();
  };
  notesInput?.addEventListener('input', onNotesInput);

  const onNotesSubmit = async (e: SubmitEvent): Promise<void> => {
    e.preventDefault();
    if (!activeOrder || !notesInput) return;
    setDetailAlert(null);
    try {
      const updated = await api.updateOrderNotes(activeOrder.order_code, {
        expected_version: activeOrder.version,
        notes: notesInput.value.trim() || null,
      });
      renderOrderDetail(updated);
      await loadOrders();
    } catch (err) {
      handleMutationError(err);
    }
  };
  notesForm?.addEventListener('submit', onNotesSubmit);

  const onRedactNotesClick = (): void => {
    if (!activeOrder) return;
    askConfirmation(
      'Anonimizar notas (Ley 1581)',
      `Esta acción eliminará irreversiblemente el contenido de las notas operativas del pedido ${activeOrder.order_code} para cumplimiento de Habeas Data, preservando totales e inventario.`,
      async () => {
        if (!activeOrder) return;
        setDetailAlert(null);
        try {
          await api.redactOrderNotes(activeOrder.order_code);
          const refreshed = await api.getOrderDetail(activeOrder.order_code);
          renderOrderDetail(refreshed);
          await loadOrders();
        } catch (err) {
          handleMutationError(err);
        }
      }
    );
  };
  btnRedactNotes?.addEventListener('click', onRedactNotesClick);

  const onConfirmCancel = (): void => {
    pendingConfirmHandler = null;
    confirmDialog?.close();
  };
  confirmCancelBtn?.addEventListener('click', onConfirmCancel);

  const onConfirmProceed = async (): Promise<void> => {
    const handler = pendingConfirmHandler;
    pendingConfirmHandler = null;
    confirmDialog?.close();
    if (handler) {
      await handler();
    }
  };
  confirmProceedBtn?.addEventListener('click', onConfirmProceed);

  await loadOrders();

  return {
    reload: loadOrders,
    destroy(): void {
      filterForm?.removeEventListener('submit', onFilterSubmit);
      statusSelect?.removeEventListener('change', onStatusChange);
      retryBtn?.removeEventListener('click', onRetryClick);
      prevBtn?.removeEventListener('click', onPrevClick);
      nextBtn?.removeEventListener('click', onNextClick);
      closeDetailBtn?.removeEventListener('click', onCloseDetail);
      btnConfirm?.removeEventListener('click', onConfirmOrderClick);
      btnPay?.removeEventListener('click', onPayOrderClick);
      btnFulfill?.removeEventListener('click', onFulfillClick);
      btnCancel?.removeEventListener('click', onCancelOrderClick);
      notesInput?.removeEventListener('input', onNotesInput);
      notesForm?.removeEventListener('submit', onNotesSubmit);
      btnRedactNotes?.removeEventListener('click', onRedactNotesClick);
      confirmCancelBtn?.removeEventListener('click', onConfirmCancel);
      confirmProceedBtn?.removeEventListener('click', onConfirmProceed);
    },
  };
}
