import { describe, it, expect } from 'vitest';
import { formatCOP } from '../lib/format';
import { resolveTwitterCardType, getFullUrl } from '../lib/seo';
import type { ProductCardOut } from '../types/storefront';
import fs from 'node:fs';
import path from 'node:path';

describe('Storefront Home - Lógica y Utilidades (US1)', () => {
  it('formatea correctamente los precios en pesos colombianos con separador de miles (FR-010)', () => {
    expect(formatCOP(125000)).toBe('$ 125.000 COP');
    expect(formatCOP(95000)).toBe('$ 95.000 COP');
    expect(formatCOP(125000, false)).toBe('$ 125.000');
    expect(formatCOP(0)).toBe('$ 0 COP');
  });

  it('resuelve el formato de Twitter Card a summary_large_image para la portada principal (FR-017d)', () => {
    expect(resolveTwitterCardType('/')).toBe('summary_large_image');
    expect(resolveTwitterCardType('/colecciones')).toBe('summary_large_image');
    expect(resolveTwitterCardType('/nosotros')).toBe('summary');
    expect(resolveTwitterCardType('/terminos-y-condiciones')).toBe('summary');
  });

  it('construye URLs absolutas canónicas correctamente', () => {
    expect(getFullUrl('/')).toBe('https://zez-anomaly.com/');
    expect(getFullUrl('/colecciones')).toBe('https://zez-anomaly.com/colecciones');
    expect(getFullUrl('https://otro.com/foto.jpg')).toBe('https://otro.com/foto.jpg');
  });

  it('valida la estructura de datos requerida para una tarjeta de prenda de drop (ProductCardOut)', () => {
    const card: ProductCardOut = {
      slug: 'camiseta-totem',
      code: 'ZAV-001',
      name: 'Camiseta Tótem',
      concept_summary: 'Ilustración mística de autor en serigrafía',
      price_cop: 125000,
      collection_slug: 'drop-inaugural',
      collection_name: 'Drop Inaugural · Raíces',
      fit_type_code: 'oversize',
      cover_storage_key: 'zaven/products/totem/cover_01',
      cover_alt_text: 'Foto frontal de Camiseta Tótem sobre fondo asfalto',
      availability_status: 'available',
      available_sizes: ['S', 'M', 'L'],
      colors: [
        { code: 'negro-asfalto', name: 'Negro Asfalto', hex: '#111110' },
        { code: 'marfil', name: 'Marfil Cálido', hex: '#F3EEE5' },
      ],
    };

    expect(card.name).toBe('Camiseta Tótem');
    expect(card.price_cop).toBeGreaterThan(0);
    expect(card.colors.length).toBe(2);
    expect(card.available_sizes).toContain('M');
  });

  it('verifica que el Home compone las secciones de la arquitectura A6 en el orden establecido', () => {
    const indexPath = path.resolve(__dirname, '../pages/index.astro');
    const content = fs.readFileSync(indexPath, 'utf-8');

    // Verificar presencia de los componentes en orden de importación y uso
    expect(content).toMatch(/<Hero[\s\S]*?\/>/);
    expect(content).toMatch(/<TaglineReveal[\s\S]*?\/>/);
    expect(content).toMatch(/<BenefitsSection[\s\S]*?\/>/);
    expect(content).toMatch(/<HowItWorksSection[\s\S]*?\/>/);
    expect(content).toMatch(/<DropGallery[\s\S]*?\/>/);
    expect(content).toMatch(/<SocialProofSection[\s\S]*?\/>/);
    expect(content).toMatch(/<FaqSection[\s\S]*?\/>/);
    expect(content).toMatch(/<FinalCtaSection[\s\S]*?\/>/);

    // Comprobar orden relativo en el markup
    const heroIdx = content.indexOf('<Hero');
    const taglineIdx = content.indexOf('<TaglineReveal');
    const benefitsIdx = content.indexOf('<BenefitsSection');
    const howIdx = content.indexOf('<HowItWorksSection');
    const dropIdx = content.indexOf('<DropGallery');
    const socialIdx = content.indexOf('<SocialProofSection');
    const faqIdx = content.indexOf('<FaqSection');
    const finalCtaIdx = content.indexOf('<FinalCtaSection');

    expect(heroIdx).toBeLessThan(taglineIdx);
    expect(taglineIdx).toBeLessThan(benefitsIdx);
    expect(benefitsIdx).toBeLessThan(howIdx);
    expect(howIdx).toBeLessThan(dropIdx);
    expect(dropIdx).toBeLessThan(socialIdx);
    expect(socialIdx).toBeLessThan(faqIdx);
    expect(faqIdx).toBeLessThan(finalCtaIdx);
  });

  it('verifica que el Hero tiene un único CTA primario anclado a #drop-activo y gradiente de texto semántico', () => {
    const heroPath = path.resolve(__dirname, '../components/public/Hero.astro');
    const content = fs.readFileSync(heroPath, 'utf-8');

    // CTA primario único gobernado por el CMS (sin texto hardcodeado duplicado)
    expect(content).toMatch(/href=\{ctaDestination\}/);
    expect(content).toContain('#drop-activo');
    expect(content).toContain('id="hero-cta-btn"');
    expect(content).toContain('<span>{ctaText}</span>');
    expect(content).not.toContain('<span class="visually-hidden">Explorar colección</span>');
    // No debe tener el botón secundario en competencia en el Hero (A4)
    expect(content).not.toContain('btn-hero-secondary');

    // Gradiente de texto sin degradados de fondo (B4/B5)
    expect(content).toContain('background: linear-gradient(90deg, var(--color-text-primary) 0%, var(--color-text-secondary) 100%)');
    expect(content).toContain('-webkit-background-clip: text');
    expect(content).toContain('max-width: 680px');
  });

  it('verifica que el TaglineReveal implementa IntersectionObserver y respeto a prefers-reduced-motion (B11)', () => {
    const taglinePath = path.resolve(__dirname, '../components/public/TaglineReveal.astro');
    const content = fs.readFileSync(taglinePath, 'utf-8');

    expect(content).toContain('IntersectionObserver');
    expect(content).toContain('prefers-reduced-motion');
    expect(content).toContain('data-word-index');
    expect(content).toContain('cubic-bezier(0.22, 1, 0.36, 1)');
  });
});
