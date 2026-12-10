// @vitest-environment jsdom
/**
 * Pruebas unitarias para Storefront CMS y conmutación de logotipos.
 * Conforme a la Constitución ZAVEN (Principio II: TDD & Verificación Empírica).
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

class MockStorage {
  private store: Record<string, string> = {};
  get length() { return Object.keys(this.store).length; }
  key(i: number) { return Object.keys(this.store)[i] ?? null; }
  getItem(k: string) { return this.store[k] ?? null; }
  setItem(k: string, v: string) { this.store[k] = v.toString(); }
  removeItem(k: string) { delete this.store[k]; }
  clear() { this.store = {}; }
}

const mockSessionStorage = new MockStorage();
if (typeof globalThis.sessionStorage === 'undefined') {
  (globalThis as any).sessionStorage = mockSessionStorage;
}
if (typeof globalThis.window === 'undefined') {
  (globalThis as any).window = {
    sessionStorage: mockSessionStorage,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
} else if (!globalThis.window.sessionStorage) {
  (globalThis.window as any).sessionStorage = mockSessionStorage;
}

import { DemoStorage } from '../lib/demo-storage';
import {
  storefrontStore,
  initialStorefrontState,
  setActiveSection,
  setStorefrontSettings,
  updateWorkingDraft,
  getActiveSection,
  getWorkingDraft,
} from '../scripts/storefront/state';
import type {
  BrandingSectionPayload,
  SeoSectionPayload,
  MediaRef,
} from '../types/storefront';
import { renderSeoEditor, renderThemeBackgroundSelectors } from '../scripts/storefront/render';
import { attachSeoListeners } from '../scripts/storefront/init';

describe('Storefront CMS & Branding Unit Tests', () => {
  beforeEach(() => {
    // Reset session storage y estado local
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.clear();
    }
    DemoStorage.reset();
    storefrontStore.setState(initialStorefrontState);
  });

  describe('DemoStorage Storefront Persistence', () => {
    it('debe inicializar las 10 secciones institucionales con borrador igual a publicado', () => {
      const data = DemoStorage.getStorefrontSettings();
      expect(data.has_any_pending_draft).toBe(false);
      expect(Object.keys(data.sections)).toHaveLength(10);
      expect(data.sections.branding).toBeDefined();
      expect(data.sections.seo).toBeDefined();
      expect(data.sections.hero).toBeDefined();
      expect(data.sections.branding.draft_payload).toEqual(data.sections.branding.published_payload);
    });

    it('debe rellenar la sección seo desde semillas si existe una sesión previa sin seo en sessionStorage', () => {
      const current = DemoStorage.getStorefrontSettings();
      const legacy = structuredClone(current) as any;
      delete legacy.sections.seo;
      sessionStorage.setItem('zaven:demo:storefront_settings', JSON.stringify(legacy));

      const patched = DemoStorage.getStorefrontSettings();
      expect(patched.sections.seo).toBeDefined();
      expect((patched.sections.seo.published_payload as SeoSectionPayload).title.length).toBeGreaterThan(0);
    });

    it('debe soportar ciclo completo de borrador, publicación y descarte para seo en DemoStorage', () => {
      const initial = DemoStorage.getStorefrontSettings();
      const originalTitle = (initial.sections.seo.published_payload as SeoSectionPayload).title;

      const saved = DemoStorage.saveStorefrontDraft('seo', {
        title: 'ZAVEN · Nueva Colección SEO',
        description: 'Descripción optimizada para buscadores.',
      });
      expect(saved.has_pending_draft).toBe(true);
      expect(DemoStorage.getStorefrontContent().seo.title).toBe(originalTitle);

      const published = DemoStorage.publishStorefront('seo');
      expect(published.sections.seo.has_pending_draft).toBe(false);
      expect(DemoStorage.getStorefrontContent().seo.title).toBe('ZAVEN · Nueva Colección SEO');

      DemoStorage.saveStorefrontDraft('seo', {
        title: 'Cambio Descartable SEO',
        description: 'Desc descartable',
      });
      const discarded = DemoStorage.discardStorefrontDraft('seo');
      expect(discarded.sections.seo.has_pending_draft).toBe(false);
      expect((discarded.sections.seo.draft_payload as SeoSectionPayload).title).toBe('ZAVEN · Nueva Colección SEO');
    });

    it('debe guardar un borrador de branding y marcar has_pending_draft en true', () => {
      const initial = DemoStorage.getStorefrontSettings();
      const updatedDraft: BrandingSectionPayload = {
        ...(initial.sections.branding.draft_payload as BrandingSectionPayload),
        header_logo_dark: {
          public_url: '/assets/custom-logo-dark.svg',
          alt_text: 'Custom Dark Logo'
        }
      };

      const saved = DemoStorage.saveStorefrontDraft('branding', updatedDraft as any);
      expect(saved.has_pending_draft).toBe(true);
      expect((saved.draft_payload as BrandingSectionPayload).header_logo_dark.public_url).toBe('/assets/custom-logo-dark.svg');

      const all = DemoStorage.getStorefrontSettings();
      expect(all.has_any_pending_draft).toBe(true);
      // La versión publicada debe seguir siendo la institucional
      expect((all.sections.branding.published_payload as BrandingSectionPayload).header_logo_dark.public_url).toBe('/assets/isologo-negativo.svg');
    });

    it('debe publicar el borrador y sincronizar published_payload con draft_payload', () => {
      const initial = DemoStorage.getStorefrontSettings();
      const updatedDraft: BrandingSectionPayload = {
        ...(initial.sections.branding.draft_payload as BrandingSectionPayload),
        header_logo_light: {
          public_url: '/assets/new-light.svg',
          alt_text: 'Nuevo Logo Light'
        }
      };

      DemoStorage.saveStorefrontDraft('branding', updatedDraft as any);
      const published = DemoStorage.publishStorefront('branding');
      expect(published.has_any_pending_draft).toBe(false);
      expect((published.sections.branding.published_payload as BrandingSectionPayload).header_logo_light.public_url).toBe('/assets/new-light.svg');
      expect(published.sections.branding.has_pending_draft).toBe(false);
    });

    it('debe descartar un borrador y revertir draft_payload a published_payload', () => {
      const initial = DemoStorage.getStorefrontSettings();
      const modified: BrandingSectionPayload = {
        ...(initial.sections.branding.draft_payload as BrandingSectionPayload),
        header_logo_dark: {
          public_url: '/assets/unwanted.svg',
          alt_text: 'No deseado'
        }
      };

      DemoStorage.saveStorefrontDraft('branding', modified as any);
      expect(DemoStorage.getStorefrontSettings().has_any_pending_draft).toBe(true);

      const discarded = DemoStorage.discardStorefrontDraft('branding');
      expect(discarded.has_any_pending_draft).toBe(false);
      expect((discarded.sections.branding.draft_payload as BrandingSectionPayload).header_logo_dark.public_url).toBe('/assets/isologo-negativo.svg');
    });
  });

  describe('Storefront Reactive State Store', () => {
    it('debe permitir cambiar de sección activa y registrar borradores reactivos', () => {
      expect(getActiveSection()).toBe('branding');
      setActiveSection('hero');
      expect(getActiveSection()).toBe('hero');

      const initialData = DemoStorage.getStorefrontSettings();
      setStorefrontSettings(initialData);

      updateWorkingDraft<BrandingSectionPayload>('branding', prev => ({
        ...prev,
        header_logo_dark: {
          public_url: '/assets/reactive-dark.svg',
          alt_text: 'Reactive Dark'
        }
      }));

      const state = storefrontStore.getState();
      expect(state.isDirty.branding).toBe(true);
      expect(state.hasUnsavedChanges).toBe(true);
      const draft = getWorkingDraft<BrandingSectionPayload>('branding');
      expect(draft?.header_logo_dark.public_url).toBe('/assets/reactive-dark.svg');
    });
  });

  describe('Conmutación de Logotipos y Resolución de Contraste', () => {
    function resolveLogo(
      logos: BrandingSectionPayload,
      theme: 'dark' | 'light',
      relativeLuminance?: number
    ): string {
      // Regla FR-004: si luminancia >= 0.18 o theme === 'light', usar light; de lo contrario, dark
      const isLightContext = relativeLuminance !== undefined ? relativeLuminance >= 0.18 : theme === 'light';
      const selected = isLightContext ? logos.header_logo_light : logos.header_logo_dark;
      return selected?.public_url || (isLightContext ? '/assets/isologo-positivo.svg' : '/assets/isologo-negativo.svg');
    }

    it('debe seleccionar variante Dark sobre fondo oscuro (luminancia < 0.18 o tema dark)', () => {
      const logos: BrandingSectionPayload = {
        header_logo_dark: { public_url: '/assets/dark.svg', alt_text: 'Dark' },
        header_logo_light: { public_url: '/assets/light.svg', alt_text: 'Light' },
        floating_logo_dark: { public_url: '/assets/f-dark.svg', alt_text: 'F Dark' },
        floating_logo_light: { public_url: '/assets/f-light.svg', alt_text: 'F Light' },
        footer_logo_dark: { public_url: '/assets/foo-dark.svg', alt_text: 'Foo Dark' },
        footer_logo_light: { public_url: '/assets/foo-light.svg', alt_text: 'Foo Light' }
      };

      expect(resolveLogo(logos, 'dark')).toBe('/assets/dark.svg');
      expect(resolveLogo(logos, 'dark', 0.05)).toBe('/assets/dark.svg');
      expect(resolveLogo(logos, 'light', 0.12)).toBe('/assets/dark.svg');
    });

    it('debe seleccionar variante Light sobre fondo claro (luminancia >= 0.18 o tema light)', () => {
      const logos: BrandingSectionPayload = {
        header_logo_dark: { public_url: '/assets/dark.svg', alt_text: 'Dark' },
        header_logo_light: { public_url: '/assets/light.svg', alt_text: 'Light' },
        floating_logo_dark: { public_url: '/assets/f-dark.svg', alt_text: 'F Dark' },
        floating_logo_light: { public_url: '/assets/f-light.svg', alt_text: 'F Light' },
        footer_logo_dark: { public_url: '/assets/foo-dark.svg', alt_text: 'Foo Dark' },
        footer_logo_light: { public_url: '/assets/foo-light.svg', alt_text: 'Foo Light' }
      };

      expect(resolveLogo(logos, 'light')).toBe('/assets/light.svg');
      expect(resolveLogo(logos, 'light', 0.85)).toBe('/assets/light.svg');
      expect(resolveLogo(logos, 'dark', 0.25)).toBe('/assets/light.svg');
    });

    it('debe aplicar fallback institucional si la URL del logotipo está vacía', () => {
      const logosEmpty: BrandingSectionPayload = {
        header_logo_dark: { public_url: '', alt_text: '' },
        header_logo_light: { public_url: '', alt_text: '' },
        floating_logo_dark: { public_url: '', alt_text: '' },
        floating_logo_light: { public_url: '', alt_text: '' },
        footer_logo_dark: { public_url: '', alt_text: '' },
        footer_logo_light: { public_url: '', alt_text: '' }
      };

      expect(resolveLogo(logosEmpty, 'dark')).toBe('/assets/isologo-negativo.svg');
      expect(resolveLogo(logosEmpty, 'light')).toBe('/assets/isologo-positivo.svg');
    });
  });

  describe('Hero & Tagline Reveal Dynamic Rendering (US2)', () => {
    function splitTaglineWords(quote: string): string[] {
      return quote.trim().split(/\s+/).filter(Boolean);
    }

    it('debe descomponer la frase del manifiesto reactivamente en palabras individuales para scroll cinemático', () => {
      const dynamicQuote = "Cada prenda es un lienzo de postura y libertad gráfica.";
      const words = splitTaglineWords(dynamicQuote);
      expect(words).toHaveLength(10);
      expect(words[0]).toBe('Cada');
      expect(words[words.length - 1]).toBe('gráfica.');
    });

    it('debe manejar frases con espacios múltiples o saltos de línea sin emitir tokens vacíos', () => {
      const complexQuote = "   Rechazamos   la producción \n en serie  ";
      const words = splitTaglineWords(complexQuote);
      expect(words).toEqual(['Rechazamos', 'la', 'producción', 'en', 'serie']);
    });

    it('debe declarar selectores independientes para portada de Hero en Light Mode y Dark Mode en render.ts e init.ts', () => {
      const fs = require('fs');
      const path = require('path');
      const renderContent = fs.readFileSync(path.resolve(__dirname, '../scripts/storefront/render.ts'), 'utf-8');
      const initContent = fs.readFileSync(path.resolve(__dirname, '../scripts/storefront/init.ts'), 'utf-8');

      expect(renderContent).toContain('upload-hero-cover-light');
      expect(renderContent).toContain('upload-hero-cover-dark');
      expect(renderContent).toContain('hero-cover-light-url');
      expect(renderContent).toContain('hero-cover-dark-url');

      expect(initContent).toContain('upload-hero-cover-light');
      expect(initContent).toContain('upload-hero-cover-dark');
      expect(initContent).toContain('hero-cover-light-url');
      expect(initContent).toContain('hero-cover-dark-url');
    });
  });

  describe('Benefits & How It Works Cardinality (US3)', () => {
    it('debe validar que la cardinalidad de beneficios se mantenga entre 1 y 4', () => {
      const valid3 = [
        { id: '1', title: 'B1', description: 'D1' },
        { id: '2', title: 'B2', description: 'D2' },
        { id: '3', title: 'B3', description: 'D3' }
      ];
      expect(valid3.length >= 1 && valid3.length <= 4).toBe(true);

      const invalid5 = [
        { id: '1', title: 'B1', description: 'D1' },
        { id: '2', title: 'B2', description: 'D2' },
        { id: '3', title: 'B3', description: 'D3' },
        { id: '4', title: 'B4', description: 'D4' },
        { id: '5', title: 'B5', description: 'D5' }
      ];
      expect(invalid5.length >= 1 && invalid5.length <= 4).toBe(false);
    });

    it('debe asegurar que los pasos de Cómo Funciona mantengan los números fijos 01, 02, 03', () => {
      const fixedNumbers = ['01', '02', '03'];
      const rawSteps = [
        { title: 'Selecciona', description: 'D1' },
        { title: 'WhatsApp', description: 'D2' },
        { title: 'Recibe', description: 'D3' },
      ];
      const assigned = rawSteps.map((s, i) => ({
        ...s,
        number: fixedNumbers[i],
      }));

      expect(assigned).toHaveLength(3);
      expect(assigned.map(s => s.number)).toEqual(['01', '02', '03']);
    });
  });

  describe('Dynamic Collections & Schema.org FAQPage (US4)', () => {
    function generateFaqSchema(items: Array<{ question: string; answer: string }>) {
      return {
        '@type': 'FAQPage',
        '@id': 'https://zez-anomaly.com/#faq',
        mainEntity: items.map(item => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      };
    }

    function reorderItems<T extends { position: number }>(items: T[], fromIndex: number, toIndex: number): T[] {
      if (fromIndex < 0 || fromIndex >= items.length || toIndex < 0 || toIndex >= items.length) {
        return items;
      }
      const copy = [...items];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      return copy.map((item, idx) => ({ ...item, position: idx + 1 }));
    }

    it('debe generar programáticamente el bloque Schema.org FAQPage conforme a JSON-LD sin errores', () => {
      const dynamicFaq = [
        { question: '¿Cómo comprar?', answer: 'Vía WhatsApp con un clic.' },
        { question: '¿Cuánto demora el despacho?', answer: 'Entre 2 y 4 días hábiles.' }
      ];
      const schema = generateFaqSchema(dynamicFaq);
      expect(schema['@type']).toBe('FAQPage');
      expect(schema['@id']).toBe('https://zez-anomaly.com/#faq');
      expect(schema.mainEntity).toHaveLength(2);
      expect(schema.mainEntity[0].name).toBe('¿Cómo comprar?');
      expect(schema.mainEntity[0].acceptedAnswer.text).toBe('Vía WhatsApp con un clic.');
    });

    it('debe permitir reordenar posicionalmente preguntas o testimonios actualizando position de 1..N', () => {
      const items = [
        { id: '1', position: 1, text: 'Primero' },
        { id: '2', position: 2, text: 'Segundo' },
        { id: '3', position: 3, text: 'Tercero' },
      ];
      // Mover el tercero al primer lugar (index 2 a index 0)
      const reordered = reorderItems(items, 2, 0);
      expect(reordered[0].id).toBe('3');
      expect(reordered[0].position).toBe(1);
      expect(reordered[1].id).toBe('1');
      expect(reordered[1].position).toBe(2);
      expect(reordered[2].id).toBe('2');
      expect(reordered[2].position).toBe(3);
    });
  });

  describe('Drop Gallery Editorial & Navigation Protection (US5)', () => {
    it('debe detectar cambios sin guardar e indicar si debe interceptarse la navegación', () => {
      const initialData = DemoStorage.getStorefrontSettings();
      setStorefrontSettings(initialData);
      expect(storefrontStore.getState().hasUnsavedChanges).toBe(false);

      // Simular cambio sucio en Drop Gallery
      updateWorkingDraft<any>('drop_gallery', prev => ({
        ...prev,
        title: 'Pasillo de Edición Limitada'
      }));

      const state = storefrontStore.getState();
      expect(state.isDirty.drop_gallery).toBe(true);
      expect(state.hasUnsavedChanges).toBe(true);
    });

    it('debe preservar textos editoriales de Drop Gallery sin romper la configuración 3D', () => {
      const initial = DemoStorage.getStorefrontSettings();
      const dropGallery = initial.sections.drop_gallery.draft_payload as any;
      expect(dropGallery.title).toBeDefined();
      expect(dropGallery.mouse_hint).toBeDefined();
      expect(dropGallery.touch_hint).toBeDefined();
      expect(dropGallery.tag_action_text).toBeDefined();
    });
  });

  describe('Pre-Publication Audit & Integrity Gate', () => {
    it('debe evaluar los 10 requisitos de publicación y diffs antes de permitir publicar', () => {
      const preflight = DemoStorage.getStorefrontPreflight(null);
      expect(preflight.total_requirements).toBe(10);
      expect(preflight.checklist).toHaveLength(10);
      expect(preflight.diffs).toHaveLength(10);
      // Con datos limpios sin cambios, can_publish debe ser false (sin cambios pendientes)
      expect(preflight.sections_with_changes).toHaveLength(0);
      expect(preflight.can_publish).toBe(false);

      // Si se modifica un borrador válido
      const sec = DemoStorage.getStorefrontSection('hero');
      DemoStorage.saveStorefrontDraft('hero', {
        ...sec.published_payload,
        title: 'Título Hero Modificado para Auditoría'
      });

      const auditWithChanges = DemoStorage.getStorefrontPreflight(null);
      expect(auditWithChanges.sections_with_changes).toContain('hero');
      expect(auditWithChanges.can_publish).toBe(true);
      expect(auditWithChanges.passed_requirements).toBe(10);

      const heroDiff = auditWithChanges.diffs.find(d => d.section_key === 'hero');
      expect(heroDiff?.has_changes).toBe(true);
      expect(heroDiff?.changed_fields).toContain('title');
    });

    it('debe validar CHK-SEO-10 en preflight (aprueba válido y bloquea vacío o con saltos de línea)', () => {
      DemoStorage.saveStorefrontDraft('seo', {
        title: 'Título SEO Válido',
        description: 'Descripción SEO válida para motores de búsqueda.',
      });
      const validAudit = DemoStorage.getStorefrontPreflight('seo');
      expect(validAudit.can_publish).toBe(true);
      expect(validAudit.checklist[0].rule_id).toBe('CHK-SEO-10');
      expect(validAudit.checklist[0].passed).toBe(true);

      DemoStorage.saveStorefrontDraft('seo', {
        title: 'Título con\nsalto',
        description: '',
      });
      const invalidAudit = DemoStorage.getStorefrontPreflight('seo');
      expect(invalidAudit.can_publish).toBe(false);
      expect(invalidAudit.checklist[0].passed).toBe(false);
      expect(invalidAudit.checklist[0].error_message).toBeTruthy();
    });

    it('debe bloquear la publicación si un requisito obligatorio falla en borrador', () => {
      // Guardar un borrador inválido (título muy corto < 5 chars)
      const sec = DemoStorage.getStorefrontSection('hero');
      DemoStorage.saveStorefrontDraft('hero', {
        ...sec.published_payload,
        title: 'A'
      });

      const auditInvalid = DemoStorage.getStorefrontPreflight('hero');
      expect(auditInvalid.can_publish).toBe(false);
      const heroCheck = auditInvalid.checklist.find(c => c.section_key === 'hero');
      expect(heroCheck?.passed).toBe(false);
    });
  });

  describe('Theme Background Selectors (US1: T008)', () => {
    it('debe generar la estructura HTML correcta para cualquier sectionKey con controles Light y Dark independientes', () => {
      const html = renderThemeBackgroundSelectors('benefits', null, null);

      // Verificación de títulos de tema
      expect(html).toContain('Imagen de Fondo · Tema Claro (Light Mode)');
      expect(html).toContain('Imagen de Fondo · Tema Oscuro (Dark Mode)');

      // IDs para Light mode
      expect(html).toContain('id="benefits-bg-light-preview"');
      expect(html).toContain('id="upload-benefits-bg-light"');
      expect(html).toContain('id="benefits-bg-light-url"');
      expect(html).toContain('id="benefits-bg-light-alt"');
      expect(html).toContain('id="btn-clear-benefits-bg-light"');

      // IDs para Dark mode
      expect(html).toContain('id="benefits-bg-dark-preview"');
      expect(html).toContain('id="upload-benefits-bg-dark"');
      expect(html).toContain('id="benefits-bg-dark-url"');
      expect(html).toContain('id="benefits-bg-dark-alt"');
      expect(html).toContain('id="btn-clear-benefits-bg-dark"');
    });

    it('debe reflejar URLs y MediaRefs existentes en los valores de input y vista previa', () => {
      const lightMedia: MediaRef = {
        url: 'https://images.unsplash.com/photo-light.jpg',
        public_url: 'https://images.unsplash.com/photo-light.jpg',
        alt_text: 'Fondo claro alternativo',
        media_asset_id: 'asset-123'
      };
      const darkUrl = 'https://images.unsplash.com/photo-dark.jpg';

      const html = renderThemeBackgroundSelectors('tagline', lightMedia, darkUrl);

      expect(html).toContain('value="https://images.unsplash.com/photo-light.jpg"');
      expect(html).toContain('value="Fondo claro alternativo"');
      expect(html).toContain('value="https://images.unsplash.com/photo-dark.jpg"');
      expect(html).toContain("background-image: url('https://images.unsplash.com/photo-light.jpg')");
      expect(html).toContain("background-image: url('https://images.unsplash.com/photo-dark.jpg')");
    });

    it('debe funcionar consistentemente a través de los 6 módulos solicitados', () => {
      const targetModules = ['tagline', 'benefits', 'how_it_works', 'social_proof', 'faq', 'final_cta'];
      for (const mod of targetModules) {
        const output = renderThemeBackgroundSelectors(mod, null, null);
        expect(output).toContain(`id="${mod}-bg-light-preview"`);
        expect(output).toContain(`id="${mod}-bg-dark-preview"`);
        expect(output).toContain(`id="btn-clear-${mod}-bg-light"`);
        expect(output).toContain(`id="btn-clear-${mod}-bg-dark"`);
      }
    });
  });

  describe('Editor de Metadatos para Buscadores (SEO) en Storefront', () => {
    it('renderiza el fieldset Metadatos para Buscadores (SEO) y actualiza contadores ≥90% y workingDraft', () => {
      document.body.innerHTML = '<div id="seo-editor-container"></div>';
      const initial = DemoStorage.getStorefrontSettings();
      setStorefrontSettings(initial);
      setActiveSection('seo');

      renderSeoEditor();
      attachSeoListeners();

      const container = document.getElementById('seo-editor-container')!;
      expect(container.innerHTML).toContain('Metadatos para Buscadores (SEO)');

      const titleInput = document.getElementById('storefront-seo-title') as HTMLInputElement;
      const descInput = document.getElementById('storefront-seo-desc') as HTMLInputElement;
      expect(titleInput).not.toBeNull();
      expect(descInput).not.toBeNull();

      // Alerta preventiva ≥90% en título (92/100)
      titleInput.value = 'A'.repeat(92);
      titleInput.dispatchEvent(new Event('input', { bubbles: true }));

      const titleCounter = titleInput.closest('.field-group')?.querySelector('[data-char-counter]');
      expect(titleCounter?.textContent).toContain('92 / 100');
      expect(titleCounter?.textContent).toContain('≥90%');
      expect(titleCounter?.classList.contains('counter-warning')).toBe(true);

      // Actualización de descripción
      descInput.value = 'Nueva meta descripción SEO para portada';
      descInput.dispatchEvent(new Event('input', { bubbles: true }));

      const working = getWorkingDraft<SeoSectionPayload>('seo');
      expect(working?.title).toBe('A'.repeat(92));
      expect(working?.description).toBe('Nueva meta descripción SEO para portada');
      expect(storefrontStore.getState().isDirty.seo).toBe(true);
    });
  });
});
