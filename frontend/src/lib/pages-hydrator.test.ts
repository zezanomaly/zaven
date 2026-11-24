/**
 * Pruebas unitarias de hidratación en vivo del Storefront para las 5 páginas
 * administrables (034-storefront-pages-cms · US1..US6, FR-003..FR-014, SC-003, SC-008, SC-009).
 *
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  applyAboutPageContent,
  applyContactPageContent,
  applyFaqPageContent,
  applyLegalPageContent,
  buildFaqPageSchema,
  initPublicPageLiveSync,
  resetPagesHydratorState,
  scrollToActiveHash,
} from './pages-hydrator';
import { INITIAL_PAGES_CONTENT } from './pages-seeds';
import { DemoStorage } from './demo-storage';
import { SessionManager } from './session';

describe('pages-hydrator — Hidratación segura, anclas, JSON-LD y respaldo modular', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    document.head.innerHTML = '<title>Inicial</title><meta name="description" content="Inicial">';
    window.history.replaceState(null, '', '/');
    sessionStorage.clear();
    localStorage.clear();
    resetPagesHydratorState();
    vi.restoreAllMocks();
  });

  it('US1: hidrata Nosotros preservando data-astro-cid-*, negrita segura (cero innerHTML XSS) y numeración 01..0N', () => {
    document.body.innerHTML = `
      <div class="about-page" data-astro-cid-about="true">
        <span data-page-field="hero.tag"></span>
        <h1 data-page-field="hero.title"></h1>
        <p data-page-field="hero.lead"></p>
        <h2 data-page-field="story.title"></h2>
        <div data-page-list="story.paragraphs"></div>
        <span data-page-field="story.feature_card.metric"></span>
        <span data-page-field="story.feature_card.label"></span>
        <p data-page-field="story.feature_card.description"></p>
        <span data-page-field="ethics.tag"></span>
        <h2 data-page-field="ethics.title"></h2>
        <p data-page-field="ethics.subtitle"></p>
        <div data-page-list="ethics.pillars"></div>
        <blockquote data-page-field="manifesto.quote"></blockquote>
        <cite data-page-field="manifesto.author"></cite>
        <h2 data-page-field="cta.title"></h2>
        <p data-page-field="cta.description"></p>
        <div data-page-list="cta.buttons"></div>
      </div>
    `;

    const payload = JSON.parse(JSON.stringify(INITIAL_PAGES_CONTENT.nosotros));
    payload.hero.title = 'Nuevo Manifiesto ZAVEN';
    payload.story.paragraphs = ['Tela **260g** con <script>alert(1)</script>.'];
    payload.ethics.pillars = [
      { id: 'p1', title: 'Pilar Uno', description: 'Desc 1' },
      { id: 'p2', title: 'Pilar Dos', description: 'Desc 2' },
    ];

    applyAboutPageContent(payload, document);

    expect(document.title).toBe(payload.seo.title);
    expect(document.querySelector('[data-page-field="hero.title"]')?.textContent).toBe(
      'Nuevo Manifiesto ZAVEN'
    );
    const para = document.querySelector('[data-page-list="story.paragraphs"] p');
    expect(para?.hasAttribute('data-astro-cid-about')).toBe(true);
    expect(para?.querySelector('strong')?.textContent).toBe('260g');
    expect(para?.querySelector('script')).toBeNull();
    expect(para?.textContent).toContain('<script>alert(1)</script>');

    const nums = Array.from(document.querySelectorAll('.ethics-icon')).map((e) => e.textContent);
    expect(nums).toEqual(['01', '02']);
  });

  it('US2: hidrata Contacto actualizando número oficial de WhatsApp, canales secundarios y tarjeta opcional', () => {
    document.body.innerHTML = `
      <div class="contact-page" data-astro-cid-contact="true">
        <span data-page-field="header.tag"></span>
        <h1 data-page-field="header.title"></h1>
        <p data-page-field="header.lead"></p>
        <div data-page-field="whatsapp.badge"></div>
        <h2 data-page-field="whatsapp.title"></h2>
        <p data-page-field="whatsapp.description"></p>
        <div data-page-list="whatsapp.meta"></div>
        <a data-page-field="whatsapp.button" href="#"></a>
        <div data-page-list="secondary_channels"></div>
        <div data-page-field="info_card">
          <h3 data-page-field="info_card.title"></h3>
          <p data-page-field="info_card.text"></p>
        </div>
      </div>
    `;

    const payload = JSON.parse(JSON.stringify(INITIAL_PAGES_CONTENT.contacto));
    payload.whatsapp.phone_display = '+57 315 555 0199';
    payload.whatsapp.phone_e164 = '573155550199';
    payload.info_card.visible = false;

    applyContactPageContent(payload, '573155550199', document);

    const waBtn = document.querySelector<HTMLAnchorElement>('[data-page-field="whatsapp.button"]');
    expect(waBtn?.href).toContain('https://wa.me/573155550199?text=');
    const infoCard = document.querySelector<HTMLElement>('[data-page-field="info_card"]');
    expect(infoCard?.hidden).toBe(true);
  });

  it('US3: hidrata Preguntas Frecuentes con ancla #cuidados, WhatsApp sincronizado y FAQPage JSON-LD sin borradores', () => {
    document.body.innerHTML = `
      <div class="faq-page" data-astro-cid-faq="true">
        <span data-page-field="header.tag"></span>
        <h1 data-page-field="header.title"></h1>
        <p data-page-field="header.lead"></p>
        <div data-page-list="categories"></div>
        <h3 data-page-field="cta.title"></h3>
        <p data-page-field="cta.description"></p>
        <a data-page-field="cta.button" href="#"></a>
      </div>
    `;

    const payload = JSON.parse(JSON.stringify(INITIAL_PAGES_CONTENT.preguntas_frecuentes));
    applyFaqPageContent(payload, '573155550199', document);

    const cuidadosSection = document.getElementById('cuidados');
    expect(cuidadosSection).not.toBeNull();
    expect(cuidadosSection?.querySelector('.category-title')?.textContent).toBe(
      'Cuidados de la Prenda'
    );

    const ctaBtn = document.querySelector<HTMLAnchorElement>('[data-page-field="cta.button"]');
    expect(ctaBtn?.href).toContain('https://wa.me/573155550199?text=');

    const schemaScript = document.querySelector('script[type="application/ld+json"][data-faq-schema]');
    expect(schemaScript).not.toBeNull();
    const parsedSchema = JSON.parse(schemaScript!.textContent || '{}');
    expect(parsedSchema['@type']).toBe('FAQPage');
    expect(parsedSchema.mainEntity.length).toBe(12);

    const directSchema = buildFaqPageSchema(payload);
    expect(directSchema.mainEntity[0].name).toBe(payload.categories[0].items[0].question);
  });

  it('US4/US5: hidrata documentos legales con fecha española, numeración automática, formato enriquecido y #retracto', () => {
    document.body.innerHTML = `
      <div class="legal-page" data-astro-cid-legal="true">
        <span data-page-field="header.tag"></span>
        <h1 data-page-field="header.title"></h1>
        <p data-page-field="header.date"></p>
        <div data-page-list="sections"></div>
      </div>
    `;

    const terms = JSON.parse(JSON.stringify(INITIAL_PAGES_CONTENT.terminos_y_condiciones));
    applyLegalPageContent(terms, document);

    expect(document.querySelector('[data-page-field="header.date"]')?.textContent).toContain(
      '30 de octubre de 2026'
    );
    const retractoEl = document.getElementById('retracto');
    expect(retractoEl).not.toBeNull();
    expect(retractoEl?.querySelector('h2')?.textContent).toBe(
      '5. Derecho de Retracto (Artículo 47, Ley 1480 de 2011)'
    );

    // Verificar scroll a hash activo
    const scrollSpy = vi.fn();
    retractoEl!.scrollIntoView = scrollSpy;
    window.history.replaceState(null, '', '/terminos-y-condiciones#retracto');
    scrollToActiveHash(document);
    expect(scrollSpy).toHaveBeenCalled();

    // Privacidad renderiza <code> y mailto: sin XSS
    const privacy = JSON.parse(JSON.stringify(INITIAL_PAGES_CONTENT.politica_de_privacidad));
    applyLegalPageContent(privacy, document);
    expect(document.querySelector('.legal-block code')?.textContent).toBe('anonymize_ip: true');
    expect(document.querySelector('.legal-block a[href="mailto:privacidad@zaven.co"]')).not.toBeNull();
  });

  it('US6: aplica respaldo modular sin errores ante fallo de red y sincroniza en Modo Demo / pestañas', async () => {
    document.body.innerHTML = `
      <div class="about-page">
        <h1 data-page-field="hero.title">Original</h1>
      </div>
    `;

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('API caída')));
    await initPublicPageLiveSync('nosotros');
    expect(document.querySelector('[data-page-field="hero.title"]')?.textContent).toBe(
      INITIAL_PAGES_CONTENT.nosotros.hero.title
    );

    // En Modo Demo, hidrata desde DemoStorage sin red
    resetPagesHydratorState();
    SessionManager.setDemoSession();
    DemoStorage.initialize(true);
    const about = DemoStorage.getStorefrontPage('nosotros');
    const draft = JSON.parse(JSON.stringify(about.draft_payload));
    draft.hero.title = 'Publicado en Modo Demo';
    const saved = DemoStorage.saveStorefrontPageDraft('nosotros', draft, about.revision_id);
    DemoStorage.publishStorefrontPages({
      page_key: 'nosotros',
      expected_revision_id: saved.revision_id,
    });

    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    await initPublicPageLiveSync('nosotros');
    expect(document.querySelector('[data-page-field="hero.title"]')?.textContent).toBe(
      'Publicado en Modo Demo'
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
