/**
 * Pruebas unitarias para la ingeniería inversa y ajustes visuales del HERO (Storefront).
 * Criterios de Aceptación:
 * 1. Diagnóstico y conservación de transparencia: sin fondos sólidos (var(--color-surface-sunken)),
 *    sin bordes visibles, con overflow visible en .image-frame y .hero-image.
 * 2. Incremento proporcional de tamaño y preservación de aspect-ratio:
 *    max-width: 580px en escritorio, max-width: 440px en móvil, con object-fit: contain sin deformación.
 * 3. Superposición de capas (Z-Index):
 *    .hero-content (z-index: 3, pointer-events: auto) sobre .hero-media (z-index: 2, pointer-events: none),
 *    con .hero-actions (z-index: 4, pointer-events: auto) para interactividad garantizada del CTA.
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { DemoStorage } from '../lib/demo-storage';

describe('HERO Cover Image Overhaul - Reverse Engineering & Visual Stacking', () => {
  const heroAstroPath = path.resolve(__dirname, '../components/public/Hero.astro');
  const heroContent = fs.readFileSync(heroAstroPath, 'utf-8');

  describe('1. Diagnóstico y Transparencia Real de la Imagen', () => {
    it('.image-frame no debe aplicar color de fondo sólido ni bordes que obstruyan el canal alfa', () => {
      // No debe contener background-color con tokens de superficie sólida
      expect(heroContent).not.toMatch(/\.image-frame[\s\S]*?background-color:\s*var\(--color-surface-sunken\)/i);
      expect(heroContent).not.toMatch(/\.image-frame[\s\S]*?border:\s*1px\s+solid\s+var\(--color-border-subtle\)/i);

      // Debe declarar background-color: transparent y border: none
      expect(heroContent).toMatch(/\.image-frame[\s\S]*?background-color:\s*transparent/i);
      expect(heroContent).toMatch(/\.image-frame[\s\S]*?border:\s*none/i);
    });

    it('.image-frame y .hero-image deben permitir visibilidad transparente con overflow visible', () => {
      expect(heroContent).toMatch(/\.image-frame[\s\S]*?overflow:\s*visible/i);
      expect(heroContent).toMatch(/\.hero-image[\s\S]*?overflow:\s*visible/i);
    });
  });

  describe('2. Incremento Proporcional de Dimensiones sin Deformación', () => {
    it('amplía el ancho máximo de .image-frame a 580px en escritorio preservando balance visual', () => {
      expect(heroContent).toMatch(/\.image-frame[\s\S]*?max-width:\s*580px/i);
    });

    it('aplica object-fit: contain para preservar la relación de aspecto original (642x890) sin deformaciones ni recortes', () => {
      expect(heroContent).toMatch(/object-fit:\s*contain/i);
    });

    it('adapta las dimensiones en pantallas pequeñas (<= 900px) con max-width: 440px', () => {
      expect(heroContent).toMatch(/@media\s*\(max-width:\s*900px\)[\s\S]*?\.hero-media[\s\S]*?max-width:\s*440px/i);
      expect(heroContent).toMatch(/@media\s*\(max-width:\s*900px\)[\s\S]*?\.image-frame[\s\S]*?max-width:\s*440px/i);
    });
  });

  describe('3. Superposición de Capas (Stacking Context & Z-Index)', () => {
    it('.hero-content posee z-index: 3 para situarse sobre la imagen de portada gráfica', () => {
      expect(heroContent).toMatch(/\.hero-content[\s\S]*?position:\s*relative/i);
      expect(heroContent).toMatch(/\.hero-content[\s\S]*?z-index:\s*3/i);
      expect(heroContent).toMatch(/\.hero-content[\s\S]*?pointer-events:\s*auto/i);
    });

    it('.hero-media posee z-index: 2 y pointer-events: none para no interceptar eventos', () => {
      expect(heroContent).toMatch(/\.hero-media[\s\S]*?position:\s*relative/i);
      expect(heroContent).toMatch(/\.hero-media[\s\S]*?z-index:\s*2/i);
      expect(heroContent).toMatch(/\.hero-media[\s\S]*?pointer-events:\s*none/i);
    });

    it('.hero-actions posee z-index: 4 y pointer-events: auto para garantizar accesibilidad e interacción del botón CTA', () => {
      expect(heroContent).toMatch(/\.hero-actions[\s\S]*?z-index:\s*4/i);
      expect(heroContent).toMatch(/\.hero-actions[\s\S]*?pointer-events:\s*auto/i);
    });

    it('las capas de fondo del Hero permanecen en niveles inferiores (bg-layer z-index: 0, scrim z-index: 1)', () => {
      expect(heroContent).toMatch(/\.hero__bg-layer[\s\S]*?z-index:\s*0/i);
      expect(heroContent).toMatch(/\.hero__scrim-overlay[\s\S]*?z-index:\s*1/i);
    });
  });

  describe('4. Gestión de Portada por Tema (Light / Dark) y Demo Storage', () => {
    it('DemoStorage.getStorefrontContent() resuelve cover_image_light y cover_image_dark con fallback a cover_image', () => {
      const content = DemoStorage.getStorefrontContent();

      expect(content.hero).toBeDefined();
      expect(content.hero.cover_image).toBeDefined();
      expect(content.hero.cover_image_light).toBeDefined();
      expect(content.hero.cover_image_dark).toBeDefined();
    });
  });
});
