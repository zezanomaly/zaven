import { describe, it, expect, beforeEach } from 'vitest';
import { DemoStorage } from '../src/lib/demo-storage';

describe('Modo Demostración - Carga y Persistencia de Medios (T021 / US4)', () => {
  const storageMock: Storage = (() => {
    let store: Record<string, string> = {};
    return {
      get length() { return Object.keys(store).length; },
      key: (i: number) => Object.keys(store)[i] ?? null,
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => { store[k] = v.toString(); },
      removeItem: (k: string) => { delete store[k]; },
      clear: () => { store = {}; }
    };
  })();

  beforeEach(() => {
    storageMock.clear();
    Object.defineProperty(globalThis, 'window', {
      value: { sessionStorage: storageMock },
      writable: true,
      configurable: true
    });
    Object.defineProperty(globalThis, 'sessionStorage', {
      value: storageMock,
      writable: true,
      configurable: true
    });
    DemoStorage.reset();
  });

  it('uploadMedia retorna objeto simulado con asset local y metadatos válidos (§FR-013, §US4)', () => {
    const file = new File(['mock-binary-data'], 'hoodie_negro.webp', { type: 'image/webp' });
    const result = DemoStorage.uploadMedia(file, 'Buzo capucha negro vista frontal', false);

    expect(result.id).toBeTypeOf('number');
    expect(result.public_url === '/assets/prototipo_zaven.jpeg' || result.public_url.startsWith('blob:') || result.public_url.startsWith('/assets/')).toBe(true);
    expect(result.mime_type).toBe('image/webp');
    expect(result.width_px).toBe(1200);
    expect(result.height_px).toBe(1500);
    expect(result.checksum_sha256).toBeDefined();
    expect(result.alt_text).toBe('Buzo capucha negro vista frontal');
    expect(result.is_decorative).toBe(false);
  });

  it('las asociaciones añadidas persisten en sessionStorage bajo zaven_demo_media (§US4.2)', () => {
    const file = new File(['sample'], 'sample.jpg', { type: 'image/jpeg' });
    const uploaded = DemoStorage.uploadMedia(file, undefined, true);

    DemoStorage.addMedia(1, {
      color_code: 'NEG',
      public_url: uploaded.public_url,
      alt_text: '',
      media_asset_id: uploaded.id,
    });

    const storedRaw = storageMock.getItem('zaven_demo_media');
    expect(storedRaw).not.toBeNull();
    const storedMedia = JSON.parse(storedRaw!);
    expect(storedMedia.some((m: any) => m.media_asset_id === uploaded.id)).toBe(true);
  });
});
