/**
 * Renderizador de formularios CRUD completos para las 5 páginas administrables
 * en /admin/pages (034-storefront-pages-cms · US1..US5, FR-004..FR-010, FR-012).
 *
 * Incluye contadores de caracteres en vivo con alerta preventiva al >= 90%,
 * barra de herramientas guiada no técnica, protección visual de #retracto,
 * aviso de referencias numéricas internas y recordatorio sobre prosa legal en Contacto.
 */
import { escapeHtml } from '../../lib/html';
import { formatLegalDateEs } from '../../lib/safe-rich-text';
import { renderRichTextToolbarHtml } from './rich-text-toolbar';
import {
  getGlobalEditorialStatus,
  getPageEditorialStatus,
  getPagesState,
  getWorkingDraft,
  PAGE_KEYS_ORDER,
} from './state';
import type {
  AboutPagePayload,
  ContactPagePayload,
  FaqPagePayload,
  LegalPagePayload,
  PageEditorialStatus,
  StorefrontPageKey,
} from '../../types/pages';

const STATUS_LABELS: Record<PageEditorialStatus, string> = {
  published: 'Publicado',
  local_unsaved: 'Cambios locales sin guardar',
  pending_draft: 'Borrador pendiente de publicar',
};

const TAB_PILL_LABELS: Record<PageEditorialStatus, string> = {
  published: 'Publicado',
  local_unsaved: 'Sin guardar',
  pending_draft: 'Borrador',
};

export function renderCharacterCounterHtml(length: number, maxLength: number): string {
  const ratio = maxLength > 0 ? length / maxLength : 0;
  let cls = 'field-counter';
  let suffix = '';
  if (length > maxLength) {
    cls += ' counter-over';
    suffix = ' · Excede el límite';
  } else if (ratio >= 0.9) {
    cls += ' counter-warning';
    suffix = ' · Cerca del límite (≥90%)';
  }
  return `<span class="${cls}" data-char-counter data-max="${maxLength}">${length} / ${maxLength}${suffix}</span>`;
}

export function updateFieldCounterElement(input: HTMLInputElement | HTMLTextAreaElement): void {
  const max = Number.parseInt(input.dataset.max || input.getAttribute('maxlength') || '0', 10);
  if (!max) return;
  const group = input.closest('.field-group');
  const counterEl = group?.querySelector<HTMLElement>('[data-char-counter]');
  if (!counterEl) return;

  const len = input.value.length;
  const ratio = len / max;
  counterEl.className = 'field-counter';
  let suffix = '';
  if (len > max) {
    counterEl.classList.add('counter-over');
    suffix = ' · Excede el límite';
  } else if (ratio >= 0.9) {
    counterEl.classList.add('counter-warning');
    suffix = ' · Cerca del límite (≥90%)';
  }
  counterEl.textContent = `${len} / ${max}${suffix}`;
}

function textFieldHtml(opts: {
  id: string;
  label: string;
  value: string | null | undefined;
  max: number;
  required?: boolean;
  path: string;
  pageKey: StorefrontPageKey;
  placeholder?: string;
  readonly?: boolean;
  extraAttrs?: string;
  inputType?: 'text' | 'email' | 'date';
  helperText?: string;
}): string {
  const val = opts.value ?? '';
  const type = opts.inputType || 'text';
  const counter = type === 'date' ? '' : renderCharacterCounterHtml(val.length, opts.max);
  return `
    <div class="field-group">
      <div class="field-label-row">
        <label for="${opts.id}" class="form-label">
          ${escapeHtml(opts.label)}${opts.required ? ' *' : ''}
        </label>
        ${counter}
      </div>
      <input
        type="${type}"
        id="${opts.id}"
        class="form-input"
        value="${escapeHtml(val)}"
        ${type !== 'date' ? `maxlength="${opts.max}" data-max="${opts.max}"` : ''}
        ${opts.required ? 'required' : ''}
        ${opts.readonly ? 'readonly aria-readonly="true"' : ''}
        ${opts.placeholder ? `placeholder="${escapeHtml(opts.placeholder)}"` : ''}
        data-page-key="${opts.pageKey}"
        data-field-path="${escapeHtml(opts.path)}"
        ${opts.extraAttrs || ''}
      />
      ${opts.helperText ? `<small class="field-helper">${escapeHtml(opts.helperText)}</small>` : ''}
    </div>
  `;
}

function textareaFieldHtml(opts: {
  id: string;
  label: string;
  value: string | null | undefined;
  max: number;
  required?: boolean;
  path: string;
  pageKey: StorefrontPageKey;
  rows?: number;
  richMode?: 'bold_only' | 'legal' | 'plain';
}): string {
  const val = opts.value ?? '';
  const toolbar =
    opts.richMode && opts.richMode !== 'plain'
      ? renderRichTextToolbarHtml(opts.id, opts.richMode)
      : '';
  return `
    <div class="field-group">
      <div class="field-label-row">
        <label for="${opts.id}" class="form-label">
          ${escapeHtml(opts.label)}${opts.required ? ' *' : ''}
        </label>
        ${renderCharacterCounterHtml(val.length, opts.max)}
      </div>
      ${toolbar}
      <textarea
        id="${opts.id}"
        class="form-textarea"
        rows="${opts.rows ?? 3}"
        maxlength="${opts.max}"
        data-max="${opts.max}"
        ${opts.required ? 'required' : ''}
        data-page-key="${opts.pageKey}"
        data-field-path="${escapeHtml(opts.path)}"
      >${escapeHtml(val)}</textarea>
    </div>
  `;
}

function renderSeoBlock(pageKey: StorefrontPageKey, seo: { title: string; description: string }): string {
  return `
    <fieldset class="pages-fieldset">
      <div class="pages-fieldset-header">
        <h3 class="pages-fieldset-title">Metadatos para Buscadores (SEO)</h3>
      </div>
      <div class="pages-row-2">
        ${textFieldHtml({
          id: `${pageKey}-seo-title`,
          label: 'Título SEO',
          value: seo.title,
          max: 100,
          required: true,
          path: 'seo.title',
          pageKey,
        })}
        ${textFieldHtml({
          id: `${pageKey}-seo-desc`,
          label: 'Descripción SEO',
          value: seo.description,
          max: 220,
          required: true,
          path: 'seo.description',
          pageKey,
        })}
      </div>
    </fieldset>
  `;
}

// ============================================================================
// 1. Editor de Nosotros (US1 · FR-004)
// ============================================================================

function renderAboutEditor(data: AboutPagePayload): string {
  const paragraphsHtml = data.story.paragraphs
    .map(
      (p, idx) => `
      <div class="pages-collection-card">
        <div class="pages-collection-card-header">
          <strong>Párrafo narrativo #${idx + 1}</strong>
          <div class="pages-item-actions">
            <button type="button" class="pages-icon-btn" data-action="about-move-para" data-index="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} aria-label="Subir párrafo ${idx + 1}">↑</button>
            <button type="button" class="pages-icon-btn" data-action="about-move-para" data-index="${idx}" data-dir="1" ${idx === data.story.paragraphs.length - 1 ? 'disabled' : ''} aria-label="Bajar párrafo ${idx + 1}">↓</button>
            <button type="button" class="pages-icon-btn danger" data-action="about-delete-para" data-index="${idx}" ${data.story.paragraphs.length <= 1 ? 'disabled' : ''} aria-label="Eliminar párrafo ${idx + 1}">Eliminar</button>
          </div>
        </div>
        ${textareaFieldHtml({
          id: `nosotros-para-${idx}`,
          label: 'Contenido del párrafo (admite negrita)',
          value: p,
          max: 600,
          required: true,
          path: `story.paragraphs.${idx}`,
          pageKey: 'nosotros',
          rows: 3,
          richMode: 'bold_only',
        })}
      </div>
    `
    )
    .join('');

  const pillarsHtml = data.ethics.pillars
    .map(
      (pillar, idx) => `
      <div class="pages-collection-card">
        <div class="pages-collection-card-header">
          <strong>Pilar ${String(idx + 1).padStart(2, '0')} (numeración automática)</strong>
          <div class="pages-item-actions">
            <button type="button" class="pages-icon-btn" data-action="about-move-pillar" data-index="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} aria-label="Subir pilar ${idx + 1}">↑</button>
            <button type="button" class="pages-icon-btn" data-action="about-move-pillar" data-index="${idx}" data-dir="1" ${idx === data.ethics.pillars.length - 1 ? 'disabled' : ''} aria-label="Bajar pilar ${idx + 1}">↓</button>
            <button type="button" class="pages-icon-btn danger" data-action="about-delete-pillar" data-index="${idx}" ${data.ethics.pillars.length <= 1 ? 'disabled' : ''} aria-label="Eliminar pilar ${idx + 1}">Eliminar</button>
          </div>
        </div>
        ${textFieldHtml({
          id: `nosotros-pillar-title-${idx}`,
          label: 'Título del pilar',
          value: pillar.title,
          max: 60,
          required: true,
          path: `ethics.pillars.${idx}.title`,
          pageKey: 'nosotros',
        })}
        ${textareaFieldHtml({
          id: `nosotros-pillar-desc-${idx}`,
          label: 'Descripción del pilar',
          value: pillar.description,
          max: 350,
          required: true,
          path: `ethics.pillars.${idx}.description`,
          pageKey: 'nosotros',
          rows: 3,
        })}
      </div>
    `
    )
    .join('');

  return `
    ${renderSeoBlock('nosotros', data.seo)}

    <fieldset class="pages-fieldset">
      <div class="pages-fieldset-header"><h3 class="pages-fieldset-title">Encabezado Editorial (Hero)</h3></div>
      <div class="pages-row-2">
        ${textFieldHtml({ id: 'nosotros-hero-tag', label: 'Etiqueta superior (opcional)', value: data.hero.tag, max: 40, path: 'hero.tag', pageKey: 'nosotros' })}
        ${textFieldHtml({ id: 'nosotros-hero-title', label: 'Título principal', value: data.hero.title, max: 100, required: true, path: 'hero.title', pageKey: 'nosotros' })}
      </div>
      ${textareaFieldHtml({ id: 'nosotros-hero-lead', label: 'Párrafo de bajada', value: data.hero.lead, max: 350, required: true, path: 'hero.lead', pageKey: 'nosotros', rows: 3 })}
    </fieldset>

    <fieldset class="pages-fieldset">
      <div class="pages-fieldset-header">
        <h3 class="pages-fieldset-title">Historia de Marca y Tarjeta Destacada (1–6 párrafos)</h3>
        <button type="button" class="pages-icon-btn" data-action="about-add-para" ${data.story.paragraphs.length >= 6 ? 'disabled' : ''}>+ Añadir párrafo</button>
      </div>
      ${textFieldHtml({ id: 'nosotros-story-title', label: 'Título de historia', value: data.story.title, max: 80, required: true, path: 'story.title', pageKey: 'nosotros' })}
      ${paragraphsHtml}
      <div class="pages-row-2">
        ${textFieldHtml({ id: 'nosotros-feat-metric', label: 'Cifra / Métrica (ej. 240g)', value: data.story.feature_card.metric, max: 20, required: true, path: 'story.feature_card.metric', pageKey: 'nosotros' })}
        ${textFieldHtml({ id: 'nosotros-feat-label', label: 'Etiqueta de tarjeta destacada', value: data.story.feature_card.label, max: 50, required: true, path: 'story.feature_card.label', pageKey: 'nosotros' })}
      </div>
      ${textareaFieldHtml({ id: 'nosotros-feat-desc', label: 'Descripción de tarjeta destacada', value: data.story.feature_card.description, max: 200, required: true, path: 'story.feature_card.description', pageKey: 'nosotros', rows: 2 })}
    </fieldset>

    <fieldset class="pages-fieldset">
      <div class="pages-fieldset-header">
        <h3 class="pages-fieldset-title">Pilares de Confección Ética (1–6 pilares)</h3>
        <button type="button" class="pages-icon-btn" data-action="about-add-pillar" ${data.ethics.pillars.length >= 6 ? 'disabled' : ''}>+ Añadir pilar</button>
      </div>
      <div class="pages-row-2">
        ${textFieldHtml({ id: 'nosotros-ethics-tag', label: 'Etiqueta (opcional)', value: data.ethics.tag, max: 40, path: 'ethics.tag', pageKey: 'nosotros' })}
        ${textFieldHtml({ id: 'nosotros-ethics-title', label: 'Título de sección', value: data.ethics.title, max: 80, required: true, path: 'ethics.title', pageKey: 'nosotros' })}
      </div>
      ${textareaFieldHtml({ id: 'nosotros-ethics-subtitle', label: 'Subtítulo (opcional)', value: data.ethics.subtitle, max: 260, path: 'ethics.subtitle', pageKey: 'nosotros', rows: 2 })}
      ${pillarsHtml}
    </fieldset>

    <fieldset class="pages-fieldset">
      <div class="pages-fieldset-header"><h3 class="pages-fieldset-title">Manifiesto y Llamado a la Acción (CTA)</h3></div>
      ${textareaFieldHtml({ id: 'nosotros-quote', label: 'Cita textual', value: data.manifesto.quote, max: 320, required: true, path: 'manifesto.quote', pageKey: 'nosotros', rows: 2 })}
      ${textFieldHtml({ id: 'nosotros-author', label: 'Autor / Atribución', value: data.manifesto.author, max: 80, required: true, path: 'manifesto.author', pageKey: 'nosotros' })}
      <div class="pages-row-2">
        ${textFieldHtml({ id: 'nosotros-cta-title', label: 'Título CTA', value: data.cta.title, max: 80, required: true, path: 'cta.title', pageKey: 'nosotros' })}
        ${textFieldHtml({ id: 'nosotros-cta-desc', label: 'Descripción CTA', value: data.cta.description, max: 220, required: true, path: 'cta.description', pageKey: 'nosotros' })}
      </div>
      <div class="pages-row-2">
        ${textFieldHtml({ id: 'nosotros-cta-p-lbl', label: 'Botón primario · Etiqueta', value: data.cta.primary_button.label, max: 40, required: true, path: 'cta.primary_button.label', pageKey: 'nosotros' })}
        ${textFieldHtml({ id: 'nosotros-cta-p-dst', label: 'Botón primario · Destino seguro', value: data.cta.primary_button.destination, max: 200, required: true, path: 'cta.primary_button.destination', pageKey: 'nosotros', placeholder: '/colecciones' })}
      </div>
      <div class="pages-row-2">
        ${textFieldHtml({ id: 'nosotros-cta-s-lbl', label: 'Botón secundario (opcional) · Etiqueta', value: data.cta.secondary_button?.label, max: 40, path: 'cta.secondary_button.label', pageKey: 'nosotros' })}
        ${textFieldHtml({ id: 'nosotros-cta-s-dst', label: 'Botón secundario · Destino seguro', value: data.cta.secondary_button?.destination, max: 200, path: 'cta.secondary_button.destination', pageKey: 'nosotros', placeholder: '/contacto' })}
      </div>
    </fieldset>
  `;
}

// ============================================================================
// 2. Editor de Contacto (US2 · FR-005)
// ============================================================================

function renderContactEditor(data: ContactPagePayload, showLegalPhoneReminder: boolean): string {
  const reminderHtml = showLegalPhoneReminder
    ? `
      <div class="pages-inline-alert info" role="status" data-legal-phone-reminder="true">
        <strong>Recordatorio comercial:</strong> Al publicar este nuevo número de WhatsApp se actualizarán
        automáticamente todos los botones interactivos de WhatsApp del Storefront (Contacto, Preguntas Frecuentes
        y compra asistida en fichas de producto). Las menciones telefónicas redactadas dentro de
        <em>Política de Privacidad</em> y <em>Términos y Condiciones</em> se administran de forma independiente.
      </div>
    `
    : '';

  const channelsHtml = data.secondary_channels
    .map(
      (ch, idx) => `
      <div class="pages-collection-card">
        <div class="pages-collection-card-header">
          <strong>Canal secundario #${idx + 1}</strong>
          <div class="pages-item-actions">
            <button type="button" class="pages-icon-btn" data-action="contact-move-channel" data-index="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} aria-label="Subir canal ${idx + 1}">↑</button>
            <button type="button" class="pages-icon-btn" data-action="contact-move-channel" data-index="${idx}" data-dir="1" ${idx === data.secondary_channels.length - 1 ? 'disabled' : ''} aria-label="Bajar canal ${idx + 1}">↓</button>
            <button type="button" class="pages-icon-btn danger" data-action="contact-delete-channel" data-index="${idx}" ${data.secondary_channels.length <= 1 ? 'disabled' : ''} aria-label="Eliminar canal ${idx + 1}">Eliminar</button>
          </div>
        </div>
        <div class="pages-row-2">
          ${textFieldHtml({ id: `contact-ch-title-${idx}`, label: 'Título del canal', value: ch.title, max: 60, required: true, path: `secondary_channels.${idx}.title`, pageKey: 'contacto' })}
          ${textFieldHtml({ id: `contact-ch-email-${idx}`, label: 'Correo electrónico', value: ch.email, max: 254, required: true, path: `secondary_channels.${idx}.email`, pageKey: 'contacto', inputType: 'email' })}
        </div>
        ${textareaFieldHtml({ id: `contact-ch-desc-${idx}`, label: 'Descripción', value: ch.description, max: 240, required: true, path: `secondary_channels.${idx}.description`, pageKey: 'contacto', rows: 2 })}
        <div class="pages-row-2">
          ${textFieldHtml({ id: `contact-ch-elbl-${idx}`, label: 'Etiqueta de correo', value: ch.email_label, max: 40, required: true, path: `secondary_channels.${idx}.email_label`, pageKey: 'contacto' })}
          ${textFieldHtml({ id: `contact-ch-rlbl-${idx}`, label: 'Etiqueta tiempo respuesta (si hay valor)', value: ch.response_time_label, max: 40, path: `secondary_channels.${idx}.response_time_label`, pageKey: 'contacto' })}
        </div>
        ${textFieldHtml({ id: `contact-ch-rval-${idx}`, label: 'Tiempo de respuesta estimado (opcional)', value: ch.response_time_value, max: 120, path: `secondary_channels.${idx}.response_time_value`, pageKey: 'contacto' })}
        <div class="pages-row-2">
          ${textFieldHtml({ id: `contact-ch-sclbl-${idx}`, label: 'Acceso rápido · Etiqueta (opcional)', value: ch.shortcut_label, max: 60, path: `secondary_channels.${idx}.shortcut_label`, pageKey: 'contacto' })}
          ${textFieldHtml({ id: `contact-ch-scdst-${idx}`, label: 'Acceso rápido · Destino seguro', value: ch.shortcut_destination, max: 200, path: `secondary_channels.${idx}.shortcut_destination`, pageKey: 'contacto', placeholder: '/politica-de-privacidad' })}
        </div>
      </div>
    `
    )
    .join('');

  return `
    ${renderSeoBlock('contacto', data.seo)}

    <fieldset class="pages-fieldset">
      <div class="pages-fieldset-header"><h3 class="pages-fieldset-title">Encabezado</h3></div>
      <div class="pages-row-2">
        ${textFieldHtml({ id: 'contact-hdr-tag', label: 'Etiqueta (opcional)', value: data.header.tag, max: 40, path: 'header.tag', pageKey: 'contacto' })}
        ${textFieldHtml({ id: 'contact-hdr-title', label: 'Título principal', value: data.header.title, max: 80, required: true, path: 'header.title', pageKey: 'contacto' })}
      </div>
      ${textareaFieldHtml({ id: 'contact-hdr-lead', label: 'Párrafo introductorio', value: data.header.lead, max: 320, required: true, path: 'header.lead', pageKey: 'contacto', rows: 2 })}
    </fieldset>

    <fieldset class="pages-fieldset">
      <div class="pages-fieldset-header"><h3 class="pages-fieldset-title">Canal Principal · WhatsApp Oficial (Fuente Única Global)</h3></div>
      ${reminderHtml}
      <div class="pages-row-2">
        ${textFieldHtml({ id: 'contact-wa-badge', label: 'Insignia (opcional)', value: data.whatsapp.badge, max: 35, path: 'whatsapp.badge', pageKey: 'contacto' })}
        ${textFieldHtml({ id: 'contact-wa-title', label: 'Título de tarjeta', value: data.whatsapp.title, max: 60, required: true, path: 'whatsapp.title', pageKey: 'contacto' })}
      </div>
      ${textareaFieldHtml({ id: 'contact-wa-desc', label: 'Descripción del canal', value: data.whatsapp.description, max: 260, required: true, path: 'whatsapp.description', pageKey: 'contacto', rows: 2 })}
      <div class="pages-row-2">
        ${textFieldHtml({ id: 'contact-wa-plbl', label: 'Etiqueta de línea', value: data.whatsapp.phone_label, max: 40, required: true, path: 'whatsapp.phone_label', pageKey: 'contacto' })}
        ${textFieldHtml({
          id: 'contact-wa-phone',
          label: 'Número móvil colombiano oficial',
          value: data.whatsapp.phone_display,
          max: 20,
          required: true,
          path: 'whatsapp.phone_display',
          pageKey: 'contacto',
          placeholder: '+57 300 987 6543',
          helperText: '10 dígitos iniciando en 3 o con prefijo +57. Se sincroniza globalmente al publicar.',
        })}
      </div>
      <div class="pages-row-2">
        ${textFieldHtml({ id: 'contact-wa-slbl', label: 'Etiqueta de horario', value: data.whatsapp.schedule_label, max: 40, required: true, path: 'whatsapp.schedule_label', pageKey: 'contacto' })}
        ${textFieldHtml({ id: 'contact-wa-sval', label: 'Horario de atención', value: data.whatsapp.schedule_value, max: 120, required: true, path: 'whatsapp.schedule_value', pageKey: 'contacto' })}
      </div>
      <div class="pages-row-2">
        ${textFieldHtml({ id: 'contact-wa-rlbl', label: 'Etiqueta tiempo respuesta (si hay valor)', value: data.whatsapp.response_time_label, max: 40, path: 'whatsapp.response_time_label', pageKey: 'contacto' })}
        ${textFieldHtml({ id: 'contact-wa-rval', label: 'Tiempo de respuesta (opcional)', value: data.whatsapp.response_time_value, max: 120, path: 'whatsapp.response_time_value', pageKey: 'contacto' })}
      </div>
      <div class="pages-row-2">
        ${textFieldHtml({ id: 'contact-wa-btn', label: 'Etiqueta del botón WhatsApp', value: data.whatsapp.button_label, max: 50, required: true, path: 'whatsapp.button_label', pageKey: 'contacto' })}
        ${textFieldHtml({ id: 'contact-wa-msg', label: 'Mensaje precargado', value: data.whatsapp.prefilled_message, max: 260, required: true, path: 'whatsapp.prefilled_message', pageKey: 'contacto' })}
      </div>
    </fieldset>

    <fieldset class="pages-fieldset">
      <div class="pages-fieldset-header">
        <h3 class="pages-fieldset-title">Canales Secundarios de Correo (1–6 canales)</h3>
        <button type="button" class="pages-icon-btn" data-action="contact-add-channel" ${data.secondary_channels.length >= 6 ? 'disabled' : ''}>+ Añadir canal</button>
      </div>
      ${channelsHtml}
    </fieldset>

    <fieldset class="pages-fieldset">
      <div class="pages-fieldset-header">
        <h3 class="pages-fieldset-title">Tarjeta Informativa Complementaria ("Origen de la Marca")</h3>
        <label class="toggle-inline">
          <input type="checkbox" id="contact-info-visible" data-page-key="contacto" data-field-path="info_card.visible" ${data.info_card.visible ? 'checked' : ''} />
          <span>Visible en el Storefront</span>
        </label>
      </div>
      <div class="pages-row-2">
        ${textFieldHtml({ id: 'contact-info-title', label: 'Título (obligatorio si visible)', value: data.info_card.title, max: 60, required: data.info_card.visible, path: 'info_card.title', pageKey: 'contacto' })}
        ${textFieldHtml({ id: 'contact-info-text', label: 'Texto informativo (obligatorio si visible)', value: data.info_card.text, max: 260, required: data.info_card.visible, path: 'info_card.text', pageKey: 'contacto' })}
      </div>
    </fieldset>
  `;
}

// ============================================================================
// 3. Editor de Preguntas Frecuentes (US3 · FR-006)
// ============================================================================

function renderFaqEditor(data: FaqPagePayload): string {
  const categoriesHtml = data.categories
    .map((cat, catIdx) => {
      const itemsHtml = cat.items
        .map((item, itemIdx) => {
          const reassignOptions = data.categories
            .map(
              (targetCat, targetIdx) =>
                `<option value="${targetIdx}" ${targetIdx === catIdx ? 'selected' : ''}>${escapeHtml(targetCat.name || `Categoría #${targetIdx + 1}`)}</option>`
            )
            .join('');

          return `
            <div class="pages-collection-card">
              <div class="pages-collection-card-header">
                <strong>Pregunta #${itemIdx + 1}</strong>
                <div class="pages-item-actions">
                  <label class="sr-only" for="faq-reassign-${catIdx}-${itemIdx}">Reasignar categoría</label>
                  <select
                    id="faq-reassign-${catIdx}-${itemIdx}"
                    class="form-select"
                    data-action="faq-reassign-item"
                    data-cat-index="${catIdx}"
                    data-item-index="${itemIdx}"
                    aria-label="Mover pregunta a otra categoría"
                  >
                    ${reassignOptions}
                  </select>
                  <button type="button" class="pages-icon-btn" data-action="faq-move-item" data-cat-index="${catIdx}" data-item-index="${itemIdx}" data-dir="-1" ${itemIdx === 0 ? 'disabled' : ''} aria-label="Subir pregunta">↑</button>
                  <button type="button" class="pages-icon-btn" data-action="faq-move-item" data-cat-index="${catIdx}" data-item-index="${itemIdx}" data-dir="1" ${itemIdx === cat.items.length - 1 ? 'disabled' : ''} aria-label="Bajar pregunta">↓</button>
                  <button type="button" class="pages-icon-btn danger" data-action="faq-delete-item" data-cat-index="${catIdx}" data-item-index="${itemIdx}" ${cat.items.length <= 1 ? 'disabled' : ''} aria-label="Eliminar pregunta">Eliminar</button>
                </div>
              </div>
              ${textFieldHtml({
                id: `faq-q-${catIdx}-${itemIdx}`,
                label: 'Pregunta',
                value: item.question,
                max: 200,
                required: true,
                path: `categories.${catIdx}.items.${itemIdx}.question`,
                pageKey: 'preguntas_frecuentes',
              })}
              ${textareaFieldHtml({
                id: `faq-a-${catIdx}-${itemIdx}`,
                label: 'Respuesta',
                value: item.answer,
                max: 1200,
                required: true,
                path: `categories.${catIdx}.items.${itemIdx}.answer`,
                pageKey: 'preguntas_frecuentes',
                rows: 3,
              })}
            </div>
          `;
        })
        .join('');

      const cuidadosBadge =
        cat.anchor_id === 'cuidados'
          ? '<span class="badge badge-info">Enlazada desde el pie de página (#cuidados)</span>'
          : '';

      return `
        <div class="pages-collection-card" data-faq-category-index="${catIdx}">
          <div class="pages-collection-card-header">
            <div>
              <strong>Categoría #${catIdx + 1}: ${escapeHtml(cat.name || 'Sin nombre')}</strong>
              ${cuidadosBadge}
            </div>
            <div class="pages-item-actions">
              <button type="button" class="pages-icon-btn" data-action="faq-add-item" data-cat-index="${catIdx}" ${cat.items.length >= 30 ? 'disabled' : ''}>+ Pregunta</button>
              <button type="button" class="pages-icon-btn" data-action="faq-move-cat" data-cat-index="${catIdx}" data-dir="-1" ${catIdx === 0 ? 'disabled' : ''} aria-label="Subir categoría">↑</button>
              <button type="button" class="pages-icon-btn" data-action="faq-move-cat" data-cat-index="${catIdx}" data-dir="1" ${catIdx === data.categories.length - 1 ? 'disabled' : ''} aria-label="Bajar categoría">↓</button>
              <button type="button" class="pages-icon-btn danger" data-action="faq-delete-cat" data-cat-index="${catIdx}" ${data.categories.length <= 1 ? 'disabled' : ''} aria-label="Eliminar categoría">Eliminar categoría</button>
            </div>
          </div>
          <div class="pages-row-2">
            ${textFieldHtml({
              id: `faq-cat-name-${catIdx}`,
              label: 'Nombre de la categoría',
              value: cat.name,
              max: 80,
              required: true,
              path: `categories.${catIdx}.name`,
              pageKey: 'preguntas_frecuentes',
            })}
            ${textFieldHtml({
              id: `faq-cat-anchor-${catIdx}`,
              label: 'Ancla opcional (2–50 car., ej. cuidados)',
              value: cat.anchor_id,
              max: 50,
              path: `categories.${catIdx}.anchor_id`,
              pageKey: 'preguntas_frecuentes',
              placeholder: 'cuidados',
              extraAttrs: `data-faq-anchor-index="${catIdx}" data-prev-anchor="${escapeHtml(cat.anchor_id || '')}"`,
            })}
          </div>
          ${itemsHtml}
        </div>
      `;
    })
    .join('');

  return `
    ${renderSeoBlock('preguntas_frecuentes', data.seo)}

    <fieldset class="pages-fieldset">
      <div class="pages-fieldset-header"><h3 class="pages-fieldset-title">Encabezado del Centro de Ayuda</h3></div>
      <div class="pages-row-2">
        ${textFieldHtml({ id: 'faq-hdr-tag', label: 'Etiqueta (opcional)', value: data.header.tag, max: 40, path: 'header.tag', pageKey: 'preguntas_frecuentes' })}
        ${textFieldHtml({ id: 'faq-hdr-title', label: 'Título principal', value: data.header.title, max: 80, required: true, path: 'header.title', pageKey: 'preguntas_frecuentes' })}
      </div>
      ${textareaFieldHtml({ id: 'faq-hdr-lead', label: 'Párrafo introductorio', value: data.header.lead, max: 280, required: true, path: 'header.lead', pageKey: 'preguntas_frecuentes', rows: 2 })}
    </fieldset>

    <fieldset class="pages-fieldset">
      <div class="pages-fieldset-header">
        <h3 class="pages-fieldset-title">Categorías y Preguntas (1–15 categorías · mín. 1 pregunta por categoría)</h3>
        <button type="button" class="pages-icon-btn" data-action="faq-add-cat" ${data.categories.length >= 15 ? 'disabled' : ''}>+ Añadir categoría</button>
      </div>
      ${categoriesHtml}
    </fieldset>

    <fieldset class="pages-fieldset">
      <div class="pages-fieldset-header"><h3 class="pages-fieldset-title">Bloque Final de Asesoría por WhatsApp</h3></div>
      <div class="pages-row-2">
        ${textFieldHtml({ id: 'faq-cta-title', label: 'Título', value: data.cta.title, max: 80, required: true, path: 'cta.title', pageKey: 'preguntas_frecuentes' })}
        ${textFieldHtml({ id: 'faq-cta-btn', label: 'Etiqueta del botón', value: data.cta.button_label, max: 50, required: true, path: 'cta.button_label', pageKey: 'preguntas_frecuentes' })}
      </div>
      <div class="pages-row-2">
        ${textFieldHtml({ id: 'faq-cta-desc', label: 'Descripción', value: data.cta.description, max: 220, required: true, path: 'cta.description', pageKey: 'preguntas_frecuentes' })}
        ${textFieldHtml({ id: 'faq-cta-msg', label: 'Mensaje precargado (usa WhatsApp oficial de Contacto)', value: data.cta.whatsapp_message, max: 260, required: true, path: 'cta.whatsapp_message', pageKey: 'preguntas_frecuentes' })}
      </div>
    </fieldset>
  `;
}

// ============================================================================
// 4 y 5. Editor Legal Reutilizable (Política de Privacidad y Términos + #retracto)
// ============================================================================

function renderLegalEditor(
  pageKey: 'politica_de_privacidad' | 'terminos_y_condiciones',
  data: LegalPagePayload,
  showRenumberNotice: boolean
): string {
  const formattedDate = formatLegalDateEs(data.header.last_updated_date);
  const renumberBanner = showRenumberNotice
    ? `
      <div class="pages-inline-alert info" role="status" data-legal-renumber-notice="true">
        <strong>Aviso de numeración automática:</strong> El orden o cantidad de cláusulas cambió.
        Revisa posibles referencias numéricas internas en el texto legal; cuando necesites enlazar otra
        sección, prefiere enlaces hacia anclas estables (p. ej. <code>#retracto</code>).
      </div>
    `
    : '';

  const sectionsHtml = data.sections
    .map((sec, secIdx) => {
      const isRetracto =
        pageKey === 'terminos_y_condiciones' && (sec.is_protected || sec.anchor_id === 'retracto');

      const paragraphsHtml =
        sec.paragraphs.length === 0
          ? `<div class="pages-empty-state">Esta cláusula no tiene párrafos aún. Usa "+ Párrafo" o agrega ítems en la lista inferior.</div>`
          : sec.paragraphs
              .map(
                (p, pIdx) => `
              <div class="pages-collection-card">
                <div class="pages-collection-card-header">
                  <strong>Párrafo #${pIdx + 1}</strong>
                  <div class="pages-item-actions">
                    <button type="button" class="pages-icon-btn" data-action="legal-move-para" data-page-key="${pageKey}" data-sec-index="${secIdx}" data-para-index="${pIdx}" data-dir="-1" ${pIdx === 0 ? 'disabled' : ''}>↑</button>
                    <button type="button" class="pages-icon-btn" data-action="legal-move-para" data-page-key="${pageKey}" data-sec-index="${secIdx}" data-para-index="${pIdx}" data-dir="1" ${pIdx === sec.paragraphs.length - 1 ? 'disabled' : ''}>↓</button>
                    <button type="button" class="pages-icon-btn danger" data-action="legal-delete-para" data-page-key="${pageKey}" data-sec-index="${secIdx}" data-para-index="${pIdx}" ${sec.paragraphs.length === 1 && sec.items.length === 0 ? 'disabled' : ''}>Eliminar</button>
                  </div>
                </div>
                ${textareaFieldHtml({
                  id: `${pageKey}-sec-${secIdx}-para-${pIdx}`,
                  label: 'Texto del párrafo (negrita, código y enlaces seguros)',
                  value: p,
                  max: 1500,
                  required: true,
                  path: `sections.${secIdx}.paragraphs.${pIdx}`,
                  pageKey,
                  rows: 3,
                  richMode: 'legal',
                })}
              </div>
            `
              )
              .join('');

      const itemsHtml =
        sec.items.length === 0
          ? `<div class="pages-empty-state">Lista opcional vacía. Pulsa "+ Ítem de lista" si esta cláusula requiere viñetas o condiciones.</div>`
          : sec.items
              .map(
                (item, itemIdx) => `
              <div class="pages-collection-card">
                <div class="pages-collection-card-header">
                  <strong>Ítem #${itemIdx + 1}</strong>
                  <div class="pages-item-actions">
                    <button type="button" class="pages-icon-btn" data-action="legal-move-item" data-page-key="${pageKey}" data-sec-index="${secIdx}" data-item-index="${itemIdx}" data-dir="-1" ${itemIdx === 0 ? 'disabled' : ''}>↑</button>
                    <button type="button" class="pages-icon-btn" data-action="legal-move-item" data-page-key="${pageKey}" data-sec-index="${secIdx}" data-item-index="${itemIdx}" data-dir="1" ${itemIdx === sec.items.length - 1 ? 'disabled' : ''}>↓</button>
                    <button type="button" class="pages-icon-btn danger" data-action="legal-delete-item" data-page-key="${pageKey}" data-sec-index="${secIdx}" data-item-index="${itemIdx}" ${sec.items.length === 1 && sec.paragraphs.length === 0 ? 'disabled' : ''}>Eliminar</button>
                  </div>
                </div>
                ${textFieldHtml({
                  id: `${pageKey}-sec-${secIdx}-item-lbl-${itemIdx}`,
                  label: 'Etiqueta destacada (opcional, ej. Condiciones del Producto:)',
                  value: item.label,
                  max: 80,
                  path: `sections.${secIdx}.items.${itemIdx}.label`,
                  pageKey,
                })}
                ${textareaFieldHtml({
                  id: `${pageKey}-sec-${secIdx}-item-cnt-${itemIdx}`,
                  label: 'Contenido del ítem (negrita, código y enlaces seguros)',
                  value: item.content,
                  max: 1000,
                  required: true,
                  path: `sections.${secIdx}.items.${itemIdx}.content`,
                  pageKey,
                  rows: 2,
                  richMode: 'legal',
                })}
              </div>
            `
              )
              .join('');

      const deleteSectionButton = isRetracto
        ? ''
        : `<button type="button" class="pages-icon-btn danger" data-action="legal-delete-section" data-page-key="${pageKey}" data-sec-index="${secIdx}" ${data.sections.length <= 1 ? 'disabled' : ''}>Eliminar cláusula</button>`;

      const retractoBanner = isRetracto
        ? `
          <div class="pages-inline-alert warning">
            <strong>Sección legal protegida (Ley 1480 de 2011, Art. 47):</strong>
            Esta cláusula pertenece como fuente única al documento de <em>Términos y Condiciones</em>
            con ancla fija e inmutable <code>#retracto</code>. Puedes editar su título, párrafos,
            condiciones y posición, pero no puede eliminarse ni cambiar su ancla.
          </div>
        `
        : '';

      return `
        <div
          class="pages-collection-card ${isRetracto ? 'retracto-protected-card' : ''}"
          data-legal-section-index="${secIdx}"
          ${isRetracto ? 'data-retracto-card="true" tabindex="-1"' : ''}
        >
          <div class="pages-collection-card-header">
            <div>
              <strong>Cláusula ${secIdx + 1}. ${escapeHtml(sec.title || 'Sin título')}</strong>
              ${isRetracto ? '<span class="retracto-lock-badge">🔒 Protegida · #retracto</span>' : ''}
            </div>
            <div class="pages-item-actions">
              <button type="button" class="pages-icon-btn" data-action="legal-add-para" data-page-key="${pageKey}" data-sec-index="${secIdx}" ${sec.paragraphs.length >= 15 ? 'disabled' : ''}>+ Párrafo</button>
              <button type="button" class="pages-icon-btn" data-action="legal-add-item" data-page-key="${pageKey}" data-sec-index="${secIdx}" ${sec.items.length >= 20 ? 'disabled' : ''}>+ Ítem de lista</button>
              <button type="button" class="pages-icon-btn" data-action="legal-move-section" data-page-key="${pageKey}" data-sec-index="${secIdx}" data-dir="-1" ${secIdx === 0 ? 'disabled' : ''} aria-label="Subir cláusula ${secIdx + 1}">↑</button>
              <button type="button" class="pages-icon-btn" data-action="legal-move-section" data-page-key="${pageKey}" data-sec-index="${secIdx}" data-dir="1" ${secIdx === data.sections.length - 1 ? 'disabled' : ''} aria-label="Bajar cláusula ${secIdx + 1}">↓</button>
              ${deleteSectionButton}
            </div>
          </div>
          ${retractoBanner}
          <div class="pages-row-2">
            ${textFieldHtml({
              id: `${pageKey}-sec-title-${secIdx}`,
              label: `Título de cláusula (se numerará automáticamente como ${secIdx + 1}.)`,
              value: sec.title,
              max: 120,
              required: true,
              path: `sections.${secIdx}.title`,
              pageKey,
            })}
            ${textFieldHtml({
              id: `${pageKey}-sec-anchor-${secIdx}`,
              label: isRetracto ? 'Ancla fija e inmutable' : 'Ancla opcional (2–50 car.)',
              value: isRetracto ? 'retracto' : sec.anchor_id,
              max: 50,
              path: `sections.${secIdx}.anchor_id`,
              pageKey,
              readonly: isRetracto,
              extraAttrs: 'data-legal-anchor="true"',
              helperText: isRetracto ? 'Bloqueada por requisito legal (/terminos-y-condiciones#retracto).' : 'Solo minúsculas, números y guiones simples.',
            })}
          </div>
          ${paragraphsHtml}
          ${itemsHtml}
        </div>
      `;
    })
    .join('');

  return `
    ${renderSeoBlock(pageKey, data.seo)}

    <fieldset class="pages-fieldset">
      <div class="pages-fieldset-header"><h3 class="pages-fieldset-title">Encabezado Normativo y Fecha de Vigencia</h3></div>
      <div class="pages-row-2">
        ${textFieldHtml({ id: `${pageKey}-hdr-tag`, label: 'Etiqueta normativa (opcional)', value: data.header.tag, max: 60, path: 'header.tag', pageKey })}
        ${textFieldHtml({ id: `${pageKey}-hdr-title`, label: 'Título del documento', value: data.header.title, max: 100, required: true, path: 'header.title', pageKey })}
      </div>
      <div class="pages-row-2">
        ${textFieldHtml({
          id: `${pageKey}-hdr-date`,
          label: 'Fecha de última actualización (AAAA-MM-DD)',
          value: data.header.last_updated_date,
          max: 10,
          required: true,
          path: 'header.last_updated_date',
          pageKey,
          inputType: 'date',
          helperText: `Se mostrará en el Storefront como: ${formattedDate}`,
        })}
        ${textFieldHtml({ id: `${pageKey}-hdr-note`, label: 'Nota legal / ámbito (opcional)', value: data.header.legal_note, max: 160, path: 'header.legal_note', pageKey })}
      </div>
    </fieldset>

    <fieldset class="pages-fieldset">
      <div class="pages-fieldset-header">
        <h3 class="pages-fieldset-title">Cláusulas Ordenadas (1–25 · Numeración Automática)</h3>
        <button type="button" class="pages-icon-btn" data-action="legal-add-section" data-page-key="${pageKey}" ${data.sections.length >= 25 ? 'disabled' : ''}>+ Añadir cláusula</button>
      </div>
      ${renumberBanner}
      ${sectionsHtml}
    </fieldset>
  `;
}

// ============================================================================
// Actualización de Badges de 3 Estados y Renderizado Integral
// ============================================================================

export function updatePagesStatusUi(): void {
  const globalStatus = getGlobalEditorialStatus();
  const globalBadge = document.getElementById('pages-global-status-badge');
  if (globalBadge) {
    globalBadge.textContent = STATUS_LABELS[globalStatus];
    globalBadge.className =
      globalStatus === 'published'
        ? 'badge badge-success'
        : globalStatus === 'local_unsaved'
          ? 'badge badge-warning'
          : 'badge badge-info';
  }

  for (const key of PAGE_KEYS_ORDER) {
    const status = getPageEditorialStatus(key);
    const pill = document.querySelector<HTMLElement>(`[data-page-status="${key}"]`);
    if (pill) {
      pill.textContent = TAB_PILL_LABELS[status];
      pill.setAttribute('data-status', status);
    }
  }
}

export function renderPageEditor(pageKey: StorefrontPageKey): void {
  const state = getPagesState();
  const container = document.getElementById(`editor-${pageKey}`);
  const draft = getWorkingDraft(pageKey);
  if (!container || !draft) return;

  if (pageKey === 'nosotros') {
    container.innerHTML = renderAboutEditor(draft as AboutPagePayload);
  } else if (pageKey === 'contacto') {
    container.innerHTML = renderContactEditor(draft as ContactPagePayload, state.contactPhoneChanged);
  } else if (pageKey === 'preguntas_frecuentes') {
    container.innerHTML = renderFaqEditor(draft as FaqPagePayload);
  } else {
    container.innerHTML = renderLegalEditor(
      pageKey,
      draft as LegalPagePayload,
      state.legalRenumberNoticePages.has(pageKey)
    );
  }
}

export function renderAllPageEditors(): void {
  const state = getPagesState();

  for (const key of PAGE_KEYS_ORDER) {
    renderPageEditor(key);
    const tab = document.querySelector<HTMLButtonElement>(`[data-page-tab="${key}"]`);
    const panel = document.querySelector<HTMLElement>(`[data-page-panel="${key}"]`);
    const isActive = state.activePage === key;
    if (tab) {
      tab.classList.toggle('active', isActive);
      tab.setAttribute('aria-selected', String(isActive));
    }
    if (panel) {
      panel.classList.toggle('hidden', !isActive);
    }
  }

  updatePagesStatusUi();
}
