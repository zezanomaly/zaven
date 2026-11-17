import { describe, it, expect } from 'vitest';
import { renderProductThumbnail, validateProductImage } from './products';

describe('Gestión y Carga de Imágenes en Catálogo (US4 / FR-001, FR-002, FR-003, FR-004)', () => {
  describe('renderProductThumbnail', () => {
    it('renderiza etiqueta <img> con dimensiones 44x44px cuando existe cover_image_url', () => {
      const html = renderProductThumbnail('https://res.cloudinary.com/zaven/sample.webp', 'Camiseta Negra');
      expect(html).toContain('<img');
      expect(html).toContain('src="https://res.cloudinary.com/zaven/sample.webp"');
      expect(html).toContain('width="44"');
      expect(html).toContain('height="44"');
      expect(html).toContain('alt="Camiseta Negra"');
    });

    it('renderiza placeholder SVG cuando cover_image_url es nulo o indefinido', () => {
      const htmlNull = renderProductThumbnail(null, 'Prenda Sin Foto');
      expect(htmlNull).toContain('<svg');
      expect(htmlNull).toContain('width="44"');
      expect(htmlNull).toContain('height="44"');

      const htmlUndefined = renderProductThumbnail(undefined, 'Prenda');
      expect(htmlUndefined).toContain('<svg');
    });
  });

  describe('validateProductImage', () => {
    it('aprueba archivos dentro del límite de 10 MB y con formato MIME admitido', () => {
      const validFile = {
        name: 'foto.webp',
        size: 5 * 1024 * 1024, // 5 MB
        type: 'image/webp',
      } as File;

      expect(validateProductImage(validFile).valid).toBe(true);
    });

    it('aprueba cuando no se suministra archivo (imagen opcional)', () => {
      expect(validateProductImage(undefined).valid).toBe(true);
    });

    it('rechaza archivos que exceden los 10 MB (10485760 bytes)', () => {
      const largeFile = {
        name: 'foto_pesada.jpg',
        size: 11 * 1024 * 1024,
        type: 'image/jpeg',
      } as File;

      const res = validateProductImage(largeFile);
      expect(res.valid).toBe(false);
      expect(res.error).toContain('10 MB');
    });

    it('rechaza formatos de imagen no admitidos', () => {
      const invalidFile = {
        name: 'documento.pdf',
        size: 500 * 1024,
        type: 'application/pdf',
      } as File;

      const res = validateProductImage(invalidFile);
      expect(res.valid).toBe(false);
      expect(res.error).toContain('formato');
    });
  });
});
