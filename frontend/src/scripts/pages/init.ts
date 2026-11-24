/**
 * Controlador principal de eventos, flujo editorial de 3 estados, protecciones
 * #retracto / #cuidados, concurrencia 409 y recuperación de sesión para /admin/pages
 * (034-storefront-pages-cms · US1..US6).
 */
import { api } from '../../lib/api';
import { SessionManager } from '../../lib/session';
import { showToast } from '../../lib/toast';
import { setOfficialWhatsAppPhone } from '../../lib/whatsapp-sync';
import {
  applySavedServerPage,
  clearFocusRetractoRequest,
  clearLegalRenumberNotice,
  getPagesState,
  getPendingRevisionMap,
  getServerPage,
  getWorkingDraft,
  hasUnsavedChanges,
  markLegalRenumberNotice,
  notifyPagesPublished,
  PAGE_LABELS,
  purgeSessionRecovery,
  restoreSessionRecoveryForOperator,
  revertLocalEdits,
  saveSessionRecovery,
  setActivePage,
  setPagesError,
  setPagesLoading,
  setPreviewTheme,
  setServerPagesResponse,
  updateWorkingDraft,
} from './state';
import { renderAllPageEditors, renderPageEditor, updateFieldCounterElement, updatePagesStatusUi } from './render';
import { renderStructuredDraftPreview } from './preview';
import { handleRichTextToolbarClick, initLinkInsertModal } from './rich-text-toolbar';
import type {
  AboutPagePayload,
  ContactPagePayload,
  FaqPagePayload,
  LegalPagePayload,
  StorefrontPageKey,
} from '../../types/pages';
import type { ApiResponseError } from '../../types/api';

function openDialog(id: string): void {
  const modal = document.getElementById(id) as HTMLDialogElement | null;
  if (!modal) return;
  if (typeof modal.showModal === 'function') {
    if (!modal.open) modal.showModal();
  } else {
    modal.setAttribute('open', 'true');
  }
}

function closeDialog(id: string): void {
  const modal = document.getElementById(id) as HTMLDialogElement | null;
  if (!modal) return;
  if (typeof modal.close === 'function') {
    if (modal.open) modal.close();
  } else {
    modal.removeAttribute('open');
  }
}

function setNestedPath(obj: Record<string, any>, path: string, value: unknown): void {
  const parts = path.split('.');
  let curr: Record<string, any> = obj;
  for (let i = 0; i < parts.length - 1; i += 1) {
    const part = parts[i];
    if (curr[part] == null || typeof curr[part] !== 'object') {
      curr[part] = {};
    }
    curr = curr[part];
  }
  curr[parts[parts.length - 1]] = value;
}

function moveArrayItem<T>(arr: T[], index: number, dir: number): boolean {
  const target = index + dir;
  if (target < 0 || target >= arr.length) return false;
  const [moved] = arr.splice(index, 1);
  arr.splice(target, 0, moved);
  return true;
}

function focusRetractoClauseIfRequested(): void {
  const state = getPagesState();
  if (!state.focusRetractoRequested) return;
  clearFocusRetractoRequest();
  const card = document.querySelector<HTMLElement>('[data-retracto-card="true"]');
  if (card) {
    card.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    card.focus?.();
  }
}

function showErrorAlert(message: string | null): void {
  const alertEl = document.getElementById('pages-alert-error');
  const msgEl = document.getElementById('pages-error-message');
  if (!alertEl || !msgEl) return;
  if (!message) {
    alertEl.setAttribute('hidden', 'true');
  } else {
    msgEl.textContent = message;
    alertEl.removeAttribute('hidden');
  }
}

function extractApiErrorMessage(err: unknown, fallback: string): string {
  const apiErr = err as ApiResponseError | undefined;
  return apiErr?.error?.message || fallback;
}

function isConcurrencyError(err: unknown): boolean {
  const apiErr = err as ApiResponseError | undefined;
  return apiErr?.error?.code === 'concurrency_conflict';
}

function handleConcurrencyConflict(err: unknown): void {
  const msgEl = document.getElementById('pages-concurrency-message');
  if (msgEl) {
    msgEl.textContent = extractApiErrorMessage(
      err,
      'Otro administrador guardó cambios más recientes en esta página. Tus cambios locales permanecen intactos en pantalla.'
    );
  }
  openDialog('modal-pages-concurrency');
}

// ============================================================================
// Carga Inicial y Recuperación de Sesión por Operador
// ============================================================================

export async function loadStorefrontPages(): Promise<void> {
  const loadingEl = document.getElementById('pages-loading');
  const contentEl = document.getElementById('pages-content');
  const recoveryBanner = document.getElementById('pages-recovery-banner');

  setPagesLoading(true);
  showErrorAlert(null);
  loadingEl?.classList.remove('hidden');
  contentEl?.classList.add('hidden');

  try {
    const data = await api.getStorefrontPages();
    setServerPagesResponse(data);

    const operator = SessionManager.getOperator();
    const restored = restoreSessionRecoveryForOperator(operator);
    if (restored.length > 0 && recoveryBanner) {
      recoveryBanner.removeAttribute('hidden');
    }

    renderAllPageEditors();
    contentEl?.classList.remove('hidden');
    focusRetractoClauseIfRequested();
  } catch (err) {
    const msg = extractApiErrorMessage(err, 'No fue posible cargar las páginas del Storefront.');
    setPagesError(msg);
    showErrorAlert(msg);
  } finally {
    setPagesLoading(false);
    loadingEl?.classList.add('hidden');
  }
}

// ============================================================================
// Guardar Borrador, Vista Previa, Preflight/Publicar y Descartar
// ============================================================================

export async function saveActivePageDraft(silentToast = false): Promise<boolean> {
  const state = getPagesState();
  const pageKey = state.activePage;
  const draft = getWorkingDraft(pageKey);
  const server = getServerPage(pageKey);
  if (!draft || !server) return false;

  try {
    const saved = await api.saveStorefrontPageDraft(pageKey, draft, server.revision_id);
    applySavedServerPage(saved);
    renderPageEditor(pageKey);
    updatePagesStatusUi();
    showErrorAlert(null);
    if (!silentToast) {
      showToast(
        saved.has_pending_draft
          ? `Borrador de ${PAGE_LABELS[pageKey]} guardado correctamente.`
          : `${PAGE_LABELS[pageKey]} coincide con la versión publicada.`,
        false
      );
    }
    return true;
  } catch (err) {
    if (isConcurrencyError(err)) {
      handleConcurrencyConflict(err);
      return false;
    }
    const msg = extractApiErrorMessage(err, `Error al guardar el borrador de ${PAGE_LABELS[pageKey]}.`);
    showErrorAlert(msg);
    showToast(msg, true);
    return false;
  }
}

export function openDraftPreviewModal(): void {
  const state = getPagesState();
  const draft = getWorkingDraft(state.activePage);
  const canvas = document.getElementById('pages-preview-canvas');
  const titleEl = document.getElementById('preview-page-title');
  if (!draft || !canvas) return;

  if (titleEl) {
    titleEl.textContent = `Vista previa: ${PAGE_LABELS[state.activePage]}`;
  }
  renderStructuredDraftPreview(canvas, state.activePage, draft, state.previewTheme);
  openDialog('modal-pages-preview');
}

async function refreshPreflightModal(): Promise<void> {
  const state = getPagesState();
  const scopeSelect = document.getElementById('publish-scope-select') as HTMLSelectElement | null;
  const scope = scopeSelect?.value === 'all' ? null : state.activePage;

  const badge = document.getElementById('pages-audit-status-badge');
  const counter = document.getElementById('pages-audit-counter');
  const errBanner = document.getElementById('pages-audit-error-banner');
  const errMsg = document.getElementById('pages-audit-error-message');
  const listEl = document.getElementById('pages-audit-checklist');
  const diffsEl = document.getElementById('pages-audit-diffs');
  const confirmBtn = document.getElementById('btn-confirm-pages-publish') as HTMLButtonElement | null;

  try {
    const audit = await api.getStorefrontPagesPreflight(scope);
    if (badge) {
      badge.textContent = audit.can_publish ? 'Listo para publicar' : 'Bloqueado / Sin cambios';
      badge.className = audit.can_publish ? 'badge badge-success' : 'badge badge-warning';
    }
    if (counter) {
      counter.textContent = `${audit.passed_requirements} / ${audit.total_requirements} Requisitos`;
    }
    if (errBanner && errMsg) {
      if (audit.can_publish) {
        errBanner.classList.add('hidden');
      } else {
        errMsg.textContent =
          audit.pages_with_changes.length === 0
            ? 'No hay cambios pendientes de publicación en el alcance seleccionado.'
            : 'Existen errores de validación que deben corregirse antes de publicar.';
        errBanner.classList.remove('hidden');
      }
    }
    if (listEl) {
      listEl.replaceChildren();
      for (const item of audit.checklist) {
        const li = document.createElement('li');
        li.className = `audit-check-item ${item.passed ? 'passed' : 'failed'}`;
        const icon = document.createElement('span');
        icon.textContent = item.passed ? '✓' : '✕';
        const body = document.createElement('div');
        const h = document.createElement('strong');
        h.textContent = `${item.title} (${PAGE_LABELS[item.page_key]})`;
        const p = document.createElement('p');
        p.textContent = item.error_message || item.description;
        body.append(h, p);
        li.append(icon, body);
        listEl.appendChild(li);
      }
    }
    if (diffsEl) {
      diffsEl.replaceChildren();
      for (const diff of audit.diffs) {
        const div = document.createElement('div');
        div.className = 'audit-diff-item';
        div.textContent = diff.has_changes
          ? `${PAGE_LABELS[diff.page_key]}: campos modificados (${diff.changed_fields.join(', ')})`
          : `${PAGE_LABELS[diff.page_key]}: sin diferencias respecto a publicado`;
        diffsEl.appendChild(div);
      }
    }
    if (confirmBtn) {
      confirmBtn.disabled = !audit.can_publish;
    }
  } catch (err) {
    showToast(extractApiErrorMessage(err, 'No fue posible ejecutar la verificación previa.'), true);
  }
}

export async function openPreflightAndPublishFlow(): Promise<void> {
  const state = getPagesState();
  // Si existen cambios locales sin guardar, validar y autoguardar borrador primero (FR-010)
  if (hasUnsavedChanges(state.activePage)) {
    const savedOk = await saveActivePageDraft(true);
    if (!savedOk) {
      return;
    }
  }
  openDialog('modal-pages-publish-audit');
  await refreshPreflightModal();
}

async function confirmPublishExecution(): Promise<void> {
  const state = getPagesState();
  const scopeSelect = document.getElementById('publish-scope-select') as HTMLSelectElement | null;
  const isBulk = scopeSelect?.value === 'all';

  try {
    let response;
    if (isBulk) {
      const revisions = getPendingRevisionMap();
      response = await api.publishStorefrontPages({
        page_key: null,
        expected_revisions: revisions,
      });
    } else {
      const server = getServerPage(state.activePage);
      if (!server) return;
      response = await api.publishStorefrontPages({
        page_key: state.activePage,
        expected_revision_id: server.revision_id,
      });
    }

    setServerPagesResponse(response);
    clearLegalRenumberNotice(state.activePage);
    renderAllPageEditors();

    const publishedContactPhone = response.pages.contacto?.published_payload?.whatsapp?.phone_e164;
    if (publishedContactPhone) {
      setOfficialWhatsAppPhone(publishedContactPhone);
    }
    notifyPagesPublished();
    closeDialog('modal-pages-publish-audit');
    showToast('Cambios publicados y reflejados en el Storefront público.', false);
  } catch (err) {
    closeDialog('modal-pages-publish-audit');
    if (isConcurrencyError(err)) {
      handleConcurrencyConflict(err);
      return;
    }
    const msg = extractApiErrorMessage(err, 'No fue posible publicar los cambios.');
    showErrorAlert(msg);
    showToast(msg, true);
  }
}

async function confirmDiscardExecution(): Promise<void> {
  const state = getPagesState();
  const pageKey = state.activePage;
  const server = getServerPage(pageKey);
  if (!server) return;

  try {
    if (server.has_pending_draft) {
      const response = await api.discardStorefrontPageDraft({
        page_key: pageKey,
        expected_revision_id: server.revision_id,
      });
      setServerPagesResponse(response);
    } else {
      revertLocalEdits(pageKey);
    }
    clearLegalRenumberNotice(pageKey);
    renderAllPageEditors();
    closeDialog('modal-pages-discard');
    showToast(`Cambios y borrador de ${PAGE_LABELS[pageKey]} descartados.`, false);
  } catch (err) {
    closeDialog('modal-pages-discard');
    if (isConcurrencyError(err)) {
      handleConcurrencyConflict(err);
      return;
    }
    const msg = extractApiErrorMessage(err, 'Error al descartar borrador.');
    showErrorAlert(msg);
    showToast(msg, true);
  }
}

// ============================================================================
// Navegación entre Pestañas con Guardia de Cambios sin Guardar + #cuidados
// ============================================================================

let pendingNavigationTarget: { pageKey: StorefrontPageKey; focusRetracto: boolean } | null = null;
let pendingExternalHref: string | null = null;
let pendingCuidadosAction: (() => void) | null = null;

function requestTabSwitch(targetKey: StorefrontPageKey, focusRetracto = false): void {
  const state = getPagesState();
  if (state.activePage === targetKey && !focusRetracto) return;

  if (state.activePage !== targetKey && hasUnsavedChanges(state.activePage)) {
    pendingNavigationTarget = { pageKey: targetKey, focusRetracto };
    openDialog('modal-pages-unsaved');
    return;
  }

  setActivePage(targetKey, focusRetracto);
  renderAllPageEditors();
  focusRetractoClauseIfRequested();
}

function requestCuidadosConfirmation(onConfirm: () => void, onCancel?: () => void): void {
  pendingCuidadosAction = onConfirm;
  const cancelBtn = document.getElementById('btn-cancel-cuidados-change');
  if (cancelBtn) {
    cancelBtn.onclick = () => {
      pendingCuidadosAction = null;
      closeDialog('modal-pages-cuidados-warning');
      onCancel?.();
    };
  }
  openDialog('modal-pages-cuidados-warning');
}

// ============================================================================
// Delegación de Eventos de Edición y CRUD por Página
// ============================================================================

function handleEditorInput(target: EventTarget | null): void {
  if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
  const pageKey = target.dataset.pageKey as StorefrontPageKey | undefined;
  const path = target.dataset.fieldPath;
  if (!pageKey || !path) return;

  // Caso especial: alteración del ancla 'cuidados' en Preguntas Frecuentes (FR-006)
  if (pageKey === 'preguntas_frecuentes' && target.dataset.faqAnchorIndex !== undefined) {
    const prevAnchor = target.dataset.prevAnchor || '';
    const nextVal = target.value.trim();
    if (prevAnchor === 'cuidados' && nextVal !== 'cuidados') {
      const catIdx = Number.parseInt(target.dataset.faqAnchorIndex, 10);
      requestCuidadosConfirmation(
        () => {
          updateWorkingDraft('preguntas_frecuentes', (d) => {
            d.categories[catIdx].anchor_id = nextVal || null;
          });
          renderPageEditor('preguntas_frecuentes');
          updatePagesStatusUi();
        },
        () => {
          target.value = 'cuidados';
          updateFieldCounterElement(target);
        }
      );
      return;
    }
  }

  const nextValue: unknown =
    target instanceof HTMLInputElement && target.type === 'checkbox'
      ? target.checked
      : target.value;

  const prevPhoneChanged = getPagesState().contactPhoneChanged;

  updateWorkingDraft(pageKey, (draft) => {
    setNestedPath(draft as unknown as Record<string, any>, path, nextValue);
  });

  if (target instanceof HTMLInputElement && target.type === 'checkbox') {
    renderPageEditor(pageKey);
  } else if (pageKey === 'contacto' && getPagesState().contactPhoneChanged !== prevPhoneChanged) {
    renderPageEditor('contacto');
  } else {
    updateFieldCounterElement(target);
  }
  updatePagesStatusUi();
}

function handleEditorChange(target: EventTarget | null): void {
  if (!(target instanceof HTMLSelectElement)) return;
  if (target.dataset.action !== 'faq-reassign-item') return;

  const fromCat = Number.parseInt(target.dataset.catIndex || '-1', 10);
  const itemIdx = Number.parseInt(target.dataset.itemIndex || '-1', 10);
  const toCat = Number.parseInt(target.value, 10);
  if (fromCat < 0 || itemIdx < 0 || toCat < 0 || fromCat === toCat) return;

  const current = getWorkingDraft('preguntas_frecuentes');
  if (!current) return;
  if (current.categories[fromCat].items.length <= 1) {
    showToast(
      'Cada categoría debe conservar al menos 1 pregunta. Agrega otra pregunta antes de mover la única existente.',
      true
    );
    target.value = String(fromCat);
    return;
  }

  updateWorkingDraft('preguntas_frecuentes', (d) => {
    const [moved] = d.categories[fromCat].items.splice(itemIdx, 1);
    if (moved) {
      d.categories[toCat].items.push(moved);
    }
  });
  renderPageEditor('preguntas_frecuentes');
  updatePagesStatusUi();
}

function handleEditorActionClick(btn: HTMLElement): void {
  const action = btn.dataset.action;
  if (!action) return;

  if (action === 'about-add-para') {
    updateWorkingDraft('nosotros', (d: AboutPagePayload) => {
      if (d.story.paragraphs.length < 6) d.story.paragraphs.push('Nuevo párrafo narrativo.');
    });
    renderPageEditor('nosotros');
  } else if (action === 'about-delete-para') {
    const idx = Number.parseInt(btn.dataset.index || '-1', 10);
    updateWorkingDraft('nosotros', (d: AboutPagePayload) => {
      if (d.story.paragraphs.length > 1 && idx >= 0) d.story.paragraphs.splice(idx, 1);
    });
    renderPageEditor('nosotros');
  } else if (action === 'about-move-para') {
    const idx = Number.parseInt(btn.dataset.index || '-1', 10);
    const dir = Number.parseInt(btn.dataset.dir || '0', 10);
    updateWorkingDraft('nosotros', (d: AboutPagePayload) => {
      moveArrayItem(d.story.paragraphs, idx, dir);
    });
    renderPageEditor('nosotros');
  } else if (action === 'about-add-pillar') {
    updateWorkingDraft('nosotros', (d: AboutPagePayload) => {
      if (d.ethics.pillars.length < 6) {
        d.ethics.pillars.push({
          id: `pillar-${Date.now()}`,
          title: 'Nuevo Pilar',
          description: 'Descripción del pilar ético.',
        });
      }
    });
    renderPageEditor('nosotros');
  } else if (action === 'about-delete-pillar') {
    const idx = Number.parseInt(btn.dataset.index || '-1', 10);
    updateWorkingDraft('nosotros', (d: AboutPagePayload) => {
      if (d.ethics.pillars.length > 1 && idx >= 0) d.ethics.pillars.splice(idx, 1);
    });
    renderPageEditor('nosotros');
  } else if (action === 'about-move-pillar') {
    const idx = Number.parseInt(btn.dataset.index || '-1', 10);
    const dir = Number.parseInt(btn.dataset.dir || '0', 10);
    updateWorkingDraft('nosotros', (d: AboutPagePayload) => {
      moveArrayItem(d.ethics.pillars, idx, dir);
    });
    renderPageEditor('nosotros');
  } else if (action === 'contact-add-channel') {
    updateWorkingDraft('contacto', (d: ContactPagePayload) => {
      if (d.secondary_channels.length < 6) {
        d.secondary_channels.push({
          id: `channel-${Date.now()}`,
          title: 'Nuevo Canal',
          description: 'Descripción del canal de atención.',
          email_label: 'Correo:',
          email: 'contacto@zaven.co',
          response_time_label: null,
          response_time_value: null,
          shortcut_label: null,
          shortcut_destination: null,
        });
      }
    });
    renderPageEditor('contacto');
  } else if (action === 'contact-delete-channel') {
    const idx = Number.parseInt(btn.dataset.index || '-1', 10);
    updateWorkingDraft('contacto', (d: ContactPagePayload) => {
      if (d.secondary_channels.length > 1 && idx >= 0) d.secondary_channels.splice(idx, 1);
    });
    renderPageEditor('contacto');
  } else if (action === 'contact-move-channel') {
    const idx = Number.parseInt(btn.dataset.index || '-1', 10);
    const dir = Number.parseInt(btn.dataset.dir || '0', 10);
    updateWorkingDraft('contacto', (d: ContactPagePayload) => {
      moveArrayItem(d.secondary_channels, idx, dir);
    });
    renderPageEditor('contacto');
  } else if (action === 'faq-add-cat') {
    updateWorkingDraft('preguntas_frecuentes', (d: FaqPagePayload) => {
      if (d.categories.length < 15) {
        d.categories.push({
          id: `cat-${Date.now()}`,
          name: 'Nueva Categoría',
          anchor_id: null,
          items: [
            {
              id: `faq-${Date.now()}`,
              question: '¿Nueva pregunta?',
              answer: 'Respuesta detallada.',
            },
          ],
        });
      }
    });
    renderPageEditor('preguntas_frecuentes');
  } else if (action === 'faq-delete-cat') {
    const catIdx = Number.parseInt(btn.dataset.catIndex || '-1', 10);
    const draft = getWorkingDraft('preguntas_frecuentes');
    if (!draft || draft.categories.length <= 1 || catIdx < 0) return;

    const doDelete = () => {
      updateWorkingDraft('preguntas_frecuentes', (d: FaqPagePayload) => {
        if (d.categories.length > 1) d.categories.splice(catIdx, 1);
      });
      renderPageEditor('preguntas_frecuentes');
      updatePagesStatusUi();
    };

    if (draft.categories[catIdx].anchor_id === 'cuidados') {
      requestCuidadosConfirmation(doDelete);
      return;
    }
    doDelete();
  } else if (action === 'faq-move-cat') {
    const catIdx = Number.parseInt(btn.dataset.catIndex || '-1', 10);
    const dir = Number.parseInt(btn.dataset.dir || '0', 10);
    updateWorkingDraft('preguntas_frecuentes', (d: FaqPagePayload) => {
      moveArrayItem(d.categories, catIdx, dir);
    });
    renderPageEditor('preguntas_frecuentes');
  } else if (action === 'faq-add-item') {
    const catIdx = Number.parseInt(btn.dataset.catIndex || '-1', 10);
    updateWorkingDraft('preguntas_frecuentes', (d: FaqPagePayload) => {
      if (d.categories[catIdx] && d.categories[catIdx].items.length < 30) {
        d.categories[catIdx].items.push({
          id: `faq-${Date.now()}`,
          question: '¿Nueva pregunta?',
          answer: 'Respuesta clara y concisa.',
        });
      }
    });
    renderPageEditor('preguntas_frecuentes');
  } else if (action === 'faq-delete-item') {
    const catIdx = Number.parseInt(btn.dataset.catIndex || '-1', 10);
    const itemIdx = Number.parseInt(btn.dataset.itemIndex || '-1', 10);
    updateWorkingDraft('preguntas_frecuentes', (d: FaqPagePayload) => {
      if (d.categories[catIdx] && d.categories[catIdx].items.length > 1) {
        d.categories[catIdx].items.splice(itemIdx, 1);
      }
    });
    renderPageEditor('preguntas_frecuentes');
  } else if (action === 'faq-move-item') {
    const catIdx = Number.parseInt(btn.dataset.catIndex || '-1', 10);
    const itemIdx = Number.parseInt(btn.dataset.itemIndex || '-1', 10);
    const dir = Number.parseInt(btn.dataset.dir || '0', 10);
    updateWorkingDraft('preguntas_frecuentes', (d: FaqPagePayload) => {
      if (d.categories[catIdx]) moveArrayItem(d.categories[catIdx].items, itemIdx, dir);
    });
    renderPageEditor('preguntas_frecuentes');
  } else if (action.startsWith('legal-')) {
    const pageKey = btn.dataset.pageKey as 'politica_de_privacidad' | 'terminos_y_condiciones';
    const secIdx = Number.parseInt(btn.dataset.secIndex || '-1', 10);
    if (!pageKey) return;

    if (action === 'legal-add-section') {
      updateWorkingDraft(pageKey, (d: LegalPagePayload) => {
        if (d.sections.length < 25) {
          d.sections.push({
            id: `sec-${Date.now()}`,
            title: 'Nueva Cláusula',
            anchor_id: null,
            is_protected: false,
            paragraphs: ['Redacción de la cláusula legal.'],
            items: [],
          });
        }
      });
      markLegalRenumberNotice(pageKey);
      renderPageEditor(pageKey);
    } else if (action === 'legal-delete-section') {
      updateWorkingDraft(pageKey, (d: LegalPagePayload) => {
        const target = d.sections[secIdx];
        if (!target || target.is_protected || target.anchor_id === 'retracto') return;
        if (d.sections.length > 1) d.sections.splice(secIdx, 1);
      });
      markLegalRenumberNotice(pageKey);
      renderPageEditor(pageKey);
    } else if (action === 'legal-move-section') {
      const dir = Number.parseInt(btn.dataset.dir || '0', 10);
      updateWorkingDraft(pageKey, (d: LegalPagePayload) => {
        moveArrayItem(d.sections, secIdx, dir);
      });
      markLegalRenumberNotice(pageKey);
      renderPageEditor(pageKey);
    } else if (action === 'legal-add-para') {
      updateWorkingDraft(pageKey, (d: LegalPagePayload) => {
        if (d.sections[secIdx] && d.sections[secIdx].paragraphs.length < 15) {
          d.sections[secIdx].paragraphs.push('Nuevo párrafo legal.');
        }
      });
      renderPageEditor(pageKey);
    } else if (action === 'legal-delete-para') {
      const paraIdx = Number.parseInt(btn.dataset.paraIndex || '-1', 10);
      updateWorkingDraft(pageKey, (d: LegalPagePayload) => {
        const sec = d.sections[secIdx];
        if (sec && (sec.paragraphs.length > 1 || sec.items.length > 0)) {
          sec.paragraphs.splice(paraIdx, 1);
        }
      });
      renderPageEditor(pageKey);
    } else if (action === 'legal-move-para') {
      const paraIdx = Number.parseInt(btn.dataset.paraIndex || '-1', 10);
      const dir = Number.parseInt(btn.dataset.dir || '0', 10);
      updateWorkingDraft(pageKey, (d: LegalPagePayload) => {
        if (d.sections[secIdx]) moveArrayItem(d.sections[secIdx].paragraphs, paraIdx, dir);
      });
      renderPageEditor(pageKey);
    } else if (action === 'legal-add-item') {
      updateWorkingDraft(pageKey, (d: LegalPagePayload) => {
        if (d.sections[secIdx] && d.sections[secIdx].items.length < 20) {
          d.sections[secIdx].items.push({
            id: `item-${Date.now()}`,
            label: null,
            content: 'Detalle de condición o punto.',
          });
        }
      });
      renderPageEditor(pageKey);
    } else if (action === 'legal-delete-item') {
      const itemIdx = Number.parseInt(btn.dataset.itemIndex || '-1', 10);
      updateWorkingDraft(pageKey, (d: LegalPagePayload) => {
        const sec = d.sections[secIdx];
        if (sec && (sec.items.length > 1 || sec.paragraphs.length > 0)) {
          sec.items.splice(itemIdx, 1);
        }
      });
      renderPageEditor(pageKey);
    } else if (action === 'legal-move-item') {
      const itemIdx = Number.parseInt(btn.dataset.itemIndex || '-1', 10);
      const dir = Number.parseInt(btn.dataset.dir || '0', 10);
      updateWorkingDraft(pageKey, (d: LegalPagePayload) => {
        if (d.sections[secIdx]) moveArrayItem(d.sections[secIdx].items, itemIdx, dir);
      });
      renderPageEditor(pageKey);
    }
  }

  updatePagesStatusUi();
}

// ============================================================================
// Inicialización Global del Módulo /admin/pages
// ============================================================================

export function initPagesModule(): void {
  const workspace = document.querySelector('.pages-admin-workspace');
  if (!workspace) return;

  initLinkInsertModal();

  // Tabs de las 5 páginas + navegación por teclado WAI-ARIA + acceso directo #retracto
  const pageTabs = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-page-tab]'));
  pageTabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => {
      const key = tab.dataset.pageTab as StorefrontPageKey | undefined;
      if (key) requestTabSwitch(key, false);
    });
    tab.addEventListener('keydown', (ev: KeyboardEvent) => {
      let nextIdx: number | null = null;
      if (ev.key === 'ArrowRight') nextIdx = (idx + 1) % pageTabs.length;
      else if (ev.key === 'ArrowLeft') nextIdx = (idx - 1 + pageTabs.length) % pageTabs.length;
      else if (ev.key === 'Home') nextIdx = 0;
      else if (ev.key === 'End') nextIdx = pageTabs.length - 1;
      if (nextIdx === null) return;
      ev.preventDefault();
      const targetTab = pageTabs[nextIdx];
      targetTab.focus();
      const key = targetTab.dataset.pageTab as StorefrontPageKey | undefined;
      if (key) requestTabSwitch(key, false);
    });
  });

  // Interceptar navegación desde el menú lateral si hay cambios locales sin guardar (FR-014)
  document.querySelectorAll<HTMLAnchorElement>('#admin-sidebar a.nav-item').forEach((link) => {
    link.addEventListener('click', (ev: MouseEvent) => {
      if (!hasUnsavedChanges()) return;
      const href = link.getAttribute('href');
      if (!href || href === '/admin/pages') return;
      ev.preventDefault();
      pendingNavigationTarget = null;
      pendingExternalHref = href;
      openDialog('modal-pages-unsaved');
    });
  });

  document.getElementById('btn-shortcut-retracto')?.addEventListener('click', () => {
    requestTabSwitch('terminos_y_condiciones', true);
  });

  // Botones de cabecera
  document.getElementById('btn-pages-preview')?.addEventListener('click', openDraftPreviewModal);
  document.getElementById('btn-pages-save-draft')?.addEventListener('click', () => {
    void saveActivePageDraft(false);
  });
  document.getElementById('btn-pages-discard')?.addEventListener('click', () => {
    openDialog('modal-pages-discard');
  });
  document.getElementById('btn-pages-publish')?.addEventListener('click', () => {
    void openPreflightAndPublishFlow();
  });
  document.getElementById('btn-pages-retry')?.addEventListener('click', () => {
    void loadStorefrontPages();
  });

  // Modal de Vista Previa (Claro / Oscuro)
  const applyPreviewTheme = (theme: 'dark' | 'light') => {
    setPreviewTheme(theme);
    const darkBtn = document.getElementById('btn-preview-theme-dark');
    const lightBtn = document.getElementById('btn-preview-theme-light');
    darkBtn?.classList.toggle('active', theme === 'dark');
    darkBtn?.setAttribute('aria-pressed', String(theme === 'dark'));
    lightBtn?.classList.toggle('active', theme === 'light');
    lightBtn?.setAttribute('aria-pressed', String(theme === 'light'));

    const state = getPagesState();
    const draft = getWorkingDraft(state.activePage);
    const canvas = document.getElementById('pages-preview-canvas');
    if (draft && canvas) {
      renderStructuredDraftPreview(canvas, state.activePage, draft, theme);
    }
  };
  document.getElementById('btn-preview-theme-dark')?.addEventListener('click', () => applyPreviewTheme('dark'));
  document.getElementById('btn-preview-theme-light')?.addEventListener('click', () => applyPreviewTheme('light'));
  document.getElementById('btn-close-pages-preview')?.addEventListener('click', () => {
    closeDialog('modal-pages-preview');
  });

  // Modal de Publicación / Preflight
  document.getElementById('publish-scope-select')?.addEventListener('change', () => {
    void refreshPreflightModal();
  });
  document.getElementById('btn-cancel-pages-publish')?.addEventListener('click', () => {
    closeDialog('modal-pages-publish-audit');
  });
  document.getElementById('btn-confirm-pages-publish')?.addEventListener('click', () => {
    void confirmPublishExecution();
  });

  // Modal de Descarte
  document.getElementById('btn-cancel-pages-discard')?.addEventListener('click', () => {
    closeDialog('modal-pages-discard');
  });
  document.getElementById('btn-confirm-pages-discard')?.addEventListener('click', () => {
    void confirmDiscardExecution();
  });

  // Modal de Cambios sin Guardar
  document.getElementById('btn-pages-stay-editing')?.addEventListener('click', () => {
    pendingNavigationTarget = null;
    pendingExternalHref = null;
    closeDialog('modal-pages-unsaved');
  });
  document.getElementById('btn-pages-discard-and-leave')?.addEventListener('click', () => {
    const current = getPagesState().activePage;
    revertLocalEdits(current);
    closeDialog('modal-pages-unsaved');
    if (pendingExternalHref) {
      const dest = pendingExternalHref;
      pendingExternalHref = null;
      window.location.assign(dest);
      return;
    }
    if (pendingNavigationTarget) {
      const { pageKey, focusRetracto } = pendingNavigationTarget;
      pendingNavigationTarget = null;
      setActivePage(pageKey, focusRetracto);
      renderAllPageEditors();
      focusRetractoClauseIfRequested();
    }
  });

  // Modal de Conflicto de Concurrencia (HTTP 409)
  document.getElementById('btn-concurrency-keep-local')?.addEventListener('click', () => {
    closeDialog('modal-pages-concurrency');
  });
  document.getElementById('btn-concurrency-reload')?.addEventListener('click', () => {
    closeDialog('modal-pages-concurrency');
    void loadStorefrontPages();
  });

  // Modal de Advertencia #cuidados
  document.getElementById('btn-confirm-cuidados-change')?.addEventListener('click', () => {
    const fn = pendingCuidadosAction;
    pendingCuidadosAction = null;
    closeDialog('modal-pages-cuidados-warning');
    fn?.();
  });

  // Delegación de eventos dentro de los editores
  const contentHost = document.getElementById('pages-content');
  contentHost?.addEventListener('input', (ev) => handleEditorInput(ev.target));
  contentHost?.addEventListener('change', (ev) => {
    handleEditorChange(ev.target);
    if (ev.target instanceof HTMLInputElement && ev.target.type === 'date') {
      renderPageEditor(getPagesState().activePage);
      updatePagesStatusUi();
    }
  });
  contentHost?.addEventListener('click', (ev) => {
    const target = ev.target as HTMLElement | null;
    const rtBtn = target?.closest<HTMLElement>('.rt-btn');
    if (rtBtn) {
      handleRichTextToolbarClick(rtBtn);
      return;
    }
    const actionBtn = target?.closest<HTMLElement>('[data-action]');
    if (actionBtn && actionBtn.tagName === 'BUTTON') {
      handleEditorActionClick(actionBtn);
    }
  });

  // Preservación de sesión ante caducidad y purga en cierre de sesión (FR-014)
  window.addEventListener('zaven:auth-expired', () => {
    saveSessionRecovery(SessionManager.getOperator());
  });
  document.getElementById('btn-logout')?.addEventListener('click', () => {
    purgeSessionRecovery(null);
  });

  // Protección de salida del navegador con cambios sin guardar
  window.addEventListener('beforeunload', (ev: BeforeUnloadEvent) => {
    if (hasUnsavedChanges()) {
      ev.preventDefault();
    }
  });

  void loadStorefrontPages();
}
