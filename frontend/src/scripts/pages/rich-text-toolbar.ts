/**
 * Barra de herramientas guiada no técnica para la gramática cerrada de formato
 * enriquecido (`**negrita**`, `` `notación técnica` ``, `[texto](destino)`)
 * (034-storefront-pages-cms · FR-012 / contracts/inline-rich-text-grammar.md).
 */
import { validateSafeLinkDestination } from '../../lib/safe-rich-text';

export type ToolbarRichMode = 'bold_only' | 'legal';

export function wrapTextareaSelection(
  textarea: HTMLTextAreaElement,
  prefix: string,
  suffix: string,
  placeholder: string
): string {
  const start = textarea.selectionStart ?? textarea.value.length;
  const end = textarea.selectionEnd ?? textarea.value.length;
  const selected = textarea.value.slice(start, end) || placeholder;
  const nextValue =
    textarea.value.slice(0, start) + prefix + selected + suffix + textarea.value.slice(end);
  textarea.value = nextValue;
  const cursorStart = start + prefix.length;
  const cursorEnd = cursorStart + selected.length;
  textarea.focus();
  if (typeof textarea.setSelectionRange === 'function') {
    textarea.setSelectionRange(cursorStart, cursorEnd);
  }
  textarea.dispatchEvent(new Event('input', { bubbles: true }));
  return nextValue;
}

export function insertMarkdownLinkIntoTextarea(
  textarea: HTMLTextAreaElement,
  label: string,
  destination: string
): string | null {
  const cleanLabel = label.trim();
  const cleanDest = destination.trim();
  if (!cleanLabel || !validateSafeLinkDestination(cleanDest)) {
    return null;
  }
  const start = textarea.selectionStart ?? textarea.value.length;
  const end = textarea.selectionEnd ?? textarea.value.length;
  const snippet = `[${cleanLabel}](${cleanDest})`;
  const nextValue = textarea.value.slice(0, start) + snippet + textarea.value.slice(end);
  textarea.value = nextValue;
  const pos = start + snippet.length;
  textarea.focus();
  if (typeof textarea.setSelectionRange === 'function') {
    textarea.setSelectionRange(pos, pos);
  }
  textarea.dispatchEvent(new Event('input', { bubbles: true }));
  return nextValue;
}

/**
 * Genera el marcado HTML de la barra de herramientas accesible (mín. 44x44 px)
 * vinculada a un textarea por su `targetId`.
 */
export function renderRichTextToolbarHtml(targetId: string, mode: ToolbarRichMode): string {
  const legalButtons =
    mode === 'legal'
      ? `
        <button
          type="button"
          class="rt-btn"
          data-rt-action="code"
          data-rt-target="${targetId}"
          aria-label="Aplicar notación técnica"
          title="Notación técnica (\`código\`)"
        >
          <code>&lt;/&gt;</code> <span>Notación técnica</span>
        </button>
        <button
          type="button"
          class="rt-btn"
          data-rt-action="link"
          data-rt-target="${targetId}"
          aria-label="Insertar enlace seguro"
          title="Insertar enlace seguro (/, #, https://, mailto:)"
        >
          <span>🔗 Insertar enlace</span>
        </button>
      `
      : '';

  return `
    <div class="rich-text-toolbar" role="toolbar" aria-label="Formato enriquecido guiado">
      <button
        type="button"
        class="rt-btn"
        data-rt-action="bold"
        data-rt-target="${targetId}"
        aria-label="Aplicar negrita"
        title="Aplicar negrita (**texto**)"
      >
        <strong>B</strong> <span>Negrita</span>
      </button>
      ${legalButtons}
    </div>
  `;
}

let activeLinkTargetTextarea: HTMLTextAreaElement | null = null;

/**
 * Vincula los eventos del modal guiado de inserción de enlaces seguros (#modal-pages-link-insert).
 */
export function initLinkInsertModal(): void {
  const modal = document.getElementById('modal-pages-link-insert') as HTMLDialogElement | null;
  const labelInput = document.getElementById('link-insert-label') as HTMLInputElement | null;
  const destInput = document.getElementById('link-insert-dest') as HTMLInputElement | null;
  const errorEl = document.getElementById('link-insert-error');
  const confirmBtn = document.getElementById('btn-confirm-link-insert') as HTMLButtonElement | null;
  const cancelBtn = document.getElementById('btn-cancel-link-insert');

  if (!modal || !labelInput || !destInput || !confirmBtn) return;

  const validateLive = (): boolean => {
    const labelOk = labelInput.value.trim().length > 0;
    const dest = destInput.value.trim();
    const destOk = validateSafeLinkDestination(dest);

    if (errorEl) {
      if (!dest) {
        errorEl.textContent = '';
        errorEl.classList.add('hidden');
      } else if (!destOk) {
        errorEl.textContent =
          'Destino no permitido. Usa una ruta interna (/ruta), ancla (#retracto), https:// o mailto:.';
        errorEl.classList.remove('hidden');
      } else {
        errorEl.textContent = '';
        errorEl.classList.add('hidden');
      }
    }
    confirmBtn.disabled = !(labelOk && destOk);
    return labelOk && destOk;
  };

  labelInput.oninput = validateLive;
  destInput.oninput = validateLive;

  cancelBtn?.addEventListener('click', () => {
    activeLinkTargetTextarea = null;
    modal.close();
  });

  confirmBtn.onclick = () => {
    if (!activeLinkTargetTextarea || !validateLive()) return;
    insertMarkdownLinkIntoTextarea(activeLinkTargetTextarea, labelInput.value, destInput.value);
    activeLinkTargetTextarea = null;
    modal.close();
  };
}

/**
 * Maneja clics delegados sobre cualquier botón `.rt-btn` dentro de un contenedor de formulario.
 */
export function handleRichTextToolbarClick(btn: HTMLElement): void {
  const action = btn.dataset.rtAction;
  const targetId = btn.dataset.rtTarget;
  if (!action || !targetId) return;

  const textarea = document.getElementById(targetId) as HTMLTextAreaElement | null;
  if (!textarea) return;

  if (action === 'bold') {
    wrapTextareaSelection(textarea, '**', '**', 'texto destacado');
    return;
  }
  if (action === 'code') {
    wrapTextareaSelection(textarea, '`', '`', 'codigo_tecnico');
    return;
  }
  if (action === 'link') {
    const modal = document.getElementById('modal-pages-link-insert') as HTMLDialogElement | null;
    const labelInput = document.getElementById('link-insert-label') as HTMLInputElement | null;
    const destInput = document.getElementById('link-insert-dest') as HTMLInputElement | null;
    const errorEl = document.getElementById('link-insert-error');
    const confirmBtn = document.getElementById('btn-confirm-link-insert') as HTMLButtonElement | null;

    if (!modal || !labelInput || !destInput) return;

    activeLinkTargetTextarea = textarea;
    const start = textarea.selectionStart ?? 0;
    const end = textarea.selectionEnd ?? 0;
    labelInput.value = textarea.value.slice(start, end).trim();
    destInput.value = '';
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.classList.add('hidden');
    }
    if (confirmBtn) confirmBtn.disabled = true;
    if (typeof modal.showModal === 'function') {
      modal.showModal();
    } else {
      modal.setAttribute('open', 'true');
    }
    labelInput.focus();
  }
}
