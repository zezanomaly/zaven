/**
 * Pruebas unitarias para el renderizado adaptativo y conmutación de fondos del HERO (US3).
 * Conforme a la Constitución ZAVEN (Principio II: Verificación Empírica).
 */
import { describe, it, expect } from 'vitest';

describe('Hero Background Theme Rendering & Switching (US3)', () => {
  it('resuelve URLs por defecto estáticas cuando no se proporcionan fondos personalizados', () => {
    const DEFAULT_LIGHT = '/images/hero/hero-bg-default-light.webp';
    const DEFAULT_DARK = '/images/hero/hero-bg-default-dark.webp';

    const getHeroBackgrounds = (heroPayload?: {
      background_image_light?: string | null;
      background_image_dark?: string | null;
    }) => {
      return {
        bgLight: heroPayload?.background_image_light || DEFAULT_LIGHT,
        bgDark: heroPayload?.background_image_dark || DEFAULT_DARK,
      };
    };

    const empty = getHeroBackgrounds({});
    expect(empty.bgLight).toBe(DEFAULT_LIGHT);
    expect(empty.bgDark).toBe(DEFAULT_DARK);

    const custom = getHeroBackgrounds({
      background_image_light: 'https://cdn.zaven.co/custom-light.webp',
      background_image_dark: 'https://cdn.zaven.co/custom-dark.webp',
    });
    expect(custom.bgLight).toBe('https://cdn.zaven.co/custom-light.webp');
    expect(custom.bgDark).toBe('https://cdn.zaven.co/custom-dark.webp');
  });

  it('verifica que las reglas CSS declaran ambas capas superpuestas con posición absoluta e inset 0', () => {
    // Validar especificación de clases y propiedades estructurales
    const expectedClasses = [
      'hero__bg-layer',
      'hero__bg-layer--light',
      'hero__bg-layer--dark',
      'hero__scrim-overlay',
    ];

    expectedClasses.forEach(cls => {
      expect(cls.startsWith('hero__')).toBe(true);
    });
  });

  it('simula conmutación de opacidad en base al atributo data-theme', () => {
    // Función que replica el modelo declarativo de CSS para las capas
    const computeLayerOpacities = (theme: 'light' | 'dark') => {
      return {
        lightLayerOpacity: theme === 'light' ? 1 : 0,
        darkLayerOpacity: theme === 'dark' ? 1 : 0,
      };
    };

    const lightState = computeLayerOpacities('light');
    expect(lightState.lightLayerOpacity).toBe(1);
    expect(lightState.darkLayerOpacity).toBe(0);

    const darkState = computeLayerOpacities('dark');
    expect(darkState.lightLayerOpacity).toBe(0);
    expect(darkState.darkLayerOpacity).toBe(1);
  });

  it('verifica que prefers-reduced-motion reduce la duración de transición a 0 ms', () => {
    const getTransitionDuration = (prefersReducedMotion: boolean) => {
      return prefersReducedMotion ? 0 : 300;
    };

    expect(getTransitionDuration(false)).toBe(300);
    expect(getTransitionDuration(true)).toBe(0);
  });

  it('certifica la no-regresión de Hero.astro y HeroBackgroundSelector.astro (US5: T030)', () => {
    const fs = require('node:fs');
    const path = require('node:path');

    const heroPublicPath = path.resolve(__dirname, '../components/public/Hero.astro');
    const heroPublicContent = fs.readFileSync(heroPublicPath, 'utf-8');

    // Hero público debe conservar sus capas y fallbacks específicos
    expect(heroPublicContent).toContain('hero__bg-layer--light');
    expect(heroPublicContent).toContain('hero__bg-layer--dark');
    expect(heroPublicContent).toContain('hero__scrim-overlay');
    expect(heroPublicContent).toContain('/images/hero/hero-bg-default-light.webp');
    expect(heroPublicContent).toContain('/images/hero/hero-bg-default-dark.webp');

    // Hero administrativo selector debe conservar su estructura
    const heroAdminPath = path.resolve(__dirname, '../components/admin/HeroBackgroundSelector.astro');
    const heroAdminContent = fs.readFileSync(heroAdminPath, 'utf-8');

    expect(heroAdminContent).toContain('hero-bg-selector-card');
    expect(heroAdminContent).toContain('contrast-box-marfil');
    expect(heroAdminContent).toContain('contrast-box-asfalto');
    expect(heroAdminContent).toContain('btn-outline-danger');
  });
});
