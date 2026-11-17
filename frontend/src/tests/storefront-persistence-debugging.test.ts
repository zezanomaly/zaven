/**
 * Test de reproducción y verificación para persistencia de imágenes y estado de storefront.
 * Conforme a la metodología Systematic Debugging y Principio II de la Constitución ZAVEN.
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
const mockLocalStorage = new MockStorage();

if (typeof globalThis.sessionStorage === 'undefined') {
  (globalThis as any).sessionStorage = mockSessionStorage;
}
if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as any).localStorage = mockLocalStorage;
}
if (typeof globalThis.window === 'undefined') {
  (globalThis as any).window = {
    sessionStorage: mockSessionStorage,
    localStorage: mockLocalStorage,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
} else {
  if (!globalThis.window.sessionStorage) (globalThis.window as any).sessionStorage = mockSessionStorage;
  if (!globalThis.window.localStorage) (globalThis.window as any).localStorage = mockLocalStorage;
}

import { DemoStorage } from '../lib/demo-storage';
import { SessionManager } from '../lib/session';
import { INITIAL_STOREFRONT_CONTENT } from '../lib/demo-seeds';
import {
  storefrontStore,
  initialStorefrontState,
  setStorefrontSettings,
  updateWorkingDraft,
  getWorkingDraft,
} from '../scripts/storefront/state';
import type { HeroSectionPayload, BrandingSectionPayload } from '../types/storefront';

describe('Storefront Image Persistence & Preview Debugging', () => {
  beforeEach(() => {
    mockSessionStorage.clear();
    mockLocalStorage.clear();
    DemoStorage.reset();
    storefrontStore.setState(initialStorefrontState);
  });

  it('1. INITIAL_STOREFRONT_CONTENT.hero debe incluir background_image_light y background_image_dark', () => {
    expect(INITIAL_STOREFRONT_CONTENT.hero).toHaveProperty('background_image_light');
    expect(INITIAL_STOREFRONT_CONTENT.hero).toHaveProperty('background_image_dark');
  });

  it('2. DemoStorage.uploadMedia debe generar una URL representativa y no siempre el mockup prototipo_zaven.jpeg', () => {
    const fakeFileLight = new File(['light content'], 'hero-light.webp', { type: 'image/webp' });
    const uploadedLight = DemoStorage.uploadMedia(fakeFileLight, 'Fondo Claro Personalizado');

    const fakeFileDark = new File(['dark content'], 'hero-dark.webp', { type: 'image/webp' });
    const uploadedDark = DemoStorage.uploadMedia(fakeFileDark, 'Fondo Oscuro Personalizado');

    // Las URLs no deben ser la misma URL fija e idéntica '/assets/prototipo_zaven.jpeg' para ambos
    expect(uploadedLight.public_url).not.toBe('/assets/prototipo_zaven.jpeg');
    expect(uploadedDark.public_url).not.toBe('/assets/prototipo_zaven.jpeg');
    expect(uploadedLight.public_url).not.toBe(uploadedDark.public_url);
    // Debe proveer tanto url como public_url
    expect((uploadedLight as any).url).toBe(uploadedLight.public_url);
  });

  it('3. Modificar un texto tras subir fondos no debe revertir las imágenes del borrador de Hero', () => {
    // Cargar configuración inicial
    const initialSettings = DemoStorage.getStorefrontSettings();
    setStorefrontSettings(initialSettings);

    // 1. Simular subida de fondo claro y fondo oscuro en Hero
    const lightUrl = 'https://res.cloudinary.com/zaven/image/upload/v1/hero/custom-light.webp';
    const darkUrl = 'https://res.cloudinary.com/zaven/image/upload/v1/hero/custom-dark.webp';

    updateWorkingDraft<HeroSectionPayload>('hero', prev => {
      prev.background_image_light = {
        url: lightUrl,
        public_url: lightUrl,
        media_asset_id: 101,
        alt_text: 'Fondo Claro',
        is_decorative: true,
      };
      return prev;
    });

    updateWorkingDraft<HeroSectionPayload>('hero', prev => {
      prev.background_image_dark = {
        url: darkUrl,
        public_url: darkUrl,
        media_asset_id: 102,
        alt_text: 'Fondo Oscuro',
        is_decorative: true,
      };
      return prev;
    });

    // 2. Simular modificación de texto posterior (ejemplo: cambiar el título del Hero)
    updateWorkingDraft<HeroSectionPayload>('hero', prev => {
      prev.title = 'Nuevo Título Editorial de Prueba';
      return prev;
    });

    // 3. Verificar que en workingDrafts ambas imágenes y el nuevo título coexisten
    const currentDraft = getWorkingDraft<HeroSectionPayload>('hero');
    expect(currentDraft?.title).toBe('Nuevo Título Editorial de Prueba');
    expect(currentDraft?.background_image_light).toEqual({
      url: lightUrl,
      public_url: lightUrl,
      media_asset_id: 101,
      alt_text: 'Fondo Claro',
      is_decorative: true,
    });
    expect(currentDraft?.background_image_dark).toEqual({
      url: darkUrl,
      public_url: darkUrl,
      media_asset_id: 102,
      alt_text: 'Fondo Oscuro',
      is_decorative: true,
    });

    // 4. Guardar borrador en storage
    const saved = DemoStorage.saveStorefrontDraft('hero', currentDraft as any);
    expect((saved.draft_payload as HeroSectionPayload).title).toBe('Nuevo Título Editorial de Prueba');
    expect((saved.draft_payload as HeroSectionPayload).background_image_light).toBeDefined();

    // 5. Publicar Hero
    const published = DemoStorage.publishStorefront('hero');
    const pubHero = published.sections.hero.published_payload as HeroSectionPayload;
    expect(pubHero.title).toBe('Nuevo Título Editorial de Prueba');
    expect(pubHero.background_image_light).toBeDefined();
    expect(pubHero.background_image_dark).toBeDefined();
  });

  it('4. Los cambios guardados en DemoStorage deben sobrevivir al cierre de sesión (SessionManager.clearSession)', () => {
    SessionManager.setDemoSession('operador@zaven.co');
    expect(SessionManager.isDemoActive()).toBe(true);

    // Modificar y guardar borrador
    const heroSec = DemoStorage.getStorefrontSection('hero');
    const updatedHero = {
      ...heroSec.published_payload,
      title: 'Título Persistente Entre Sesiones',
    };
    DemoStorage.saveStorefrontDraft('hero', updatedHero as any);
    DemoStorage.publishStorefront('hero');

    // Cerrar sesión
    SessionManager.clearSession();
    expect(SessionManager.isDemoActive()).toBe(false);

    // Al volver a consultar DemoStorage, la configuración guardada NO debe resetearse a los seeds
    const settingsAfterLogout = DemoStorage.getStorefrontSettings();
    const heroAfter = settingsAfterLogout.sections.hero.published_payload as HeroSectionPayload;
    expect(heroAfter.title).toBe('Título Persistente Entre Sesiones');
  });

  it('5. Sincronización estricta de url y public_url al mutar portada y branding', () => {
    const initialSettings = DemoStorage.getStorefrontSettings();
    setStorefrontSettings(initialSettings);

    const testUrl = 'http://localhost:8000/media/zaven/test-cover.jpg';

    // Cover image
    updateWorkingDraft<HeroSectionPayload>('hero', prev => {
      prev.cover_image.url = testUrl;
      prev.cover_image.public_url = testUrl;
      prev.cover_image.media_asset_id = 999;
      return prev;
    });

    const heroDraft = getWorkingDraft<HeroSectionPayload>('hero');
    expect(heroDraft?.cover_image.url).toBe(testUrl);
    expect(heroDraft?.cover_image.public_url).toBe(testUrl);

    // Branding logo
    const logoUrl = 'http://localhost:8000/media/zaven/test-logo.svg';
    updateWorkingDraft<BrandingSectionPayload>('branding', prev => {
      prev.header_logo_dark.url = logoUrl;
      prev.header_logo_dark.public_url = logoUrl;
      prev.header_logo_dark.media_asset_id = 888;
      return prev;
    });

    const brandingDraft = getWorkingDraft<BrandingSectionPayload>('branding');
    expect(brandingDraft?.header_logo_dark.url).toBe(logoUrl);
    expect(brandingDraft?.header_logo_dark.public_url).toBe(logoUrl);
  });
});
