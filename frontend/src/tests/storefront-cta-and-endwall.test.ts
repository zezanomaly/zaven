// @vitest-environment jsdom
/**
 * Suite TDD para:
 * 1. Garantizar que el botón CTA del Hero y el botón CTA Final muestren únicamente
 *    el texto administrado (sin textos hardcodeados duplicados ni flechas redundantes).
 * 2. Garantizar que el botón del formulario de leads en CTA Final sea editable desde Admin.
 * 3. Garantizar que la utilidad global .visually-hidden esté definida en a11y.css.
 * 4. Garantizar que el mural al final del pasillo 3D (Drop Gallery) soporte modo Texto e Imagen
 *    editable desde /admin/storefront y sincronizado en vivo con Three.js.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { Mesh, MeshBasicMaterial, PlaneGeometry, CanvasTexture } from 'three';
import { applyStorefrontContent } from '../lib/storefront-hydrator';
import { buildSignTexture } from '../scripts/drop-gallery/textures';
import { DropGalleryEngine } from '../scripts/drop-gallery/engine';
import { setStorefrontSettings, setActiveSection, getWorkingDraft } from '../scripts/storefront/state';
import { renderDropGalleryEditor, renderFinalCtaEditor } from '../scripts/storefront/render';
import { attachDropGalleryListeners, attachFinalCtaListeners } from '../scripts/storefront/init';
import { buildInitialStorefrontSettings } from '../lib/demo-seeds';
import type { DropGallerySectionPayload, FinalCtaSectionPayload } from '../types/storefront';

describe('1. Botones CTA (Hero y CTA Final) + .visually-hidden', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <section id="hero-cinematic">
        <a href="#drop-activo" class="btn-hero-primary" id="hero-cta-btn" aria-label="Viejo">
          <span>VIEJO HERO</span>
          <span class="visually-hidden">Explorar colección</span>
          <svg class="hero-icon" aria-hidden="true"><path d="M0 0"/></svg>
        </a>
      </section>
      <section id="final-cta-showcase">
        <div class="final-cta-content">
          <a href="#drop-activo" class="btn-final-primary" id="final-primary-cta" aria-label="Viejo Final">
            <span>VIEJO FINAL</span>
            <svg class="final-icon cta-arrow-icon" aria-hidden="true"><path d="M0 0"/></svg>
          </a>
          <div class="lead-form-wrapper">
            <h3 class="lead-title">Viejo Título</h3>
            <p class="lead-description">Vieja Desc</p>
            <button type="submit" class="lead-submit-btn">
              <span class="btn-text">Unirme al Drop</span>
              <span class="btn-spinner" style="display: none;">Enviando...</span>
            </button>
          </div>
        </div>
      </section>
    `;
  });

  it('Hero.astro NO incluye texto hardcodeado duplicado "Explorar colección" ni aria-label fijo en #hero-cta-btn', () => {
    const heroSource = fs.readFileSync(
      path.resolve(__dirname, '../components/public/Hero.astro'),
      'utf-8'
    );
    expect(heroSource).not.toContain('<span class="visually-hidden">Explorar colección</span>');
    expect(heroSource).not.toContain('aria-label="Explorar colección - Explorar piezas del drop activo"');
    expect(heroSource).toContain('aria-label={ctaText}');
  });

  it('a11y.css define la utilidad canónica .visually-hidden para que TaglineReveal y elementos SR-only no se filtren visualmente', () => {
    const a11yCss = fs.readFileSync(
      path.resolve(__dirname, '../styles/base/a11y.css'),
      'utf-8'
    );
    expect(a11yCss).toContain('.visually-hidden');
    expect(a11yCss).toContain('clip-path: inset(50%)');
    expect(a11yCss).toContain('[hidden]');
    expect(a11yCss).toContain('display: none !important');
  });

  it('applyStorefrontContent deja únicamente el texto administrado en #hero-cta-btn y #final-primary-cta, oculta el SVG si ya trae flecha y actualiza el botón del formulario de leads', () => {
    applyStorefrontContent(
      {
        hero: {
          badge: 'B',
          title: 'T',
          lead: 'L',
          cta_text: 'EXPLORAR LOS DROPS →',
          cta_destination: '#drop-activo',
          proof_strip_text: 'P',
          cover_image: { url: '/a.png', public_url: '/a.png', alt_text: 'a' },
        },
        final_cta: {
          title: 'CTA',
          description: 'Desc',
          cta_text: 'DESCUBRIR COLECCIONES →',
          cta_destination: '#drop-activo',
          lead_form: {
            title: 'Acceso VIP',
            description: 'Entérate primero',
            button_text: 'QUIERO ACCESO',
          },
        },
      },
      document
    );

    const heroBtn = document.getElementById('hero-cta-btn')!;
    expect(heroBtn.querySelector('.visually-hidden')).toBeNull();
    expect(heroBtn.textContent?.trim()).toBe('EXPLORAR LOS DROPS →');
    expect(heroBtn.getAttribute('aria-label')).toBe('EXPLORAR LOS DROPS →');
    expect(heroBtn.querySelector<SVGElement>('.hero-icon')?.hasAttribute('hidden')).toBe(true);

    const finalBtn = document.getElementById('final-primary-cta')!;
    expect(finalBtn.textContent?.trim()).toBe('DESCUBRIR COLECCIONES →');
    expect(finalBtn.getAttribute('aria-label')).toBe('DESCUBRIR COLECCIONES →');
    expect(finalBtn.querySelector<SVGElement>('.cta-arrow-icon')?.hasAttribute('hidden')).toBe(true);

    const leadBtnText = document.querySelector('#final-cta-showcase .lead-submit-btn .btn-text');
    expect(leadBtnText?.textContent).toBe('QUIERO ACCESO');

    // Al cambiar a texto sin flecha, la flecha decorativa SVG vuelve a mostrarse
    applyStorefrontContent(
      {
        hero: {
          badge: 'B',
          title: 'T',
          lead: 'L',
          cta_text: 'VER COLECCIÓN',
          cta_destination: '#drop-activo',
          proof_strip_text: 'P',
          cover_image: { url: '/a.png', public_url: '/a.png', alt_text: 'a' },
        },
        final_cta: {
          title: 'CTA',
          description: 'Desc',
          cta_text: 'IR AL DROP',
          cta_destination: '#drop-activo',
          lead_form: {
            title: 'Acceso VIP',
            description: 'Entérate primero',
            button_text: 'SUSCRIBIRME',
          },
        },
      },
      document
    );

    expect(heroBtn.querySelector<SVGElement>('.hero-icon')?.hasAttribute('hidden')).toBe(false);
    expect(finalBtn.querySelector<SVGElement>('.cta-arrow-icon')?.hasAttribute('hidden')).toBe(false);
    expect(leadBtnText?.textContent).toBe('SUSCRIBIRME');
  });

  it('Admin CTA Final expone el input #lead-btn-text y sincroniza lead_form.button_text en el borrador', () => {
    document.body.innerHTML = `<div id="final_cta-editor-container"></div>`;
    setStorefrontSettings(buildInitialStorefrontSettings());
    setActiveSection('final_cta');

    renderFinalCtaEditor();
    attachFinalCtaListeners();

    const btnInput = document.getElementById('lead-btn-text') as HTMLInputElement | null;
    expect(btnInput).not.toBeNull();
    btnInput!.value = 'ENTRAR AL DROP';
    btnInput!.dispatchEvent(new Event('input'));

    const draft = getWorkingDraft<FinalCtaSectionPayload>('final_cta');
    expect(draft?.lead_form.button_text).toBe('ENTRAR AL DROP');
  });
});

describe('2. Mural al final del pasillo 3D en Drop Gallery (Modo Texto e Imagen)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('DropGallery.astro expone atributos data-end-wall-* y storefront-hydrator los actualiza en vivo', () => {
    const dropGallerySource = fs.readFileSync(
      path.resolve(__dirname, '../components/public/DropGallery.astro'),
      'utf-8'
    );
    expect(dropGallerySource).toContain('data-end-wall-mode=');
    expect(dropGallerySource).toContain('data-end-wall-title=');
    expect(dropGallerySource).toContain('data-end-wall-subtitle=');
    expect(dropGallerySource).toContain('data-end-wall-image-url=');

    document.body.innerHTML = `
      <section
        id="drop-activo"
        data-end-wall-mode="text"
        data-end-wall-title="ZAVEN"
        data-end-wall-subtitle="FIN DEL PASILLO · EXPLORA LAS COLECCIONES"
        data-end-wall-image-url=""
      >
        <div class="aisle__titles"><h2 id="aisle-title">Pasillo</h2></div>
        <div id="tag" data-tag-action-text="Ver"><span class="tag__cta">Ver</span></div>
      </section>
    `;

    applyStorefrontContent(
      {
        drop_gallery: {
          eyebrow: 'DROP 02',
          title: 'ANOMALY GALLERY',
          mouse_hint: 'Rueda',
          touch_hint: 'Desliza',
          tag_action_text: 'VER DROP',
          end_wall_mode: 'image',
          end_wall_title: 'ZEZ ANOMALY',
          end_wall_subtitle: 'MORE THAN STREETWEAR',
          end_wall_image: {
            url: 'https://api.zez-anomaly.com/media/zaven/end-wall-logo.png',
            public_url: 'https://api.zez-anomaly.com/media/zaven/end-wall-logo.png',
            alt_text: 'Logo ZEZ fondo pasillo',
          },
        },
      },
      document
    );

    const root = document.getElementById('drop-activo')!;
    expect(root.dataset.endWallMode).toBe('image');
    expect(root.dataset.endWallTitle).toBe('ZEZ ANOMALY');
    expect(root.dataset.endWallSubtitle).toBe('MORE THAN STREETWEAR');
    expect(root.dataset.endWallImageUrl).toBe('https://api.zez-anomaly.com/media/zaven/end-wall-logo.png');
  });

  it('buildSignTexture dibuja título y subtítulo personalizados en modo texto en lugar de hardcodear ZAVEN', async () => {
    const fillTextCalls: string[] = [];
    const mockCtx = {
      textAlign: '',
      fillStyle: '',
      font: '',
      fillText: vi.fn((text: string) => {
        fillTextCalls.push(text);
      }),
      fillRect: vi.fn(),
      measureText: vi.fn((t: string) => ({ width: t.length * 20 })),
      drawImage: vi.fn(),
      clearRect: vi.fn(),
    };
    const origCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tagName: any) => {
      const el = origCreate(tagName);
      if (String(tagName).toLowerCase() === 'canvas') {
        (el as any).getContext = vi.fn(() => mockCtx);
      }
      return el;
    });

    const tex = await buildSignTexture(undefined, {
      mode: 'text',
      title: 'ZEZ ANOMALY',
      subtitle: 'EXPLORA CADA ANOMALÍA',
    });

    expect(tex).toBeInstanceOf(CanvasTexture);
    expect(fillTextCalls).toContain('ZEZ ANOMALY');
    expect(fillTextCalls).toContain('EXPLORA CADA ANOMALÍA');
    expect(fillTextCalls).not.toContain('ZAVEN');
    expect(fillTextCalls).not.toContain('FIN DEL PASILLO · EXPLORA LAS COLECCIONES');
  });

  it('DropGalleryEngine.updateEndWallSign reemplaza la textura de roomStructure.sign y libera la anterior', async () => {
    const mockCtx = {
      textAlign: '',
      fillStyle: '',
      font: '',
      fillText: vi.fn(),
      fillRect: vi.fn(),
      measureText: vi.fn(() => ({ width: 200 })),
      drawImage: vi.fn(),
      clearRect: vi.fn(),
    };
    const origCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tagName: any) => {
      const el = origCreate(tagName);
      if (String(tagName).toLowerCase() === 'canvas') {
        (el as any).getContext = vi.fn(() => mockCtx);
      }
      return el;
    });

    const oldTex = new CanvasTexture(origCreate('canvas'));
    const disposeSpy = vi.spyOn(oldTex, 'dispose');
    const signMat = new MeshBasicMaterial({ map: oldTex, transparent: true });
    const signMesh = new Mesh(new PlaneGeometry(3.2, 1.6), signMat);

    // Instancia mínima sobre el prototipo sin inicializar WebGL real en JSDOM
    const fakeEngine = Object.create(DropGalleryEngine.prototype) as DropGalleryEngine;
    (fakeEngine as any).roomStructure = { sign: signMesh };
    (fakeEngine as any).renderer = undefined;
    (fakeEngine as any).scene = null;
    (fakeEngine as any).camera = null;

    await fakeEngine.updateEndWallSign({
      mode: 'text',
      title: 'ZEZ',
      subtitle: 'DROP 02',
    });

    expect(signMat.map).not.toBe(oldTex);
    expect(signMat.map).toBeInstanceOf(CanvasTexture);
    expect(disposeSpy).toHaveBeenCalledTimes(1);
  });

  it('Admin Drop Gallery renderiza radios accesibles (Texto / Imagen), inputs de mural y actualiza workingDraft sin onclick inline', () => {
    document.body.innerHTML = `<div id="drop_gallery-editor-container"></div>`;
    setStorefrontSettings(buildInitialStorefrontSettings());
    setActiveSection('drop_gallery');

    renderDropGalleryEditor();
    attachDropGalleryListeners();

    const container = document.getElementById('drop_gallery-editor-container')!;
    expect(container.innerHTML).not.toContain('onclick=');

    const radioImage = document.getElementById('gallery-end-wall-mode-image') as HTMLInputElement | null;
    const titleInput = document.getElementById('gallery-end-wall-title') as HTMLInputElement | null;
    const subInput = document.getElementById('gallery-end-wall-subtitle') as HTMLInputElement | null;
    const urlInput = document.getElementById('gallery-end-wall-image-url') as HTMLInputElement | null;

    expect(radioImage).not.toBeNull();
    expect(titleInput).not.toBeNull();
    expect(subInput).not.toBeNull();
    expect(urlInput).not.toBeNull();

    radioImage!.checked = true;
    radioImage!.dispatchEvent(new Event('change'));
    titleInput!.value = 'ZEZ ANOMALY';
    titleInput!.dispatchEvent(new Event('input'));
    subInput!.value = 'CULTURA DE ANOMALÍA';
    subInput!.dispatchEvent(new Event('input'));
    urlInput!.value = 'https://api.zez-anomaly.com/media/zaven/mural.png';
    urlInput!.dispatchEvent(new Event('input'));

    const draft = getWorkingDraft<DropGallerySectionPayload>('drop_gallery');
    expect(draft?.end_wall_mode).toBe('image');
    expect(draft?.end_wall_title).toBe('ZEZ ANOMALY');
    expect(draft?.end_wall_subtitle).toBe('CULTURA DE ANOMALÍA');
    expect(draft?.end_wall_image && typeof draft.end_wall_image === 'object' ? draft.end_wall_image.public_url : '').toBe(
      'https://api.zez-anomaly.com/media/zaven/mural.png'
    );
  });
});
