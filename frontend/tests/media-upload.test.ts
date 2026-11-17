import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DemoStorage } from '../src/lib/demo-storage';

describe('Carga Múltiple y Galería con Portada por Color (T012 / US2)', () => {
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
      value: { sessionStorage: storageMock, location: { hostname: 'localhost' }, dispatchEvent: vi.fn() },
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

  it('procesa un lote de archivos secuencialmente asociándolos al producto y preservando portada única', async () => {
    const files = [
      new File(['img-1-binary'], 'front.webp', { type: 'image/webp' }),
      new File(['img-2-binary'], 'back.webp', { type: 'image/webp' }),
      new File(['img-3-binary'], 'detail.webp', { type: 'image/webp' }),
    ];

    const productId = 1; // ZVN-HD01
    const colorCode = 'AZU'; // Color sin portada previa en seeds
    const results: any[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const uploaded = DemoStorage.uploadMedia(file, `Foto ${i + 1} de prueba`, false);
      const attached = DemoStorage.addMedia(productId, {
        color_code: colorCode,
        public_url: uploaded.public_url,
        alt_text: uploaded.alt_text || '',
        media_asset_id: uploaded.id,
      });
      results.push(attached);
    }

    expect(results).toHaveLength(3);
    // Primera imagen asume rol de portada
    expect(results[0].is_cover).toBe(true);
    // Subsecuentes asumen rol de galería
    expect(results[1].is_cover).toBe(false);
    expect(results[2].is_cover).toBe(false);
  });

  it('un fallo en un archivo individual no interrumpe el procesamiento de los restantes en el lote', async () => {
    const files = [
      new File(['valid-1'], 'valid1.webp', { type: 'image/webp' }),
      new File(['failing'], 'fail.png', { type: 'image/png' }),
      new File(['valid-2'], 'valid2.webp', { type: 'image/webp' }),
    ];

    const uploadedResults: any[] = [];
    const errors: { fileName: string; error: any }[] = [];

    for (const file of files) {
      try {
        if (file.name === 'fail.png') {
          throw new Error('Error simulado de carga en archivo 2');
        }
        const uploaded = DemoStorage.uploadMedia(file, 'Descripción válida', false);
        const attached = DemoStorage.addMedia(1, {
          color_code: 'NEG',
          public_url: uploaded.public_url,
          alt_text: uploaded.alt_text || '',
          media_asset_id: uploaded.id,
        });
        uploadedResults.push(attached);
      } catch (err) {
        errors.push({ fileName: file.name, error: err });
      }
    }

    expect(uploadedResults).toHaveLength(2);
    expect(errors).toHaveLength(1);
    expect(errors[0].fileName).toBe('fail.png');
  });
});
