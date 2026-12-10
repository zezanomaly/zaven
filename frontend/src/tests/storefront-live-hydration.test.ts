// @vitest-environment jsdom
/**
 * Suite TDD para la hidratación completa en tiempo real del Storefront (todas las 9 secciones).
 * Garantiza que cualquier cambio publicado desde /admin/storefront se refleje inmediatamente
 * en el sitio público sin depender de recompilación SSG.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { PublicStorefrontContent } from '../types/storefront';
import {
  applyStorefrontContent,
  applyBrandingContent,
  hydrateStorefront,
  resolveStorefrontApiUrl,
  resetHydrationCache,
  sanitizeSvgIcon,
  STOREFRONT_PUBLISHED_SIGNAL_KEY,
} from '../lib/storefront-hydrator';

const LIVE_ZEZ_PAYLOAD: PublicStorefrontContent = {
  branding: {
    header_logo_dark: {
      public_url: 'https://api.zez-anomaly.com/media/zaven/header-dark.png',
      alt_text: 'ZEZ Header Dark',
    },
    header_logo_light: {
      public_url: 'https://api.zez-anomaly.com/media/zaven/header-light.png',
      alt_text: 'ZEZ Header Light',
    },
    floating_logo_dark: {
      public_url: 'https://api.zez-anomaly.com/media/zaven/floating-dark.png',
      alt_text: 'ZEZ Floating Dark',
    },
    floating_logo_light: {
      public_url: 'https://api.zez-anomaly.com/media/zaven/floating-light.png',
      alt_text: 'ZEZ Floating Light',
    },
    footer_logo_dark: {
      public_url: 'https://api.zez-anomaly.com/media/zaven/footer-dark.png',
      alt_text: 'ZEZ Footer Dark',
    },
    footer_logo_light: {
      public_url: 'https://api.zez-anomaly.com/media/zaven/footer-light.png',
      alt_text: 'ZEZ Footer Light',
    },
  },
  seo: {
    title: 'ZEZ ANOMALY · Streetwear Gráfico de Autor en Colombia',
    description: 'Ediciones limitadas en algodón 240g con ilustraciones originales de autor y confección ética en Colombia.',
  },
  hero: {
    badge: 'Drop 02 · ZEZ Anomaly',
    title: 'ARTE QUE SE VISTE. IDENTIDAD QUE NO SE IMITA.',
    lead: 'No seguimos patrones. Exploramos ideas y transformamos el arte gráfico en prendas con identidad propia.',
    cta_text: 'EXPLORAR LOS DROPS →',
    cta_destination: '#colecciones-activas',
    proof_strip_text: 'INDEPENDENT DESIGN · GRAPHIC STREETWEAR · ANOMALY CULTURE',
    cover_image: {
      url: 'https://api.zez-anomaly.com/media/zaven/cover-dark.png',
      public_url: 'https://api.zez-anomaly.com/media/zaven/cover-dark.png',
      alt_text: 'Portada Canónica ZEZ',
      aspect_ratio: '4/5',
    },
    cover_image_light: {
      url: 'https://api.zez-anomaly.com/media/zaven/cover-light.png',
      public_url: 'https://api.zez-anomaly.com/media/zaven/cover-light.png',
      alt_text: 'Portada Clara ZEZ',
      aspect_ratio: '4/5',
    },
    cover_image_dark: {
      url: 'https://api.zez-anomaly.com/media/zaven/cover-dark.png',
      public_url: 'https://api.zez-anomaly.com/media/zaven/cover-dark.png',
      alt_text: 'Portada Oscura ZEZ',
      aspect_ratio: '4/5',
    },
    background_image_light: 'https://api.zez-anomaly.com/media/zaven/hero-bg-light.webp',
    background_image_dark: 'https://api.zez-anomaly.com/media/zaven/hero-bg-dark.webp',
  },
  tagline: {
    label: 'THE ANOMALY PHILOSOPHY',
    quote: 'No nacimos para encajar. Creamos para expresar.',
    background_image_light: {
      url: 'https://api.zez-anomaly.com/media/zaven/tagline-light.webp',
      public_url: 'https://api.zez-anomaly.com/media/zaven/tagline-light.webp',
      alt_text: 'Fondo Tagline Light',
    },
    background_image_dark: {
      url: 'https://api.zez-anomaly.com/media/zaven/tagline-dark.webp',
      public_url: 'https://api.zez-anomaly.com/media/zaven/tagline-dark.webp',
      alt_text: 'Fondo Tagline Dark',
    },
  },
  benefits: {
    badge: 'MORE THAN A PIECE OF CLOTHING',
    title: 'DISEÑADO CON INTENCIÓN. CREADO PARA EXPRESAR',
    subtitle: 'Cada pieza representa una idea. Cada detalle forma parte de una identidad.',
    items: [
      {
        id: 'benefit-1',
        title: 'ARTE GRÁFICO ORIGINAL',
        description: 'Ilustraciones y composiciones visuales desarrolladas para expresar conceptos.',
        icon_svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2L2 22h20z"/></svg>',
      },
      {
        id: 'benefit-2',
        title: 'CONSTRUCCIÓN OVERSIZE',
        description: 'Una silueta de carácter urbano, con estructura y presencia.',
        icon_svg: null,
      },
      {
        id: 'benefit-3',
        title: 'EDICIONES LIMITADAS',
        description: 'Cada drop desarrolla un universo gráfico propio.',
        icon_svg: null,
      },
    ],
    background_image_light: {
      url: 'https://api.zez-anomaly.com/media/zaven/ben-light.webp',
      public_url: 'https://api.zez-anomaly.com/media/zaven/ben-light.webp',
    },
    background_image_dark: {
      url: 'https://api.zez-anomaly.com/media/zaven/ben-dark.webp',
      public_url: 'https://api.zez-anomaly.com/media/zaven/ben-dark.webp',
    },
  },
  how_it_works: {
    badge: 'YOUR PIECE. YOUR CHOICE.',
    title: 'ENCUENTRA TU PIEZA. HAZLA PARTE DE TU IDENTIDAD.',
    subtitle: 'Comprar en ZEZ es un proceso directo y personalizado.',
    steps: [
      { number: '01', title: 'EXPLORA EL DROP', description: 'Descubre las colecciones y tallas disponibles.' },
      { number: '02', title: 'CONFIRMA TU PEDIDO', description: 'Contacta a nuestro equipo por WhatsApp.' },
      { number: '03', title: 'RECIBE TU PIEZA', description: 'Finaliza tu compra y recibe tu prenda ZEZ.' },
    ],
    background_image_light: null,
    background_image_dark: null,
  },
  drop_gallery: {
    eyebrow: 'THE ANOMALY COLLECTIONS',
    title: 'FOUR IDEAS. ONE DIFFERENT MINDSET.',
    mouse_hint: 'Rueda para explorar',
    touch_hint: 'Desliza el pasillo',
    tag_action_text: 'VER DROP',
  },
  social_proof: {
    badge: 'MORE THAN A BRAND. A COMMUNITY.',
    title: 'DIFERENTES PERSPECTIVAS. UNA MISMA LIBERTAD.',
    subtitle: 'ZEZ es un espacio para quienes encuentran en el arte una forma de interpretar el mundo.',
    stats: [
      { value: '150', label: 'Ediciones numeradas' },
      { value: '260g', label: 'Algodón pesado' },
    ],
    testimonials: [
      {
        id: 't-2',
        position: 2,
        quote: 'Segundo testimonio ordenado.',
        author: 'Laura Ríos',
        role: 'Ilustradora',
        city: null,
        item: 'Camiseta Anomalía · M',
      },
      {
        id: 't-1',
        position: 1,
        quote: 'Primer testimonio en orden posicional.',
        author: 'Camilo Torres',
        role: 'Director de Arte',
        city: 'Medellín',
        item: 'Camiseta Caos · L',
      },
    ],
    background_image_light: null,
    background_image_dark: 'https://api.zez-anomaly.com/media/zaven/sp-dark.webp',
  },
  faq: {
    badge: 'NEED TO KNOW MORE?',
    title: 'ANTES DE ELEGIR TU PIEZA.',
    subtitle: 'Resolvemos tus dudas sobre prendas y proceso de compra.',
    items: [
      {
        id: 'faq-b',
        position: 2,
        question: '¿Realizan envíos a todo Colombia?',
        answer: 'Sí, enviamos a todo el territorio colombiano.',
      },
      {
        id: 'faq-a',
        position: 1,
        question: '¿Qué es ZEZ ANOMALY?',
        answer: 'ZEZ es una marca de streetwear que conecta el diseño gráfico y la expresión individual.',
      },
    ],
    background_image_light: null,
    background_image_dark: null,
  },
  final_cta: {
    badge: 'YOUR NEXT EXPRESSION STARTS HERE',
    title: 'NO SIGAS EL PATRÓN. CREA EL TUYO.',
    description: 'Cada idea tiene una historia. Explora el universo ZEZ.',
    cta_text: 'DESCUBRIR COLECCIONES →',
    cta_destination: '/colecciones',
    divider_text: 'O ÚNETE AL ACCESO PRIORITARIO',
    lead_form: {
      title: 'Únete al acceso prioritario',
      description: 'Recibe novedades de próximos drops antes del lanzamiento público.',
    },
    background_image_light: 'https://api.zez-anomaly.com/media/zaven/cta-light.webp',
    background_image_dark: null,
  },
};

function mountFullStorefrontDom(): void {
  document.title = 'Título Inicial · ZAVEN';
  document.head.innerHTML = `
    <meta name="description" content="Descripción inicial" />
    <meta property="og:title" content="Título Inicial" />
    <meta property="og:description" content="Descripción inicial" />
    <meta name="twitter:title" content="Título Inicial" />
    <meta name="twitter:description" content="Descripción inicial" />
    <script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebSite', '@id': 'https://zez-anomaly.com/#website', name: 'ZAVEN', description: 'Descripción inicial' },
        {
          '@type': 'FAQPage',
          '@id': 'https://zez-anomaly.com/#faq',
          mainEntity: [
            { '@type': 'Question', name: 'Vieja pregunta', acceptedAnswer: { '@type': 'Answer', text: 'Vieja respuesta' } },
          ],
        },
      ],
    })}</script>
  `;

  document.body.innerHTML = `
    <header id="main-public-header" class="public-header is-floating" data-astro-cid-header>
      <div class="header-container" data-astro-cid-header>
        <a href="/" class="brand-link" id="brand-wordmark-title" data-astro-cid-header>
          <img src="/assets/isologo-negativo.svg" alt="ZAVEN" class="brand-isologo isologo-negativo" data-astro-cid-header />
          <img src="/assets/isologo-positivo.svg" alt="ZAVEN" class="brand-isologo isologo-positivo" data-astro-cid-header />
        </a>
      </div>
      <div id="liquid-capsule-container" class="liquid-capsule-container" data-astro-cid-capsule>
        <a href="/" class="brand-link" id="capsule-brand-link" data-astro-cid-capsule>
          <img src="/assets/isologo-negativo.svg" alt="ZAVEN" class="brand-isologo isologo-negativo" data-astro-cid-capsule />
          <img src="/assets/isologo-positivo.svg" alt="ZAVEN" class="brand-isologo isologo-positivo" data-astro-cid-capsule />
          <span class="orb-brand-mark"><img src="/assets/ZEZ_LOGO_DARK.png" class="orb-brand-logo orb-logo-dark" /><img src="/assets/ZEZ_LOGO_LIGHT.png" class="orb-brand-logo orb-logo-light" /></span>
        </a>
      </div>
    </header>

    <main id="main-content">
      <section id="hero-cinematic" data-astro-cid-hero>
        <div class="hero__bg-layer hero__bg-layer--light" style="background-image: url('/images/hero/hero-bg-default-light.webp');"></div>
        <div class="hero__bg-layer hero__bg-layer--dark" style="background-image: url('/images/hero/hero-bg-default-dark.webp');"></div>
        <span class="hero-badge">Viejo Badge</span>
        <h1 id="hero-title" class="hero-title">Viejo Titulo</h1>
        <p class="hero-lead">Viejo Lead</p>
        <a href="#drop-activo" id="hero-cta-btn"><span>VIEJO CTA</span><span class="visually-hidden">Explorar colección</span></a>
        <div class="hero-proof-strip"><div class="proof-indicator"><span class="proof-dot"></span><span class="proof-text">100 unidades numeradas por referencia</span></div></div>
        <div class="image-frame">
          <div class="hero-cover-layer hero-cover-layer--light">
            <div class="cloudinary-image-box hero-image"><img src="https://res.cloudinary.com/demo/old-light.jpg" srcset="https://res.cloudinary.com/demo/w_640/old-light.jpg 640w" sizes="100vw" alt="Old Light" data-original-src="old-light" /></div>
          </div>
          <div class="hero-cover-layer hero-cover-layer--dark">
            <div class="cloudinary-image-box hero-image"><img src="https://res.cloudinary.com/demo/old-dark.jpg" srcset="https://res.cloudinary.com/demo/w_640/old-dark.jpg 640w" sizes="100vw" alt="Old Dark" data-original-src="old-dark" /></div>
          </div>
        </div>
      </section>

      <section id="tagline-reveal" data-astro-cid-tagline>
        <div class="theme-bg-layer theme-bg-layer--light"></div>
        <div class="theme-bg-layer theme-bg-layer--dark"></div>
        <p class="visually-hidden">Viejo tagline</p>
        <div class="tagline-visual">
          <span class="tagline-label" data-astro-cid-tagline>Vieja etiqueta</span>
          <p class="tagline-quote" data-astro-cid-tagline>
            <span class="reveal-word" data-word-index="0" data-astro-cid-tagline>Viejo&nbsp;</span>
          </p>
        </div>
      </section>

      <section id="beneficios-showcase" data-astro-cid-benefits>
        <div class="theme-bg-layer theme-bg-layer--light"></div>
        <div class="theme-bg-layer theme-bg-layer--dark"></div>
        <div class="benefits-header" data-astro-cid-benefits>
          <span class="benefits-badge" data-astro-cid-benefits>Propuesta de autor</span>
          <h2 id="benefits-heading" class="benefits-title" data-astro-cid-benefits>Viejo Beneficios</h2>
          <p class="benefits-subtitle" data-astro-cid-benefits>Viejo subtitulo</p>
        </div>
        <div class="benefits-grid" id="benefits-grid" data-astro-cid-benefits>
          <article class="benefit-card benefit-card-3d benefit-card-interactive" data-card-index="0" data-astro-cid-benefits>
            <div class="benefit-icon-box" data-astro-cid-benefits></div>
            <h3 class="benefit-card-title" data-astro-cid-benefits>Viejo 1</h3>
            <p class="benefit-card-desc" data-astro-cid-benefits>Viejo desc 1</p>
          </article>
        </div>
        <div class="benefits-carousel-indicators" data-astro-cid-benefits>
          <span class="carousel-indicator-dot active" data-dot-index="0" data-astro-cid-benefits></span>
        </div>
      </section>

      <section id="como-funciona-showcase" data-astro-cid-how>
        <div class="theme-bg-layer theme-bg-layer--light"></div>
        <div class="theme-bg-layer theme-bg-layer--dark"></div>
        <div class="how-header" data-astro-cid-how>
          <span class="how-badge" data-astro-cid-how>Proceso transparente</span>
          <h2 id="how-heading" class="how-title" data-astro-cid-how>Viejo Como Funciona</h2>
          <p class="how-subtitle" data-astro-cid-how>Viejo subtitulo how</p>
        </div>
        <div class="how-grid how-timeline" id="how-grid" data-astro-cid-how>
          <div class="how-it-works-line-container" id="line-container"></div>
          <article class="how-card" data-step="1" id="step-1"><div class="step-badge-wrapper"><span class="step-number-badge">01</span></div><h3 class="step-card-title">Viejo P1</h3><p class="step-card-desc">Viejo D1</p></article>
          <article class="how-card" data-step="2" id="step-2"><div class="step-badge-wrapper"><span class="step-number-badge">02</span></div><h3 class="step-card-title">Viejo P2</h3><p class="step-card-desc">Viejo D2</p></article>
          <article class="how-card" data-step="3" id="step-3"><div class="step-badge-wrapper"><span class="step-number-badge">03</span></div><h3 class="step-card-title">Viejo P3</h3><p class="step-card-desc">Viejo D3</p></article>
        </div>
      </section>

      <section id="drop-activo" class="aisle drop-gallery-root" data-astro-cid-drop>
        <div class="aisle__titles" data-astro-cid-drop>
          <p class="eyebrow" data-astro-cid-drop><span class="pulse-dot" aria-hidden="true" data-astro-cid-drop></span>Drop Activo · Colecciones</p>
          <h2 id="aisle-title" class="drop-gallery-title" data-astro-cid-drop>Pasillo de Autor</h2>
        </div>
        <div class="tag" id="tag" data-tag-action-text="Ver" aria-hidden="true">
          <span class="tag__name"></span>
          <span class="tag__price"></span>
          <span class="tag__cta">Ver</span>
        </div>
        <div class="hint" id="hint">
          <span>
            <span class="mouse">Desplázate para avanzar</span>
            <span class="touch">Desliza para avanzar</span>
          </span>
        </div>
      </section>

      <section id="social-proof-showcase" data-astro-cid-social>
        <div class="theme-bg-layer theme-bg-layer--light"></div>
        <div class="theme-bg-layer theme-bg-layer--dark"></div>
        <div class="proof-header" data-astro-cid-social>
          <span class="proof-badge" data-astro-cid-social>Comunidad</span>
          <h2 id="proof-heading" class="proof-title" data-astro-cid-social>Viejo Proof</h2>
          <p class="proof-subtitle" data-astro-cid-social>Viejo sub proof</p>
        </div>
        <div class="stats-bar" data-astro-cid-social>
          <div class="stat-item" data-astro-cid-social><span class="stat-value">100</span><span class="stat-label">Viejo</span></div>
        </div>
        <div class="testimonials-carousel" data-testimonials-carousel>
          <div class="testimonials-track" id="testimonials-track" data-carousel-track data-astro-cid-social></div>
          <div class="carousel-pagination" data-astro-cid-social></div>
        </div>
      </section>

      <section id="faq-showcase" data-astro-cid-faq>
        <div class="theme-bg-layer theme-bg-layer--light"></div>
        <div class="theme-bg-layer theme-bg-layer--dark"></div>
        <div class="faq-header" data-astro-cid-faq>
          <span class="faq-badge" data-astro-cid-faq>Respuestas claras</span>
          <h2 id="faq-heading" class="faq-title" data-astro-cid-faq>Preguntas frecuentes</h2>
          <p class="faq-subtitle" data-astro-cid-faq>Viejo sub faq</p>
        </div>
        <div class="faq-accordion-list" data-astro-cid-faq>
          <details class="faq-item" id="faq-old" data-astro-cid-faq>
            <summary class="faq-summary" data-astro-cid-faq><span class="faq-question-text">Vieja?</span></summary>
            <div class="faq-answer"><p class="faq-answer-text">Vieja resp.</p></div>
          </details>
        </div>
      </section>

      <section id="final-cta-showcase" class="stacking-section-card final-cta-section-card" data-astro-cid-cta>
        <div class="theme-bg-layer theme-bg-layer--light"></div>
        <div class="theme-bg-layer theme-bg-layer--dark"></div>
        <div class="final-cta-content" data-astro-cid-cta>
          <span class="final-cta-badge" data-astro-cid-cta>Asegura tu pieza</span>
          <h2 id="final-cta-heading" class="final-cta-title" data-astro-cid-cta>Viejo CTA Final</h2>
          <p class="final-cta-desc" data-astro-cid-cta>Vieja desc CTA</p>
          <div class="final-cta-actions">
            <a href="#drop-activo" class="btn-final-primary" id="final-primary-cta" aria-label="Explorar colección">
              <span>Explorar colección</span>
            </a>
          </div>
          <div class="final-divider" data-astro-cid-cta>
            <span class="divider-text" data-astro-cid-cta>Viejo divisor</span>
          </div>
          <div class="lead-form-wrapper">
            <h3 class="lead-title">Viejo Lead Title</h3>
            <p class="lead-description">Viejo Lead Desc</p>
          </div>
        </div>
      </section>
    </main>

    <footer class="public-footer" data-astro-cid-footer>
      <a href="/" class="footer-brand" data-astro-cid-footer>
        <img src="/assets/isologo-negativo.svg" alt="ZAVEN" class="brand-isologo isologo-negativo" data-astro-cid-footer />
        <img src="/assets/isologo-positivo.svg" alt="ZAVEN" class="brand-isologo isologo-positivo" data-astro-cid-footer />
      </a>
    </footer>
  `;
}

describe('Storefront Live Hydration Engine (Todas las 9 secciones del Admin CMS)', () => {
  beforeEach(() => {
    mountFullStorefrontDom();
    resetHydrationCache();
    sessionStorage.clear();
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1. Hidrata las 6 variantes de logotipos de branding (Header, Cápsula Flotante y Footer) con sus alt_text', () => {
    applyBrandingContent(LIVE_ZEZ_PAYLOAD.branding, document);

    const headerDark = document.querySelector<HTMLImageElement>('#brand-wordmark-title .isologo-negativo');
    const headerLight = document.querySelector<HTMLImageElement>('#brand-wordmark-title .isologo-positivo');
    const floatingDark = document.querySelector<HTMLImageElement>('#capsule-brand-link .isologo-negativo');
    const floatingLight = document.querySelector<HTMLImageElement>('#capsule-brand-link .isologo-positivo');
    const footerDark = document.querySelector<HTMLImageElement>('.public-footer .footer-brand .isologo-negativo');
    const footerLight = document.querySelector<HTMLImageElement>('.public-footer .footer-brand .isologo-positivo');

    expect(headerDark?.src).toBe('https://api.zez-anomaly.com/media/zaven/header-dark.png');
    expect(headerDark?.alt).toBe('ZEZ Header Dark');
    expect(headerLight?.src).toBe('https://api.zez-anomaly.com/media/zaven/header-light.png');
    expect(headerLight?.alt).toBe('ZEZ Header Light');

    expect(floatingDark?.src).toBe('https://api.zez-anomaly.com/media/zaven/floating-dark.png');
    expect(floatingDark?.alt).toBe('ZEZ Floating Dark');
    expect(floatingLight?.src).toBe('https://api.zez-anomaly.com/media/zaven/floating-light.png');
    expect(floatingLight?.alt).toBe('ZEZ Floating Light');

    const orbDark = document.querySelector<HTMLImageElement>('#capsule-brand-link .orb-brand-logo.orb-logo-dark');
    const orbLight = document.querySelector<HTMLImageElement>('#capsule-brand-link .orb-brand-logo.orb-logo-light');
    expect(orbDark?.src).toBe('https://api.zez-anomaly.com/media/zaven/floating-dark.png');
    expect(orbLight?.src).toBe('https://api.zez-anomaly.com/media/zaven/floating-light.png');

    expect(footerDark?.src).toBe('https://api.zez-anomaly.com/media/zaven/footer-dark.png');
    expect(footerDark?.alt).toBe('ZEZ Footer Dark');
    expect(footerLight?.src).toBe('https://api.zez-anomaly.com/media/zaven/footer-light.png');
    expect(footerLight?.alt).toBe('ZEZ Footer Light');
  });

  it('2. Hidrata Hero completo incluyendo proof_strip_text, portadas light/dark eliminando srcset obsoleto y fondos en cascada', () => {
    applyStorefrontContent(LIVE_ZEZ_PAYLOAD, document);

    expect(document.querySelector('.hero-badge')?.textContent).toBe('Drop 02 · ZEZ Anomaly');
    expect(document.getElementById('hero-title')?.textContent).toBe('ARTE QUE SE VISTE. IDENTIDAD QUE NO SE IMITA.');
    expect(document.querySelector('.hero-lead')?.textContent).toBe(LIVE_ZEZ_PAYLOAD.hero.lead);
    expect(document.querySelector('#hero-cta-btn span')?.textContent).toBe('EXPLORAR LOS DROPS →');
    expect(document.getElementById('hero-cta-btn')?.getAttribute('href')).toBe('#colecciones-activas');
    expect(document.querySelector('.hero-proof-strip .proof-text')?.textContent).toBe(
      'INDEPENDENT DESIGN · GRAPHIC STREETWEAR · ANOMALY CULTURE'
    );

    const lightCover = document.querySelector<HTMLImageElement>('.hero-cover-layer--light img');
    const darkCover = document.querySelector<HTMLImageElement>('.hero-cover-layer--dark img');
    expect(lightCover?.src).toBe('https://api.zez-anomaly.com/media/zaven/cover-light.png');
    expect(lightCover?.alt).toBe('Portada Clara ZEZ');
    expect(lightCover?.hasAttribute('srcset')).toBe(false);
    expect(darkCover?.src).toBe('https://api.zez-anomaly.com/media/zaven/cover-dark.png');
    expect(darkCover?.alt).toBe('Portada Oscura ZEZ');
    expect(darkCover?.hasAttribute('srcset')).toBe(false);

    const bgLight = document.querySelector<HTMLElement>('.hero__bg-layer--light');
    const bgDark = document.querySelector<HTMLElement>('.hero__bg-layer--dark');
    expect(bgLight?.style.backgroundImage).toContain('https://api.zez-anomaly.com/media/zaven/hero-bg-light.webp');
    expect(bgLight?.style.backgroundImage).toContain('/images/hero/hero-bg-default-light.webp');
    expect(bgDark?.style.backgroundImage).toContain('https://api.zez-anomaly.com/media/zaven/hero-bg-dark.webp');
    expect(bgDark?.style.backgroundImage).toContain('/images/hero/hero-bg-default-dark.webp');
  });

  it('3. Hidrata Tagline preservando el atributo Astro data-astro-cid-* y sin inyección XSS', () => {
    applyStorefrontContent(LIVE_ZEZ_PAYLOAD, document);

    expect(document.querySelector('.tagline-label')?.textContent).toBe('THE ANOMALY PHILOSOPHY');
    expect(document.querySelector('#tagline-reveal .visually-hidden')?.textContent).toBe(
      'No nacimos para encajar. Creamos para expresar.'
    );
    const words = document.querySelectorAll('#tagline-reveal .reveal-word');
    expect(words).toHaveLength(7);
    expect(words[0].textContent?.trim()).toBe('No');
    expect(words[0].hasAttribute('data-astro-cid-tagline')).toBe(true);
    expect(document.querySelector<HTMLElement>('#tagline-reveal .theme-bg-layer--light')?.style.backgroundImage).toContain(
      'tagline-light.webp'
    );
    expect(document.querySelector<HTMLElement>('#tagline-reveal .theme-bg-layer--dark')?.style.backgroundImage).toContain(
      'tagline-dark.webp'
    );
  });

  it('4. Hidrata Benefits completo (badge, título, subtítulo, tarjetas, iconos SVG sanitizados, indicadores y fondos)', () => {
    applyStorefrontContent(LIVE_ZEZ_PAYLOAD, document);

    expect(document.querySelector('#beneficios-showcase .benefits-badge')?.textContent).toBe('MORE THAN A PIECE OF CLOTHING');
    expect(document.getElementById('benefits-heading')?.textContent).toBe('DISEÑADO CON INTENCIÓN. CREADO PARA EXPRESAR');
    expect(document.querySelector('#beneficios-showcase .benefits-subtitle')?.textContent).toBe(
      'Cada pieza representa una idea. Cada detalle forma parte de una identidad.'
    );

    const cards = document.querySelectorAll('#benefits-grid .benefit-card');
    expect(cards).toHaveLength(3);
    expect(cards[0].hasAttribute('data-astro-cid-benefits')).toBe(true);
    expect(cards[0].querySelector('.benefit-card-title')?.textContent).toBe('ARTE GRÁFICO ORIGINAL');
    expect(cards[0].querySelector('.benefit-icon-box svg')).not.toBeNull();
    expect(cards[1].querySelector('.benefit-card-title')?.textContent).toBe('CONSTRUCCIÓN OVERSIZE');
    expect(cards[1].querySelector('.benefit-icon-box svg')).not.toBeNull(); // fallback icon
    expect(cards[2].querySelector('.benefit-card-title')?.textContent).toBe('EDICIONES LIMITADAS');

    const dots = document.querySelectorAll('#beneficios-showcase .carousel-indicator-dot');
    expect(dots).toHaveLength(3);
    expect(dots[0].classList.contains('active')).toBe(true);
    expect(dots[0].hasAttribute('data-astro-cid-benefits')).toBe(true);
  });

  it('5. Hidrata How It Works completo preservando #line-container y pasos 01-03 in-place', () => {
    applyStorefrontContent(LIVE_ZEZ_PAYLOAD, document);

    expect(document.querySelector('#como-funciona-showcase .how-badge')?.textContent).toBe('YOUR PIECE. YOUR CHOICE.');
    expect(document.getElementById('how-heading')?.textContent).toBe('ENCUENTRA TU PIEZA. HAZLA PARTE DE TU IDENTIDAD.');
    expect(document.querySelector('#como-funciona-showcase .how-subtitle')?.textContent).toBe(
      'Comprar en ZEZ es un proceso directo y personalizado.'
    );
    expect(document.getElementById('line-container')).not.toBeNull();
    expect(document.querySelector('#step-1 .step-card-title')?.textContent).toBe('EXPLORA EL DROP');
    expect(document.querySelector('#step-2 .step-card-title')?.textContent).toBe('CONFIRMA TU PEDIDO');
    expect(document.querySelector('#step-3 .step-card-title')?.textContent).toBe('RECIBE TU PIEZA');
  });

  it('6. Hidrata Drop Gallery completo (eyebrow con pulse-dot, título, hints y tag_action_text con data-tag-action-text)', () => {
    applyStorefrontContent(LIVE_ZEZ_PAYLOAD, document);

    const eyebrow = document.querySelector('#drop-activo .aisle__titles .eyebrow');
    expect(eyebrow?.querySelector('.pulse-dot')).not.toBeNull();
    expect(eyebrow?.textContent?.trim()).toBe('THE ANOMALY COLLECTIONS');
    expect(document.getElementById('aisle-title')?.textContent).toBe('FOUR IDEAS. ONE DIFFERENT MINDSET.');
    expect(document.querySelector('#drop-activo #hint .mouse')?.textContent).toBe('Rueda para explorar');
    expect(document.querySelector('#drop-activo #hint .touch')?.textContent).toBe('Desliza el pasillo');
    expect(document.querySelector('#drop-activo #tag .tag__cta')?.textContent).toBe('VER DROP');
    expect(document.getElementById('tag')?.dataset.tagActionText).toBe('VER DROP');
  });

  it('7. Hidrata Social Proof completo (stats, testimonios ordenados por position, dots y evento zaven:storefront-hydrated)', () => {
    const onHydrated = vi.fn();
    document.addEventListener('zaven:storefront-hydrated', onHydrated);

    applyStorefrontContent(LIVE_ZEZ_PAYLOAD, document);

    expect(document.querySelector('#social-proof-showcase .proof-badge')?.textContent).toBe('MORE THAN A BRAND. A COMMUNITY.');
    expect(document.getElementById('proof-heading')?.textContent).toBe('DIFERENTES PERSPECTIVAS. UNA MISMA LIBERTAD.');
    expect(document.querySelector('#social-proof-showcase .proof-subtitle')?.textContent).toBe(
      LIVE_ZEZ_PAYLOAD.social_proof.subtitle
    );

    const stats = document.querySelectorAll('#social-proof-showcase .stat-item');
    expect(stats).toHaveLength(2);
    expect(stats[0].querySelector('.stat-value')?.textContent).toBe('150');
    expect(stats[1].querySelector('.stat-label')?.textContent).toBe('Algodón pesado');
    expect(stats[0].hasAttribute('data-astro-cid-social')).toBe(true);

    const slides = document.querySelectorAll('#testimonials-track .testimonial-card');
    expect(slides).toHaveLength(2);
    // Debe respetar position 1 antes que position 2
    expect(slides[0].querySelector('.author-name')?.textContent).toBe('Camilo Torres');
    expect(slides[0].querySelector('.author-details')?.textContent).toBe('Director de Arte · Medellín');
    expect(slides[1].querySelector('.author-name')?.textContent).toBe('Laura Ríos');
    expect(slides[1].querySelector('.author-details')?.textContent).toBe('Ilustradora'); // sin ' · ' huérfano
    expect(slides[0].hasAttribute('data-astro-cid-social')).toBe(true);

    const dots = document.querySelectorAll('#social-proof-showcase [data-carousel-dot]');
    expect(dots).toHaveLength(2);
    expect(onHydrated).toHaveBeenCalledTimes(1);

    document.removeEventListener('zaven:storefront-hydrated', onHydrated);
  });

  it('8. Hidrata FAQ completo (acordeones ordenados por position + JSON-LD Schema.org FAQPage actualizado)', () => {
    applyStorefrontContent(LIVE_ZEZ_PAYLOAD, document);

    expect(document.querySelector('#faq-showcase .faq-badge')?.textContent).toBe('NEED TO KNOW MORE?');
    expect(document.getElementById('faq-heading')?.textContent).toBe('ANTES DE ELEGIR TU PIEZA.');
    expect(document.querySelector('#faq-showcase .faq-subtitle')?.textContent).toBe(LIVE_ZEZ_PAYLOAD.faq.subtitle);

    const faqItems = document.querySelectorAll('#faq-showcase .faq-item');
    expect(faqItems).toHaveLength(2);
    expect(faqItems[0].id).toBe('faq-a');
    expect(faqItems[0].querySelector('.faq-question-text')?.textContent).toBe('¿Qué es ZEZ ANOMALY?');
    expect(faqItems[0].querySelector('.faq-answer-text')?.textContent).toContain('streetwear');
    expect(faqItems[0].hasAttribute('data-astro-cid-faq')).toBe(true);
    expect(faqItems[1].id).toBe('faq-b');

    // Schema.org JSON-LD actualizado
    const ldScript = document.querySelector('script[type="application/ld+json"]');
    const parsedSchema = JSON.parse(ldScript?.textContent || '{}');
    const faqGraph = parsedSchema['@graph'].find((n: any) => n['@type'] === 'FAQPage');
    expect(faqGraph.mainEntity).toHaveLength(2);
    expect(faqGraph.mainEntity[0].name).toBe('¿Qué es ZEZ ANOMALY?');
  });

  it('9. Hidrata Final CTA completo incluyendo botón, destino, divisor y textos de LeadCaptureForm', () => {
    applyStorefrontContent(LIVE_ZEZ_PAYLOAD, document);

    expect(document.querySelector('#final-cta-showcase .final-cta-badge')?.textContent).toBe(
      'YOUR NEXT EXPRESSION STARTS HERE'
    );
    expect(document.getElementById('final-cta-heading')?.textContent).toBe('NO SIGAS EL PATRÓN. CREA EL TUYO.');
    expect(document.querySelector('#final-cta-showcase .final-cta-desc')?.textContent).toBe(
      LIVE_ZEZ_PAYLOAD.final_cta.description
    );
    expect(document.querySelector('#final-primary-cta span')?.textContent).toBe('DESCUBRIR COLECCIONES →');
    expect(document.getElementById('final-primary-cta')?.getAttribute('href')).toBe('/colecciones');
    expect(document.querySelector('#final-cta-showcase .divider-text')?.textContent).toBe(
      'O ÚNETE AL ACCESO PRIORITARIO'
    );
    expect(document.querySelector('#final-cta-showcase .lead-title')?.textContent).toBe(
      'Únete al acceso prioritario'
    );
    expect(document.querySelector('#final-cta-showcase .lead-description')?.textContent).toBe(
      LIVE_ZEZ_PAYLOAD.final_cta.lead_form.description
    );
  });

  it('10. Neutraliza vectores XSS en SVG personalizado, tagline y URLs peligrosas', () => {
    const cleanSvg = sanitizeSvgIcon(
      '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(2)</script><path d="M0 0" onclick="evil()"/></svg>'
    );
    expect(cleanSvg).not.toBeNull();
    expect(cleanSvg?.querySelector('script')).toBeNull();
    expect(cleanSvg?.getAttribute('onload')).toBeNull();
    expect(cleanSvg?.querySelector('path')?.getAttribute('onclick')).toBeNull();

    const maliciousPayload = structuredClone(LIVE_ZEZ_PAYLOAD);
    maliciousPayload.tagline.quote = '<img src=x onerror=alert(1)> Arte puro';
    maliciousPayload.hero.cta_destination = 'javascript:alert(1)';
    applyStorefrontContent(maliciousPayload, document);

    expect(document.querySelector('#tagline-reveal img')).toBeNull();
    expect(document.getElementById('hero-cta-btn')?.getAttribute('href')).toBe('#drop-activo');
  });

  it('11. Resuelve la URL de la API dinámicamente para localhost y producción, y deduplica peticiones en curso', async () => {
    expect(resolveStorefrontApiUrl('localhost')).toBe('http://localhost:8000/v1/storefront');
    expect(resolveStorefrontApiUrl('127.0.0.1')).toBe('http://localhost:8000/v1/storefront');
    expect(resolveStorefrontApiUrl('zez-anomaly.com')).toBe('/v1/storefront');

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => LIVE_ZEZ_PAYLOAD,
    });
    vi.stubGlobal('fetch', fetchMock);

    await Promise.all([
      hydrateStorefront({ scope: 'branding' }),
      hydrateStorefront({ scope: 'full' }),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0];
    expect(String(calledUrl)).toMatch(/\/v1\/storefront\?t=\d+/);
    expect(calledInit?.cache).toBe('no-store');
    expect(document.getElementById('benefits-heading')?.textContent).toBe(
      'DISEÑADO CON INTENCIÓN. CREADO PARA EXPRESAR'
    );
  });

  it('12. Verifica el cableado en PublicLayout.astro, index.astro y DropGalleryEngine para tag_action_text', () => {
    const publicLayout = fs.readFileSync(path.resolve(__dirname, '../layouts/PublicLayout.astro'), 'utf-8');
    const indexAstro = fs.readFileSync(path.resolve(__dirname, '../pages/index.astro'), 'utf-8');
    const engineTs = fs.readFileSync(path.resolve(__dirname, '../scripts/drop-gallery/engine.ts'), 'utf-8');

    expect(publicLayout).toContain('storefront-hydrator');
    expect(indexAstro).toContain('storefront-hydrator');
    expect(engineTs).toContain('tagActionText');
    expect(STOREFRONT_PUBLISHED_SIGNAL_KEY).toBe('zaven:storefront:published_at');
  });

  it('13. Hidrata los Metadatos SEO (title, meta description, OpenGraph, Twitter y JSON-LD WebSite) solo en scope full y no en scope branding', async () => {
    applyStorefrontContent(LIVE_ZEZ_PAYLOAD, document);

    expect(document.title).toBe('ZEZ ANOMALY · Streetwear Gráfico de Autor en Colombia · ZAVEN');
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
      LIVE_ZEZ_PAYLOAD.seo.description
    );
    expect(document.querySelector('meta[property="og:title"]')?.getAttribute('content')).toBe(
      LIVE_ZEZ_PAYLOAD.seo.title
    );
    expect(document.querySelector('meta[property="og:description"]')?.getAttribute('content')).toBe(
      LIVE_ZEZ_PAYLOAD.seo.description
    );
    expect(document.querySelector('meta[name="twitter:title"]')?.getAttribute('content')).toBe(
      LIVE_ZEZ_PAYLOAD.seo.title
    );
    expect(document.querySelector('meta[name="twitter:description"]')?.getAttribute('content')).toBe(
      LIVE_ZEZ_PAYLOAD.seo.description
    );

    const ldScript = document.querySelector('script[type="application/ld+json"]');
    const parsed = JSON.parse(ldScript?.textContent || '{}');
    const websiteNode = parsed['@graph'].find((n: any) => n['@type'] === 'WebSite');
    expect(websiteNode.description).toBe(LIVE_ZEZ_PAYLOAD.seo.description);

    // En scope: 'branding' (páginas secundarias), NO debe sobrescribir document.title ni meta description
    resetHydrationCache();
    document.title = 'Nosotros · ZAVEN';
    document.querySelector('meta[name="description"]')?.setAttribute('content', 'SEO propio de Nosotros');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => LIVE_ZEZ_PAYLOAD,
    }));

    await hydrateStorefront({ scope: 'branding', force: true });
    expect(document.title).toBe('Nosotros · ZAVEN');
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toBe('SEO propio de Nosotros');
  });
});
