/**
 * Pruebas unitarias para el ajuste de altura y eliminación de separación visual entre HERO y la siguiente sección.
 * Criterios de Aceptación:
 * 1. Altura del track: min-height: 100dvh (sin altura fija rígida de 140dvh)
 * 2. Cobertura total: .hero-sticky-frame con height: 100% e inset: 0 para capas de fondo
 * 3. Eliminación de separación visual: border-bottom inexistente o none, márgenes en cero
 * 4. Responsividad y background cover/center
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

describe('Hero Height Adjustment & Seamless Section Integration', () => {
  const heroAstroPath = path.resolve(__dirname, '../components/public/Hero.astro');
  const heroCssPath = path.resolve(__dirname, '../styles/components/hero.css');
  const taglineAstroPath = path.resolve(__dirname, '../components/public/TaglineReveal.astro');

  const heroAstroContent = fs.readFileSync(heroAstroPath, 'utf-8');
  const heroCssContent = fs.existsSync(heroCssPath) ? fs.readFileSync(heroCssPath, 'utf-8') : '';
  const taglineAstroContent = fs.readFileSync(taglineAstroPath, 'utf-8');

  it('el track del HERO (.hero-cinematic-track) no debe usar altura fija de 140dvh y debe usar min-height: 100dvh', () => {
    // Verificar que no exista la altura rígida fija calc(100dvh + 40dvh) o calc(100vh + 40vh)
    expect(heroAstroContent).not.toMatch(/height:\s*calc\(100dvh\s*\+\s*40dvh\)/i);
    expect(heroAstroContent).not.toMatch(/height:\s*calc\(100vh\s*\+\s*40vh\)/i);

    // Debe contener min-height: 100dvh (o 100vh)
    expect(heroAstroContent).toMatch(/min-height:\s*100dvh/i);
  });

  it('.hero-sticky-frame debe expandir su altura al 100% del track padre', () => {
    // .hero-sticky-frame debe tener height: 100% en Hero.astro o hero.css
    const combinedContent = heroAstroContent + '\n' + heroCssContent;
    expect(combinedContent).toMatch(/\.hero-sticky-frame[\s\S]*?height:\s*100%/i);
  });

  it('elimina la línea divisoria border-bottom del track del HERO y asegura márgenes nulos', () => {
    // border-bottom en .hero-cinematic-track no debe ser un borde visible (1px solid ...)
    expect(heroAstroContent).not.toMatch(/\.hero-cinematic-track[\s\S]*?border-bottom:\s*1px\s+solid/i);

    // Debe declarar border-bottom: none o 0
    expect(heroAstroContent).toMatch(/\.hero-cinematic-track[\s\S]*?border-bottom:\s*(none|0)/i);

    // Márgenes inferior del Hero y superior de Tagline deben ser 0
    expect(heroAstroContent).toMatch(/\.hero-cinematic-track[\s\S]*?margin(-bottom)?:\s*0/i);
    expect(taglineAstroContent).toMatch(/\.tagline-track[\s\S]*?margin(-top)?:\s*0/i);
  });

  it('las capas de fondo mantienen background-size: cover y background-position: center con inset: 0', () => {
    const combinedContent = heroAstroContent + '\n' + heroCssContent;
    expect(combinedContent).toMatch(/background-size:\s*cover/i);
    expect(combinedContent).toMatch(/background-position:\s*center/i);
    expect(combinedContent).toMatch(/inset:\s*0/i);
  });
});
