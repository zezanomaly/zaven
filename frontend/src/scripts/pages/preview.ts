/**
 * Renderizador de Vista Previa Estructurada en temas Claro y Oscuro para las 5 páginas
 * del Storefront dentro de /admin/pages (034-storefront-pages-cms · FR-010, CHK005).
 *
 * Construye exclusivamente nodos DOM seguros (createElement / textContent /
 * renderSafeRichTextToFragment) con CERO innerHTML sobre contenido administrado.
 */
import {
  formatLegalDateEs,
  renderSafeRichTextToFragment,
  validateSafeLinkDestination,
} from '../../lib/safe-rich-text';
import type {
  AboutPagePayload,
  ContactPagePayload,
  FaqPagePayload,
  LegalPagePayload,
  StorefrontPageKey,
  StorefrontPagePayloadMap,
} from '../../types/pages';

function el<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function appendRich(
  parent: HTMLElement,
  text: string,
  mode: 'plain' | 'bold_only' | 'legal',
  doc: Document
): void {
  parent.appendChild(renderSafeRichTextToFragment(text, mode, doc));
}

function renderAboutPreview(data: AboutPagePayload, doc: Document): DocumentFragment {
  const frag = doc.createDocumentFragment();

  const hero = el(doc, 'header', 'pv-hero');
  if (data.hero.tag) hero.appendChild(el(doc, 'span', 'pv-tag', data.hero.tag));
  hero.appendChild(el(doc, 'h2', 'pv-title', data.hero.title));
  hero.appendChild(el(doc, 'p', 'pv-lead', data.hero.lead));
  frag.appendChild(hero);

  const story = el(doc, 'section', 'pv-grid-2');
  const storyText = el(doc, 'div', 'pv-col');
  storyText.appendChild(el(doc, 'h3', 'pv-section-title', data.story.title));
  for (const para of data.story.paragraphs) {
    const p = el(doc, 'p', 'pv-text');
    appendRich(p, para, 'bold_only', doc);
    storyText.appendChild(p);
  }
  const feature = el(doc, 'div', 'pv-feature-card');
  feature.appendChild(el(doc, 'span', 'pv-feature-metric', data.story.feature_card.metric));
  feature.appendChild(el(doc, 'span', 'pv-feature-label', data.story.feature_card.label));
  feature.appendChild(el(doc, 'p', 'pv-feature-desc', data.story.feature_card.description));
  story.appendChild(storyText);
  story.appendChild(feature);
  frag.appendChild(story);

  const ethics = el(doc, 'section', 'pv-block');
  if (data.ethics.tag) ethics.appendChild(el(doc, 'span', 'pv-tag', data.ethics.tag));
  ethics.appendChild(el(doc, 'h3', 'pv-section-title', data.ethics.title));
  if (data.ethics.subtitle) ethics.appendChild(el(doc, 'p', 'pv-text', data.ethics.subtitle));

  const grid = el(doc, 'div', 'pv-grid-3');
  data.ethics.pillars.forEach((pillar, idx) => {
    const card = el(doc, 'article', 'pv-card');
    card.appendChild(el(doc, 'span', 'pv-pillar-num', String(idx + 1).padStart(2, '0')));
    card.appendChild(el(doc, 'h4', 'pv-card-title', pillar.title));
    card.appendChild(el(doc, 'p', 'pv-card-desc', pillar.description));
    grid.appendChild(card);
  });
  ethics.appendChild(grid);
  frag.appendChild(ethics);

  const manifesto = el(doc, 'section', 'pv-manifesto');
  manifesto.appendChild(el(doc, 'blockquote', 'pv-quote', data.manifesto.quote));
  manifesto.appendChild(el(doc, 'cite', 'pv-author', data.manifesto.author));
  frag.appendChild(manifesto);

  const cta = el(doc, 'section', 'pv-cta');
  cta.appendChild(el(doc, 'h3', 'pv-section-title', data.cta.title));
  cta.appendChild(el(doc, 'p', 'pv-text', data.cta.description));
  const actions = el(doc, 'div', 'pv-actions');
  actions.appendChild(el(doc, 'span', 'pv-btn-primary', data.cta.primary_button.label));
  if (data.cta.secondary_button?.label) {
    actions.appendChild(el(doc, 'span', 'pv-btn-secondary', data.cta.secondary_button.label));
  }
  cta.appendChild(actions);
  frag.appendChild(cta);

  return frag;
}

function renderContactPreview(data: ContactPagePayload, doc: Document): DocumentFragment {
  const frag = doc.createDocumentFragment();

  const header = el(doc, 'header', 'pv-hero');
  if (data.header.tag) header.appendChild(el(doc, 'span', 'pv-tag', data.header.tag));
  header.appendChild(el(doc, 'h2', 'pv-title', data.header.title));
  header.appendChild(el(doc, 'p', 'pv-lead', data.header.lead));
  frag.appendChild(header);

  const grid = el(doc, 'div', 'pv-grid-2');

  const waCard = el(doc, 'article', 'pv-card pv-card-primary');
  if (data.whatsapp.badge) waCard.appendChild(el(doc, 'span', 'pv-badge', data.whatsapp.badge));
  waCard.appendChild(el(doc, 'h3', 'pv-card-title', data.whatsapp.title));
  waCard.appendChild(el(doc, 'p', 'pv-card-desc', data.whatsapp.description));
  const meta = el(doc, 'div', 'pv-meta-box');
  meta.appendChild(el(doc, 'div', 'pv-meta-row', `${data.whatsapp.phone_label} ${data.whatsapp.phone_display}`));
  meta.appendChild(el(doc, 'div', 'pv-meta-row', `${data.whatsapp.schedule_label} ${data.whatsapp.schedule_value}`));
  if (data.whatsapp.response_time_value) {
    meta.appendChild(
      el(
        doc,
        'div',
        'pv-meta-row',
        `${data.whatsapp.response_time_label || 'Tiempo de respuesta:'} ${data.whatsapp.response_time_value}`
      )
    );
  }
  waCard.appendChild(meta);
  waCard.appendChild(el(doc, 'span', 'pv-btn-wa', data.whatsapp.button_label));
  grid.appendChild(waCard);

  const sideCol = el(doc, 'div', 'pv-stack');
  for (const ch of data.secondary_channels) {
    const card = el(doc, 'article', 'pv-card');
    card.appendChild(el(doc, 'h4', 'pv-card-title', ch.title));
    card.appendChild(el(doc, 'p', 'pv-card-desc', ch.description));
    card.appendChild(el(doc, 'div', 'pv-meta-row', `${ch.email_label} ${ch.email}`));
    if (ch.response_time_value) {
      card.appendChild(
        el(doc, 'div', 'pv-meta-row', `${ch.response_time_label || 'Respuesta:'} ${ch.response_time_value}`)
      );
    }
    if (ch.shortcut_label && ch.shortcut_destination && validateSafeLinkDestination(ch.shortcut_destination)) {
      const link = el(doc, 'span', 'pv-shortcut', ch.shortcut_label);
      card.appendChild(link);
    }
    sideCol.appendChild(card);
  }
  if (data.info_card.visible) {
    const info = el(doc, 'article', 'pv-card pv-info-card');
    info.appendChild(el(doc, 'h4', 'pv-card-title', data.info_card.title || ''));
    info.appendChild(el(doc, 'p', 'pv-card-desc', data.info_card.text || ''));
    sideCol.appendChild(info);
  }
  grid.appendChild(sideCol);
  frag.appendChild(grid);

  return frag;
}

function renderFaqPreview(data: FaqPagePayload, doc: Document): DocumentFragment {
  const frag = doc.createDocumentFragment();

  const header = el(doc, 'header', 'pv-hero');
  if (data.header.tag) header.appendChild(el(doc, 'span', 'pv-tag', data.header.tag));
  header.appendChild(el(doc, 'h2', 'pv-title', data.header.title));
  header.appendChild(el(doc, 'p', 'pv-lead', data.header.lead));
  frag.appendChild(header);

  for (const cat of data.categories) {
    const sec = el(doc, 'section', 'pv-block');
    const heading = el(doc, 'h3', 'pv-section-title', cat.name);
    if (cat.anchor_id) {
      heading.appendChild(el(doc, 'span', 'pv-anchor-chip', ` #${cat.anchor_id}`));
    }
    sec.appendChild(heading);

    for (const item of cat.items) {
      const det = el(doc, 'details', 'pv-faq-item');
      det.open = true;
      det.appendChild(el(doc, 'summary', 'pv-faq-q', item.question));
      det.appendChild(el(doc, 'p', 'pv-faq-a', item.answer));
      sec.appendChild(det);
    }
    frag.appendChild(sec);
  }

  const cta = el(doc, 'section', 'pv-cta');
  cta.appendChild(el(doc, 'h3', 'pv-section-title', data.cta.title));
  cta.appendChild(el(doc, 'p', 'pv-text', data.cta.description));
  cta.appendChild(el(doc, 'span', 'pv-btn-wa', data.cta.button_label));
  frag.appendChild(cta);

  return frag;
}

function renderLegalPreview(data: LegalPagePayload, doc: Document): DocumentFragment {
  const frag = doc.createDocumentFragment();

  const header = el(doc, 'header', 'pv-legal-header');
  if (data.header.tag) header.appendChild(el(doc, 'span', 'pv-tag', data.header.tag));
  header.appendChild(el(doc, 'h2', 'pv-title', data.header.title));
  const formattedDate = formatLegalDateEs(data.header.last_updated_date);
  const metaLine = data.header.legal_note
    ? `Última actualización: ${formattedDate} | ${data.header.legal_note}`
    : `Última actualización: ${formattedDate}`;
  header.appendChild(el(doc, 'p', 'pv-legal-date', metaLine));
  frag.appendChild(header);

  data.sections.forEach((sec, idx) => {
    const block = el(doc, 'section', 'pv-legal-block');
    const heading = el(doc, 'h3', 'pv-legal-heading', `${idx + 1}. ${sec.title}`);
    if (sec.anchor_id) {
      heading.appendChild(
        el(
          doc,
          'span',
          sec.is_protected ? 'pv-anchor-chip pv-anchor-protected' : 'pv-anchor-chip',
          sec.is_protected ? ` #${sec.anchor_id} · PROTEGIDA` : ` #${sec.anchor_id}`
        )
      );
    }
    block.appendChild(heading);

    for (const para of sec.paragraphs) {
      const p = el(doc, 'p', 'pv-text');
      appendRich(p, para, 'legal', doc);
      block.appendChild(p);
    }

    if (sec.items.length > 0) {
      const ul = el(doc, 'ul', 'pv-legal-list');
      for (const item of sec.items) {
        const li = el(doc, 'li');
        if (item.label) {
          li.appendChild(el(doc, 'strong', undefined, `${item.label} `));
        }
        appendRich(li, item.content, 'legal', doc);
        ul.appendChild(li);
      }
      block.appendChild(ul);
    }

    frag.appendChild(block);
  });

  return frag;
}

/**
 * Renderiza el borrador estructurado dentro del contenedor de Vista Previa aplicando el tema seleccionado.
 */
export function renderStructuredDraftPreview<K extends StorefrontPageKey>(
  container: HTMLElement,
  pageKey: K,
  payload: StorefrontPagePayloadMap[K],
  theme: 'dark' | 'light'
): void {
  const doc = container.ownerDocument;
  container.setAttribute('data-preview-theme', theme);
  container.setAttribute('data-theme', theme);
  container.replaceChildren();

  const seoBox = el(doc, 'div', 'pv-seo-bar');
  seoBox.appendChild(el(doc, 'span', 'pv-seo-title', `SEO: ${payload.seo.title}`));
  seoBox.appendChild(el(doc, 'span', 'pv-seo-desc', payload.seo.description));
  container.appendChild(seoBox);

  if (pageKey === 'nosotros') {
    container.appendChild(renderAboutPreview(payload as AboutPagePayload, doc));
  } else if (pageKey === 'contacto') {
    container.appendChild(renderContactPreview(payload as ContactPagePayload, doc));
  } else if (pageKey === 'preguntas_frecuentes') {
    container.appendChild(renderFaqPreview(payload as FaqPagePayload, doc));
  } else {
    container.appendChild(renderLegalPreview(payload as LegalPagePayload, doc));
  }
}
