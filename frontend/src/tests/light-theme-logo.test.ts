// @vitest-environment jsdom
/**
 * Suite TDD para la carga, versionado determinista y resiliencia del logotipo en tema Light (y Dark).
 */
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { BrandingSectionPayload } from '../types/storefront';
import { applyBrandingContent, resetHydrationCache } from '../lib/storefront-hydrator';
import { resolveBrandingLogoUrl } from '../lib/branding-logo';

function mountBrandingDom(): void {
  document.documentElement.setAttribute('data-theme', 'light');
  document.body.innerHTML = `
    <header id="main-public-header" class="public-header is-floating">
      <a href="/" id="brand-wordmark-title" class="brand-link">
        <img
          src="/assets/isologo-negativo.svg"
          data-fallback-src="/assets/isologo-negativo.svg"
          alt="ZAVEN"
          class="brand-isologo isologo-negativo"
          width="144"
          height="36"
        />
        <img
          src="/assets/isologo-positivo.svg"
          data-fallback-src="/assets/isologo-positivo.svg"
          alt="ZAVEN"
          class="brand-isologo isologo-positivo"
          width="144"
          height="36"
        />
      </a>
      <div id="liquid-capsule-container" class="liquid-capsule-container" data-theme="light">
        <a href="/" id="capsule-brand-link" class="brand-link">
          <img
            src="/assets/isologo-negativo.svg"
            data-fallback-src="/assets/isologo-negativo.svg"
            alt="ZAVEN"
            class="brand-isologo isologo-negativo"
            width="120"
            height="30"
          />
          <img
            src="/assets/isologo-positivo.svg"
            data-fallback-src="/assets/isologo-positivo.svg"
            alt="ZAVEN"
            class="brand-isologo isologo-positivo"
            width="120"
            height="30"
          />
          <span class="orb-brand-mark">
            <img
              src="/assets/ZEZ_LOGO_DARK.png"
              data-fallback-src="/assets/ZEZ_LOGO_DARK.png"
              alt=""
              class="orb-brand-logo orb-logo-dark"
              width="536"
              height="332"
            />
            <img
              src="/assets/ZEZ_LOGO_LIGHT.png"
              data-fallback-src="/assets/ZEZ_LOGO_LIGHT.png"
              alt=""
              class="orb-brand-logo orb-logo-light"
              width="536"
              height="332"
            />
          </span>
        </a>
      </div>
    </header>
    <footer class="public-footer">
      <a href="/" class="footer-brand">
        <img
          src="/assets/isologo-negativo.svg"
          data-fallback-src="/assets/isologo-negativo.svg"
          alt="ZAVEN"
          class="brand-isologo isologo-negativo"
          width="160"
          height="40"
        />
        <img
          src="/assets/isologo-positivo.svg"
          data-fallback-src="/assets/isologo-positivo.svg"
          alt="ZAVEN"
          class="brand-isologo isologo-positivo"
          width="160"
          height="40"
        />
      </a>
    </footer>
  `;
}

describe('Resiliencia y versionado de logotipos en tema Light (light-theme-logo.test.ts)', () => {
  beforeEach(() => {
    mountBrandingDom();
    resetHydrationCache();
  });

  it('1. Aplica versionado determinista ?v=<media_asset_id> en URLs /media/ para evadir cachés obsoletos', () => {
    const branding: BrandingSectionPayload = {
      header_logo_dark: {
        url: 'https://api.zez-anomaly.com/media/zaven/99fe00ffe3ff49809da2893a775c866f',
        public_url: 'https://api.zez-anomaly.com/media/zaven/99fe00ffe3ff49809da2893a775c866f',
        alt_text: 'ZEZ',
        media_asset_id: 30,
      },
      header_logo_light: {
        url: 'https://api.zez-anomaly.com/media/zaven/5fa358028ecf42aeb18013936281d676',
        public_url: 'https://api.zez-anomaly.com/media/zaven/5fa358028ecf42aeb18013936281d676',
        alt_text: 'ZEZ',
        media_asset_id: 36,
      },
      floating_logo_dark: {
        public_url: 'https://api.zez-anomaly.com/media/zaven/99fe00ffe3ff49809da2893a775c866f',
        alt_text: 'ZEZ',
        media_asset_id: 30,
      },
      floating_logo_light: {
        public_url: 'https://api.zez-anomaly.com/media/zaven/5fa358028ecf42aeb18013936281d676',
        alt_text: 'ZEZ',
        media_asset_id: 36,
      },
      footer_logo_dark: {
        public_url: 'https://api.zez-anomaly.com/media/zaven/99fe00ffe3ff49809da2893a775c866f',
        alt_text: 'ZEZ',
        media_asset_id: 30,
      },
      footer_logo_light: {
        public_url: 'https://api.zez-anomaly.com/media/zaven/5fa358028ecf42aeb18013936281d676',
        alt_text: 'ZEZ',
        media_asset_id: 36,
      },
    };

    applyBrandingContent(branding, document);

    const headerLight = document.querySelector<HTMLImageElement>('#brand-wordmark-title .isologo-positivo');
    const capsuleLight = document.querySelector<HTMLImageElement>('#capsule-brand-link .isologo-positivo');
    const orbLight = document.querySelector<HTMLImageElement>('#capsule-brand-link .orb-logo-light');
    const footerLight = document.querySelector<HTMLImageElement>('.public-footer .footer-brand .isologo-positivo');

    const expectedLight = 'https://api.zez-anomaly.com/media/zaven/5fa358028ecf42aeb18013936281d676?v=36';
    expect(headerLight?.src).toBe(expectedLight);
    expect(capsuleLight?.src).toBe(expectedLight);
    expect(orbLight?.src).toBe(expectedLight);
    expect(footerLight?.src).toBe(expectedLight);
  });

  it('2. Ante fallo de red/404 del logo Light remoto, el listener programático degrada al isologo Light institucional sin bucles', () => {
    applyBrandingContent(
      {
        header_logo_dark: { public_url: 'https://api.zez-anomaly.com/media/zaven/dark.png', alt_text: 'ZEZ', media_asset_id: 30 },
        header_logo_light: { public_url: 'https://api.zez-anomaly.com/media/zaven/missing-light.png', alt_text: 'ZEZ', media_asset_id: 36 },
        floating_logo_dark: { public_url: 'https://api.zez-anomaly.com/media/zaven/dark.png', alt_text: 'ZEZ', media_asset_id: 30 },
        floating_logo_light: { public_url: 'https://api.zez-anomaly.com/media/zaven/missing-light.png', alt_text: 'ZEZ', media_asset_id: 36 },
        footer_logo_dark: { public_url: 'https://api.zez-anomaly.com/media/zaven/dark.png', alt_text: 'ZEZ', media_asset_id: 30 },
        footer_logo_light: { public_url: 'https://api.zez-anomaly.com/media/zaven/missing-light.png', alt_text: 'ZEZ', media_asset_id: 36 },
      },
      document
    );

    const headerLight = document.querySelector<HTMLImageElement>('#brand-wordmark-title .isologo-positivo')!;
    const orbLight = document.querySelector<HTMLImageElement>('#capsule-brand-link .orb-logo-light')!;
    const footerLight = document.querySelector<HTMLImageElement>('.public-footer .footer-brand .isologo-positivo')!;

    headerLight.dispatchEvent(new Event('error'));
    orbLight.dispatchEvent(new Event('error'));
    footerLight.dispatchEvent(new Event('error'));

    expect(headerLight.getAttribute('src')).toBe('/assets/isologo-positivo.svg');
    expect(orbLight.getAttribute('src')).toBe('/assets/ZEZ_LOGO_LIGHT.png');
    expect(footerLight.getAttribute('src')).toBe('/assets/isologo-positivo.svg');

    // Un segundo error sobre el fallback no debe volver a sobreescribir ni entrar en bucle
    headerLight.dispatchEvent(new Event('error'));
    expect(headerLight.getAttribute('src')).toBe('/assets/isologo-positivo.svg');
  });

  it('3. Restaura las imágenes del Orbe a ZEZ_LOGO_LIGHT.png / ZEZ_LOGO_DARK.png cuando Admin restablece a defecto', () => {
    applyBrandingContent(
      {
        header_logo_dark: { public_url: 'https://api.zez-anomaly.com/media/zaven/custom-dark.png', alt_text: 'ZEZ' },
        header_logo_light: { public_url: 'https://api.zez-anomaly.com/media/zaven/custom-light.png', alt_text: 'ZEZ' },
        floating_logo_dark: { public_url: 'https://api.zez-anomaly.com/media/zaven/custom-dark.png', alt_text: 'ZEZ' },
        floating_logo_light: { public_url: 'https://api.zez-anomaly.com/media/zaven/custom-light.png', alt_text: 'ZEZ' },
        footer_logo_dark: { public_url: 'https://api.zez-anomaly.com/media/zaven/custom-dark.png', alt_text: 'ZEZ' },
        footer_logo_light: { public_url: 'https://api.zez-anomaly.com/media/zaven/custom-light.png', alt_text: 'ZEZ' },
      },
      document
    );

    const orbDark = document.querySelector<HTMLImageElement>('#capsule-brand-link .orb-logo-dark')!;
    const orbLight = document.querySelector<HTMLImageElement>('#capsule-brand-link .orb-logo-light')!;
    expect(orbLight.src).toBe('https://api.zez-anomaly.com/media/zaven/custom-light.png');

    // Ahora el operador restablece en Admin al SVG institucional por defecto
    applyBrandingContent(
      {
        header_logo_dark: { public_url: '/assets/isologo-negativo.svg', alt_text: 'ZAVEN' },
        header_logo_light: { public_url: '/assets/isologo-positivo.svg', alt_text: 'ZAVEN' },
        floating_logo_dark: { public_url: '/assets/isologo-negativo.svg', alt_text: 'ZAVEN' },
        floating_logo_light: { public_url: '/assets/isologo-positivo.svg', alt_text: 'ZAVEN' },
        footer_logo_dark: { public_url: '/assets/isologo-negativo.svg', alt_text: 'ZAVEN' },
        footer_logo_light: { public_url: '/assets/isologo-positivo.svg', alt_text: 'ZAVEN' },
      },
      document
    );

    expect(orbDark.getAttribute('src')).toBe('/assets/ZEZ_LOGO_DARK.png');
    expect(orbLight.getAttribute('src')).toBe('/assets/ZEZ_LOGO_LIGHT.png');
  });

  it('4. Header.astro, LiquidHeaderCapsule.astro y Footer.astro declaran data-fallback-src sin onerror inline y usan resolveBrandingLogoUrl', () => {
    const components = [
      '../components/public/Header.astro',
      '../components/public/LiquidHeaderCapsule.astro',
      '../components/public/Footer.astro',
    ];
    for (const rel of components) {
      const content = fs.readFileSync(path.resolve(__dirname, rel), 'utf-8');
      expect(content, `${rel} debe declarar data-fallback-src`).toContain('data-fallback-src=');
      expect(content, `${rel} no debe usar onerror inline`).not.toContain('onerror=');
      expect(content, `${rel} debe resolver logotipos vía resolveBrandingLogoUrl`).toContain('resolveBrandingLogoUrl');
    }

    // Valida respaldo url sin public_url + versionado determinista
    expect(
      resolveBrandingLogoUrl(
        { url: 'https://api.zez-anomaly.com/media/zaven/5fa358028ecf42aeb18013936281d676', media_asset_id: 36, alt_text: 'ZEZ' },
        '/assets/isologo-positivo.svg'
      )
    ).toBe('https://api.zez-anomaly.com/media/zaven/5fa358028ecf42aeb18013936281d676?v=36');
  });
});
