/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach } from 'vitest';
import {
  bindThumbnailErrorFallback,
  renderProductThumbnail,
  validateProductImage,
} from './products';
import { DemoStorage } from '../lib/demo-storage';

describe('Gestión y Carga de Imágenes en Catálogo (US4 / FR-001, FR-002, FR-003, FR-004)', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
  });

  describe('renderProductThumbnail', () => {
    it('renderiza etiqueta <img> con dimensiones 44x44px cuando existe cover_image_url', () => {
      const html = renderProductThumbnail('https://res.cloudinary.com/zaven/sample.webp', 'Camiseta Negra');
      expect(html).toContain('<img');
      expect(html).toContain('class="product-thumb-img"');
      expect(html).toContain('src="https://res.cloudinary.com/zaven/sample.webp"');
      expect(html).toContain('width="44"');
      expect(html).toContain('height="44"');
      expect(html).toContain('loading="lazy"');
      expect(html).toContain('decoding="async"');
      expect(html).toContain('alt="Camiseta Negra"');
      expect(html).not.toContain('onerror=');
    });

    it('renderiza placeholder SVG cuando cover_image_url es nulo, indefinido o espacios', () => {
      const htmlNull = renderProductThumbnail(null, 'Prenda Sin Foto');
      expect(htmlNull).toContain('<svg');
      expect(htmlNull).toContain('width="44"');
      expect(htmlNull).toContain('height="44"');

      const htmlUndefined = renderProductThumbnail(undefined, 'Prenda');
      expect(htmlUndefined).toContain('<svg');

      const htmlBlank = renderProductThumbnail('   ', 'Prenda Vacía');
      expect(htmlBlank).toContain('<svg');
      expect(htmlBlank).not.toContain('<img');
    });
  });

  describe('bindThumbnailErrorFallback', () => {
    it('reemplaza img.product-thumb-img rota por placeholder SVG en fase capture sin onerror inline', () => {
      document.body.innerHTML = `
        <table>
          <tbody id="products-table-body">
            <tr>
              <td>${renderProductThumbnail('https://cdn.example.com/rota.webp', 'ANUBIS GUARDIAN')}</td>
            </tr>
          </tbody>
        </table>
      `;
      const tbody = document.getElementById('products-table-body') as HTMLElement;
      bindThumbnailErrorFallback(tbody);
      // Idempotente si se invoca más de una vez
      bindThumbnailErrorFallback(tbody);

      const img = tbody.querySelector('img.product-thumb-img') as HTMLImageElement;
      expect(img).not.toBeNull();
      expect(img.getAttribute('onerror')).toBeNull();

      img.dispatchEvent(new Event('error', { bubbles: false }));

      expect(tbody.querySelector('img.product-thumb-img')).toBeNull();
      const svg = tbody.querySelector('svg');
      expect(svg).not.toBeNull();
      expect(tbody.querySelector('[title="ANUBIS GUARDIAN"]')).not.toBeNull();
    });
  });

  describe('DemoStorage.getProducts()', () => {
    it('resuelve cover_image_url desde la portada en media y devuelve null si no tiene imágenes', () => {
      DemoStorage.initialize(true);
      const products = DemoStorage.getProducts();

      const prodWithCover = products.find(p => p.id === 1);
      expect(prodWithCover?.cover_image_url).toBe('/assets/prototipo_zaven.jpeg');

      const prodWithoutMedia = products.find(p => p.id === 3);
      expect(prodWithoutMedia?.cover_image_url).toBeNull();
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
