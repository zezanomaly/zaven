import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const FRONTEND_ROOT = path.resolve(__dirname, '../..');
const SRC_ROOT = path.resolve(__dirname, '..');

function readSource(relPath: string): string {
  return fs.readFileSync(path.join(SRC_ROOT, relPath), 'utf-8');
}

describe('Actualización de Identidad Visual (Login, Sidebar, Header, Header Flotante y Footer)', () => {
  describe('Recursos oficiales de marca en disco', () => {
    it('confirma la existencia de ZEZ_LOGO_DARK.png y ZEZ_LOGO_LIGHT.png en public/assets', () => {
      const darkPath = path.join(FRONTEND_ROOT, 'public/assets/ZEZ_LOGO_DARK.png');
      const lightPath = path.join(FRONTEND_ROOT, 'public/assets/ZEZ_LOGO_LIGHT.png');

      expect(fs.existsSync(darkPath)).toBe(true);
      expect(fs.existsSync(lightPath)).toBe(true);
      expect(fs.statSync(darkPath).size).toBeGreaterThan(0);
      expect(fs.statSync(lightPath).size).toBeGreaterThan(0);
    });
  });

  describe('1. Pantalla de Login (pages/admin/login.astro)', () => {
    const content = readSource('pages/admin/login.astro');

    it('reemplaza los isologos por ZEZ_LOGO_DARK.png y ZEZ_LOGO_LIGHT.png', () => {
      expect(content).toContain('src="/assets/ZEZ_LOGO_DARK.png"');
      expect(content).toContain('src="/assets/ZEZ_LOGO_LIGHT.png"');
      expect(content).not.toContain('isologo-negativo.svg');
      expect(content).not.toContain('isologo-positivo.svg');
    });

    it('preserva las proporciones intrínsecas (536x332) y evita deformaciones en escritorio y móvil', () => {
      expect(content).toContain('width="536"');
      expect(content).toContain('height="332"');
      expect(content).toContain('aspect-ratio: 536 / 332');
      expect(content).toContain('object-fit: contain');
    });

    it('declara reglas de conmutación dinámica entre Light Mode y Dark Mode sin conflictos de cascada', () => {
      expect(content).toContain(':global([data-theme="dark"]) .logo-dark');
      expect(content).toContain(':global([data-theme="light"]) .logo-light');
      expect(content).toContain(':global([data-theme="light"]) .logo-dark');
      const logoRuleIdx = content.indexOf('.login-logo {');
      const lightHideIdx = content.indexOf(':global([data-theme="light"]) .logo-dark');
      expect(logoRuleIdx).toBeGreaterThan(-1);
      expect(lightHideIdx).toBeGreaterThan(logoRuleIdx);
    });
  });

  describe('2. Barra lateral de navegación / Sidebar (layouts/AdminLayout.astro)', () => {
    const content = readSource('layouts/AdminLayout.astro');

    it('reemplaza los isologos del Sidebar por ZEZ_LOGO_DARK.png y ZEZ_LOGO_LIGHT.png', () => {
      expect(content).toContain('src="/assets/ZEZ_LOGO_DARK.png"');
      expect(content).toContain('src="/assets/ZEZ_LOGO_LIGHT.png"');
      expect(content).not.toContain('isologo-negativo.svg');
      expect(content).not.toContain('isologo-positivo.svg');
    });

    it('preserva las proporciones intrínsecas (536x332) con escalado sin deformación', () => {
      expect(content).toContain('width="536"');
      expect(content).toContain('height="332"');
      expect(content).toContain('aspect-ratio: 536 / 332');
      expect(content).toContain('object-fit: contain');
    });

    it('mantiene la alternancia dinámica por data-theme en escritorio y cajón móvil', () => {
      expect(content).toContain(':global([data-theme="dark"]) .logo-dark');
      expect(content).toContain(':global([data-theme="light"]) .logo-light');
      expect(content).toContain(':global([data-theme="light"]) .logo-dark');
    });
  });

  describe('3. Header principal (components/public/Header.astro)', () => {
    const content = readSource('components/public/Header.astro');

    it('retira el texto redundante "ZAVEN" (.brand-wordmark) del Header principal', () => {
      expect(content).not.toContain('brand-wordmark">ZAVEN');
      expect(content).not.toMatch(/<span[^>]*class="[^"]*brand-wordmark[^"]*"[^>]*>/);
      expect(content).not.toContain('.brand-wordmark');
    });

    it('mantiene el isologo SVG con respaldo CMS sin deformación cuadrada', () => {
      expect(content).toContain("'/assets/isologo-negativo.svg'");
      expect(content).toContain("'/assets/isologo-positivo.svg'");
      expect(content).not.toContain('width="28"');
      expect(content).toContain('width: auto;');
      expect(content).toContain('object-fit: contain;');
    });
  });

  describe('4. Header flotante (components/public/LiquidHeaderCapsule.astro y liquid-header.css)', () => {
    const capsuleContent = readSource('components/public/LiquidHeaderCapsule.astro');
    const cssContent = readSource('styles/components/liquid-header.css');

    it('retira el texto "ZAVEN" del estado normal y del SVG compacto', () => {
      expect(capsuleContent).not.toContain('brand-wordmark">ZAVEN');
      expect(capsuleContent).not.toMatch(/<span[^>]*class="[^"]*brand-wordmark[^"]*"[^>]*>/);
      expect(capsuleContent).not.toContain('>ZAVEN</text>');
      expect(capsuleContent).not.toContain('.brand-wordmark');
      expect(cssContent).not.toContain('.brand-wordmark');
    });

    it('reemplaza el isologo del estado compacto (orbe) por ZEZ_LOGO_DARK.png y ZEZ_LOGO_LIGHT.png', () => {
      expect(capsuleContent).toContain('src="/assets/ZEZ_LOGO_DARK.png"');
      expect(capsuleContent).toContain('src="/assets/ZEZ_LOGO_LIGHT.png"');
      expect(capsuleContent).toContain('orb-logo-dark');
      expect(capsuleContent).toContain('orb-logo-light');
      expect(capsuleContent).toContain('width="536"');
      expect(capsuleContent).toContain('height="332"');
      expect(capsuleContent).toContain('aspect-ratio: 536 / 332');
      expect(capsuleContent).toContain('object-fit: contain');
    });

    it('cambia dinámicamente los isologos del estado compacto entre Light Mode y Dark Mode', () => {
      expect(capsuleContent).toContain(":global(.liquid-capsule-container[data-theme='light']) .orb-logo-dark");
      expect(capsuleContent).toContain(":global(.liquid-capsule-container[data-theme='light']) .orb-logo-light");
      expect(capsuleContent).toContain(":global(.liquid-capsule-container[data-theme='dark']) .orb-logo-dark");
      expect(capsuleContent).toContain(":global(.liquid-capsule-container[data-theme='dark']) .orb-logo-light");
    });

    it('evita deformación durante la transición entre estado normal y compacto', () => {
      expect(capsuleContent).not.toContain('width="24"');
      expect(capsuleContent).toContain('width: auto;');
      expect(cssContent).not.toMatch(/\.is-orb\s+\.brand-isologo\s*\{[^}]*width:\s*0/);
    });
  });

  describe('5. Footer (components/public/Footer.astro)', () => {
    const content = readSource('components/public/Footer.astro');

    it('retira el texto "ZAVEN" junto al isologo (.brand-text) y conserva el aviso de copyright', () => {
      expect(content).not.toContain('brand-text">ZAVEN');
      expect(content).not.toMatch(/<span[^>]*class="[^"]*brand-text[^"]*"[^>]*>/);
      expect(content).not.toContain('.brand-text');
      expect(content).toContain('class="copyright-text"');
      expect(content).toContain('Todos los derechos reservados');
    });

    it('mantiene el isologo SVG con respaldo CMS y escalado proporcional sin deformación cuadrada', () => {
      expect(content).toContain("'/assets/isologo-negativo.svg'");
      expect(content).toContain("'/assets/isologo-positivo.svg'");
      expect(content).not.toContain('width="32"');
      expect(content).toContain('width: auto;');
      expect(content).toContain('object-fit: contain;');
    });
  });
});
