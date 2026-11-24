/**
 * Motor de hidratación en vivo del Storefront público para las 5 páginas administrables
 * (034-storefront-pages-cms · US1..US6, FR-003..FR-014, SC-003, SC-008, SC-009).
 *
 * Garantías:
 * - Cero innerHTML sobre contenido administrado (DOM seguro con renderSafeRichTextToFragment).
 * - Preservación del atributo de alcance CSS de Astro (data-astro-cid-*).
 * - Respaldo institucional modular por página ante fallos de red o payload dañado.
 * - Sincronización JSON-LD FAQPage estrictamente desde contenido publicado o respaldo.
 * - Sincronización multi-pestaña (storage), historial bfcache (pageshow) y scroll a anclas (#retracto/#cuidados).
 */
import { SessionManager } from './session';
import { DemoStorage } from './demo-storage';
import {
  DEFAULT_OFFICIAL_WHATSAPP_PHONE,
  getInitialPageContent,
} from './pages-seeds';
import {
  formatLegalDateEs,
  renderSafeRichTextToFragment,
  validateSafeLinkDestination,
} from './safe-rich-text';
import { buildGeneralWhatsAppLink, normalizePhone } from './whatsapp';
import {
  PAGES_PUBLISHED_STORAGE_KEY,
  setOfficialWhatsAppPhone,
} from './whatsapp-sync';
import type {
  AboutPagePayload,
  ContactPagePayload,
  FaqPagePayload,
  LegalPagePayload,
  PublicStorefrontPageOut,
  StorefrontPageKey,
  StorefrontPagePayloadMap,
} from '../types/pages';

const DEMO_PAGES_STORAGE_KEY = 'zaven:demo:storefront_pages';
const syncedPages = new Set<StorefrontPageKey>();

export function resetPagesHydratorState(): void {
  syncedPages.clear();
}

function resolvePublicPageApiUrl(pageKey: StorefrontPageKey): string {
  const envUrl =
    (typeof import.meta !== 'undefined' && (import.meta as any).env?.PUBLIC_API_URL) ||
    (typeof globalThis !== 'undefined' && (globalThis as any).process?.env?.PUBLIC_API_URL);
  if (envUrl) {
    return `${String(envUrl).replace(/\/$/, '')}/v1/pages/${encodeURIComponent(pageKey)}`;
  }
  if (typeof window !== 'undefined') {
    const isLocal =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    return isLocal
      ? `http://localhost:8000/v1/pages/${encodeURIComponent(pageKey)}`
      : `/v1/pages/${encodeURIComponent(pageKey)}`;
  }
  return `http://localhost:8000/v1/pages/${encodeURIComponent(pageKey)}`;
}

function detectAstroScopeAttr(root: Element | null): string | null {
  if (!root) return null;
  for (const attr of Array.from(root.attributes)) {
    if (attr.name.startsWith('data-astro-cid-')) {
      return attr.name;
    }
  }
  const child = root.querySelector('*');
  if (child) {
    for (const attr of Array.from(child.attributes)) {
      if (attr.name.startsWith('data-astro-cid-')) {
        return attr.name;
      }
    }
  }
  return null;
}

function stampAstroScope(node: Element, scopeAttr: string | null): void {
  if (!scopeAttr) return;
  node.setAttribute(scopeAttr, '');
  node.querySelectorAll('*').forEach((child) => child.setAttribute(scopeAttr, ''));
}

function setFieldText(
  doc: Document,
  selector: string,
  value: string | null | undefined,
  hideWhenEmpty = false
): void {
  const el = doc.querySelector<HTMLElement>(selector);
  if (!el) return;
  const text = (value ?? '').trim();
  if (hideWhenEmpty && !text) {
    el.hidden = true;
    el.textContent = '';
  } else {
    el.hidden = false;
    el.textContent = text;
  }
}

function updateSeoMetadata(doc: Document, seo: { title?: string; description?: string }): void {
  if (seo?.title) {
    doc.title = seo.title;
  }
  if (seo?.description) {
    const metaDesc = doc.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', seo.description);
  }
}

export function scrollToActiveHash(doc: Document = document): void {
  if (typeof window === 'undefined' || !window.location.hash) return;
  const rawId = decodeURIComponent(window.location.hash.slice(1)).trim();
  if (!rawId) return;
  const target = doc.getElementById(rawId);
  if (target && typeof target.scrollIntoView === 'function') {
    target.scrollIntoView({ behavior: 'auto', block: 'start' });
  }
}

// ============================================================================
// 1. Nosotros (/nosotros)
// ============================================================================

export function applyAboutPageContent(
  content: AboutPagePayload,
  doc: Document = document
): void {
  const root = doc.querySelector('.about-page');
  const scope = detectAstroScopeAttr(root);
  updateSeoMetadata(doc, content.seo);

  setFieldText(doc, '[data-page-field="hero.tag"]', content.hero.tag, true);
  setFieldText(doc, '[data-page-field="hero.title"]', content.hero.title);
  setFieldText(doc, '[data-page-field="hero.lead"]', content.hero.lead);

  setFieldText(doc, '[data-page-field="story.title"]', content.story.title);
  const paraHost = doc.querySelector<HTMLElement>('[data-page-list="story.paragraphs"]');
  if (paraHost && Array.isArray(content.story.paragraphs)) {
    const frag = doc.createDocumentFragment();
    for (const para of content.story.paragraphs) {
      const p = doc.createElement('p');
      p.className = 'section-text';
      p.appendChild(renderSafeRichTextToFragment(para, 'bold_only', doc));
      stampAstroScope(p, scope);
      frag.appendChild(p);
    }
    paraHost.replaceChildren(frag);
  }

  setFieldText(doc, '[data-page-field="story.feature_card.metric"]', content.story.feature_card.metric);
  setFieldText(doc, '[data-page-field="story.feature_card.label"]', content.story.feature_card.label);
  setFieldText(
    doc,
    '[data-page-field="story.feature_card.description"]',
    content.story.feature_card.description
  );

  setFieldText(doc, '[data-page-field="ethics.tag"]', content.ethics.tag, true);
  setFieldText(doc, '[data-page-field="ethics.title"]', content.ethics.title);
  setFieldText(doc, '[data-page-field="ethics.subtitle"]', content.ethics.subtitle, true);

  const pillarsHost = doc.querySelector<HTMLElement>('[data-page-list="ethics.pillars"]');
  if (pillarsHost && Array.isArray(content.ethics.pillars)) {
    const frag = doc.createDocumentFragment();
    content.ethics.pillars.forEach((pillar, idx) => {
      const card = doc.createElement('div');
      card.className = 'ethics-card';

      const num = doc.createElement('div');
      num.className = 'ethics-icon';
      num.textContent = String(idx + 1).padStart(2, '0');

      const h3 = doc.createElement('h3');
      h3.className = 'ethics-item-title';
      h3.textContent = pillar.title;

      const p = doc.createElement('p');
      p.className = 'ethics-item-text';
      p.textContent = pillar.description;

      card.append(num, h3, p);
      stampAstroScope(card, scope);
      frag.appendChild(card);
    });
    pillarsHost.replaceChildren(frag);
  }

  setFieldText(doc, '[data-page-field="manifesto.quote"]', content.manifesto.quote);
  setFieldText(doc, '[data-page-field="manifesto.author"]', content.manifesto.author);

  setFieldText(doc, '[data-page-field="cta.title"]', content.cta.title);
  setFieldText(doc, '[data-page-field="cta.description"]', content.cta.description);

  const ctaBtnsHost = doc.querySelector<HTMLElement>('[data-page-list="cta.buttons"]');
  if (ctaBtnsHost) {
    const frag = doc.createDocumentFragment();
    const createCtaLink = (label: string, destination: string, cls: string) => {
      const a = doc.createElement('a');
      a.className = cls;
      a.textContent = label;
      const safeDest = validateSafeLinkDestination(destination) ? destination : '/';
      a.setAttribute('href', safeDest);
      if (safeDest.startsWith('https://')) {
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener noreferrer');
      }
      stampAstroScope(a, scope);
      return a;
    };

    frag.appendChild(
      createCtaLink(
        content.cta.primary_button.label,
        content.cta.primary_button.destination,
        'btn btn-primary'
      )
    );
    if (content.cta.secondary_button?.label && content.cta.secondary_button?.destination) {
      frag.appendChild(
        createCtaLink(
          content.cta.secondary_button.label,
          content.cta.secondary_button.destination,
          'btn btn-secondary'
        )
      );
    }
    ctaBtnsHost.replaceChildren(frag);
  }
}

// ============================================================================
// 2. Contacto (/contacto)
// ============================================================================

export function applyContactPageContent(
  content: ContactPagePayload,
  officialPhone?: string,
  doc: Document = document
): void {
  const root = doc.querySelector('.contact-page');
  const scope = detectAstroScopeAttr(root);
  updateSeoMetadata(doc, content.seo);

  setFieldText(doc, '[data-page-field="header.tag"]', content.header.tag, true);
  setFieldText(doc, '[data-page-field="header.title"]', content.header.title);
  setFieldText(doc, '[data-page-field="header.lead"]', content.header.lead);

  setFieldText(doc, '[data-page-field="whatsapp.badge"]', content.whatsapp.badge, true);
  setFieldText(doc, '[data-page-field="whatsapp.title"]', content.whatsapp.title);
  setFieldText(doc, '[data-page-field="whatsapp.description"]', content.whatsapp.description);

  const resolvedPhone = normalizePhone(
    officialPhone || content.whatsapp.phone_e164 || content.whatsapp.phone_display
  );
  setOfficialWhatsAppPhone(resolvedPhone);

  const metaHost = doc.querySelector<HTMLElement>('[data-page-list="whatsapp.meta"]');
  if (metaHost) {
    const frag = doc.createDocumentFragment();
    const addMeta = (label: string, val: string) => {
      const row = doc.createElement('div');
      row.className = 'meta-item';
      const lbl = doc.createElement('span');
      lbl.className = 'meta-label';
      lbl.textContent = label;
      const v = doc.createElement('span');
      v.className = 'meta-val';
      v.textContent = val;
      row.append(lbl, v);
      stampAstroScope(row, scope);
      frag.appendChild(row);
    };

    addMeta(content.whatsapp.phone_label, content.whatsapp.phone_display);
    addMeta(content.whatsapp.schedule_label, content.whatsapp.schedule_value);
    if (content.whatsapp.response_time_value) {
      addMeta(
        content.whatsapp.response_time_label || 'Tiempo de respuesta habitual:',
        content.whatsapp.response_time_value
      );
    }
    metaHost.replaceChildren(frag);
  }

  const waBtn = doc.querySelector<HTMLAnchorElement>('[data-page-field="whatsapp.button"]');
  if (waBtn) {
    waBtn.textContent = content.whatsapp.button_label;
    waBtn.href = buildGeneralWhatsAppLink(content.whatsapp.prefilled_message, resolvedPhone);
  }

  const channelsHost = doc.querySelector<HTMLElement>('[data-page-list="secondary_channels"]');
  if (channelsHost && Array.isArray(content.secondary_channels)) {
    const frag = doc.createDocumentFragment();
    for (const ch of content.secondary_channels) {
      const card = doc.createElement('div');
      card.className = 'contact-card';

      const title = doc.createElement('h2');
      title.className = 'card-title';
      title.textContent = ch.title;

      const desc = doc.createElement('p');
      desc.className = 'card-desc';
      desc.textContent = ch.description;

      const emailRow = doc.createElement('div');
      emailRow.className = 'meta-item';
      const emailLbl = doc.createElement('span');
      emailLbl.className = 'meta-label';
      emailLbl.textContent = ch.email_label;
      const emailLink = doc.createElement('a');
      emailLink.className = 'contact-link';
      emailLink.href = `mailto:${ch.email}`;
      emailLink.textContent = ch.email;
      emailRow.append(emailLbl, emailLink);

      card.append(title, desc, emailRow);

      if (ch.response_time_value) {
        const respRow = doc.createElement('div');
        respRow.className = 'meta-item';
        const respLbl = doc.createElement('span');
        respLbl.className = 'meta-label';
        respLbl.textContent = ch.response_time_label || 'Respuesta estimada:';
        const respVal = doc.createElement('span');
        respVal.className = 'meta-val';
        respVal.textContent = ch.response_time_value;
        respRow.append(respLbl, respVal);
        card.appendChild(respRow);
      }

      if (
        ch.shortcut_label &&
        ch.shortcut_destination &&
        validateSafeLinkDestination(ch.shortcut_destination)
      ) {
        const scRow = doc.createElement('div');
        scRow.className = 'meta-item';
        const scLink = doc.createElement('a');
        scLink.className = 'legal-shortcut';
        scLink.href = ch.shortcut_destination;
        scLink.textContent = ch.shortcut_label;
        if (ch.shortcut_destination.startsWith('https://')) {
          scLink.target = '_blank';
          scLink.rel = 'noopener noreferrer';
        }
        scRow.appendChild(scLink);
        card.appendChild(scRow);
      }

      stampAstroScope(card, scope);
      frag.appendChild(card);
    }
    channelsHost.replaceChildren(frag);
  }

  const infoCard = doc.querySelector<HTMLElement>('[data-page-field="info_card"]');
  if (infoCard) {
    infoCard.hidden = !content.info_card.visible;
    setFieldText(doc, '[data-page-field="info_card.title"]', content.info_card.title);
    setFieldText(doc, '[data-page-field="info_card.text"]', content.info_card.text);
  }
}

// ============================================================================
// 3. Preguntas Frecuentes (/preguntas-frecuentes) + FAQPage JSON-LD (SC-009)
// ============================================================================

export function buildFaqPageSchema(content: FaqPagePayload): Record<string, any> {
  const mainEntity: Array<Record<string, any>> = [];
  for (const cat of content.categories || []) {
    for (const item of cat.items || []) {
      if (!item.question || !item.answer) continue;
      mainEntity.push({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      });
    }
  }
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity,
  };
}

function syncFaqJsonLd(content: FaqPagePayload, doc: Document): void {
  const schema = buildFaqPageSchema(content);
  let script = doc.querySelector<HTMLScriptElement>(
    'script[type="application/ld+json"][data-faq-schema]'
  );
  if (!script) {
    // Reutilizar script JSON-LD de tipo FAQPage emitido por PublicLayout en SSG sin duplicarlo
    const existing = Array.from(
      doc.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]')
    ).find((s) => (s.textContent || '').includes('"FAQPage"'));
    if (existing) {
      script = existing;
      script.setAttribute('data-faq-schema', 'true');
    }
  }
  if (!script) {
    script = doc.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-faq-schema', 'true');
    doc.head.appendChild(script);
  }
  script.textContent = JSON.stringify(schema);
}

export function applyFaqPageContent(
  content: FaqPagePayload,
  officialPhone?: string,
  doc: Document = document
): void {
  const root = doc.querySelector('.faq-page');
  const scope = detectAstroScopeAttr(root);
  updateSeoMetadata(doc, content.seo);

  setFieldText(doc, '[data-page-field="header.tag"]', content.header.tag, true);
  setFieldText(doc, '[data-page-field="header.title"]', content.header.title);
  setFieldText(doc, '[data-page-field="header.lead"]', content.header.lead);

  const catsHost = doc.querySelector<HTMLElement>('[data-page-list="categories"]');
  if (catsHost && Array.isArray(content.categories)) {
    const frag = doc.createDocumentFragment();
    for (const cat of content.categories) {
      const section = doc.createElement('section');
      section.className = 'faq-category';
      if (cat.anchor_id) {
        section.id = cat.anchor_id;
      }

      const h2 = doc.createElement('h2');
      h2.className = 'category-title';
      h2.textContent = cat.name;

      const acc = doc.createElement('div');
      acc.className = 'faq-accordion';

      for (const item of cat.items || []) {
        const details = doc.createElement('details');
        details.className = 'faq-item';

        const summary = doc.createElement('summary');
        summary.className = 'faq-question';
        const qSpan = doc.createElement('span');
        qSpan.textContent = item.question;
        const icon = doc.createElement('span');
        icon.className = 'faq-toggle-icon';
        icon.setAttribute('aria-hidden', 'true');
        icon.textContent = '+';
        summary.append(qSpan, icon);

        const ans = doc.createElement('div');
        ans.className = 'faq-answer';
        const p = doc.createElement('p');
        p.textContent = item.answer;
        ans.appendChild(p);

        details.append(summary, ans);
        acc.appendChild(details);
      }

      section.append(h2, acc);
      stampAstroScope(section, scope);
      frag.appendChild(section);
    }
    catsHost.replaceChildren(frag);
  }

  setFieldText(doc, '[data-page-field="cta.title"]', content.cta.title);
  setFieldText(doc, '[data-page-field="cta.description"]', content.cta.description);

  const resolvedPhone = normalizePhone(officialPhone || DEFAULT_OFFICIAL_WHATSAPP_PHONE);
  setOfficialWhatsAppPhone(resolvedPhone);
  const ctaBtn = doc.querySelector<HTMLAnchorElement>('[data-page-field="cta.button"]');
  if (ctaBtn) {
    ctaBtn.textContent = content.cta.button_label;
    ctaBtn.href = buildGeneralWhatsAppLink(content.cta.whatsapp_message, resolvedPhone);
  }

  syncFaqJsonLd(content, doc);
}

// ============================================================================
// 4 y 5. Documentos Legales (/politica-de-privacidad y /terminos-y-condiciones)
// ============================================================================

export function applyLegalPageContent(
  content: LegalPagePayload,
  doc: Document = document
): void {
  const root = doc.querySelector('.legal-page');
  const scope = detectAstroScopeAttr(root);
  updateSeoMetadata(doc, content.seo);

  setFieldText(doc, '[data-page-field="header.tag"]', content.header.tag, true);
  setFieldText(doc, '[data-page-field="header.title"]', content.header.title);

  const formattedDate = formatLegalDateEs(content.header.last_updated_date);
  const metaLine = content.header.legal_note
    ? `Última actualización: ${formattedDate} | ${content.header.legal_note}`
    : `Última actualización: ${formattedDate}`;
  setFieldText(doc, '[data-page-field="header.date"]', metaLine);

  const sectionsHost = doc.querySelector<HTMLElement>('[data-page-list="sections"]');
  if (sectionsHost && Array.isArray(content.sections)) {
    const frag = doc.createDocumentFragment();
    content.sections.forEach((sec, idx) => {
      const block = doc.createElement('section');
      block.className = 'legal-block';
      if (sec.anchor_id) {
        block.id = sec.anchor_id;
      }

      const h2 = doc.createElement('h2');
      h2.textContent = `${idx + 1}. ${sec.title}`;
      block.appendChild(h2);

      for (const para of sec.paragraphs || []) {
        const p = doc.createElement('p');
        p.appendChild(renderSafeRichTextToFragment(para, 'legal', doc));
        block.appendChild(p);
      }

      if (sec.items && sec.items.length > 0) {
        const ul = doc.createElement('ul');
        ul.className = 'legal-list';
        for (const item of sec.items) {
          const li = doc.createElement('li');
          if (item.label) {
            const strong = doc.createElement('strong');
            strong.textContent = item.label;
            li.appendChild(strong);
            li.appendChild(doc.createTextNode(' '));
          }
          li.appendChild(renderSafeRichTextToFragment(item.content, 'legal', doc));
          ul.appendChild(li);
        }
        block.appendChild(ul);
      }

      stampAstroScope(block, scope);
      frag.appendChild(block);
    });
    sectionsHost.replaceChildren(frag);
  }
}

// ============================================================================
// Orquestador en vivo por página + Fallback Modular + Storage/Pageshow Sync
// ============================================================================

function isValidPagePayload(pageKey: StorefrontPageKey, payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') return false;
  const obj = payload as Record<string, unknown>;
  if (!obj.seo || typeof obj.seo !== 'object') return false;
  if (pageKey === 'nosotros') return Boolean(obj.hero && obj.story && obj.ethics && obj.manifesto && obj.cta);
  if (pageKey === 'contacto') return Boolean(obj.header && obj.whatsapp && Array.isArray(obj.secondary_channels));
  if (pageKey === 'preguntas_frecuentes') return Boolean(obj.header && Array.isArray(obj.categories) && obj.cta);
  return Boolean(obj.header && Array.isArray(obj.sections) && obj.sections.length > 0);
}

function applyByKey<K extends StorefrontPageKey>(
  pageKey: K,
  content: StorefrontPagePayloadMap[K],
  officialPhone: string,
  doc: Document
): void {
  if (pageKey === 'nosotros') {
    applyAboutPageContent(content as AboutPagePayload, doc);
  } else if (pageKey === 'contacto') {
    applyContactPageContent(content as ContactPagePayload, officialPhone, doc);
  } else if (pageKey === 'preguntas_frecuentes') {
    applyFaqPageContent(content as FaqPagePayload, officialPhone, doc);
  } else {
    applyLegalPageContent(content as LegalPagePayload, doc);
  }
  scrollToActiveHash(doc);
}

async function fetchLiveOrFallback<K extends StorefrontPageKey>(
  pageKey: K
): Promise<{ content: StorefrontPagePayloadMap[K]; officialPhone: string }> {
  if (typeof window !== 'undefined' && SessionManager.isDemoActive()) {
    try {
      const demo = DemoStorage.getPublicStorefrontPage(pageKey);
      if (isValidPagePayload(pageKey, demo.content)) {
        return {
          content: demo.content,
          officialPhone: demo.official_whatsapp_phone || DEFAULT_OFFICIAL_WHATSAPP_PHONE,
        };
      }
    } catch {
      // Fallback institucional
    }
  }

  try {
    const signal =
      typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? AbortSignal.timeout(8000)
        : undefined;
    const res = await fetch(`${resolvePublicPageApiUrl(pageKey)}?t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal,
    });
    if (res.ok) {
      const data = (await res.json()) as PublicStorefrontPageOut<K>;
      if (isValidPagePayload(pageKey, data?.content)) {
        return {
          content: data.content,
          officialPhone: data.official_whatsapp_phone || DEFAULT_OFFICIAL_WHATSAPP_PHONE,
        };
      }
    }
  } catch {
    // Aislamiento modular de fallos: desplegar respaldo institucional completo sin errores
  }

  return {
    content: getInitialPageContent(pageKey),
    officialPhone: DEFAULT_OFFICIAL_WHATSAPP_PHONE,
  };
}

export async function initPublicPageLiveSync(
  pageKey: StorefrontPageKey,
  doc: Document = document
): Promise<void> {
  const runSync = async () => {
    const { content, officialPhone } = await fetchLiveOrFallback(pageKey);
    setOfficialWhatsAppPhone(officialPhone);
    applyByKey(pageKey, content, officialPhone, doc);
  };

  await runSync();

  if (typeof window === 'undefined' || syncedPages.has(pageKey)) {
    return;
  }
  syncedPages.add(pageKey);

  window.addEventListener('storage', (ev: StorageEvent) => {
    if (ev.key === PAGES_PUBLISHED_STORAGE_KEY || ev.key === DEMO_PAGES_STORAGE_KEY) {
      void runSync();
    }
  });

  window.addEventListener('pageshow', (ev: PageTransitionEvent) => {
    if (ev.persisted) {
      void runSync();
    }
  });
}
