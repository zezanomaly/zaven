/**
 * Pruebas unitarias y fuzzing basado en propiedades (fast-check) para el parser
 * y renderizador seguro de gramática cerrada anti-XSS/mXSS/ReDoS/DOM-Clobbering
 * (034-storefront-pages-cms · FR-012 / Constitución ZAVEN Principios II y IV).
 *
 * @vitest-environment jsdom
 */
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import {
  formatLegalDateEs,
  parseSafeRichText,
  renderSafeRichTextToFragment,
  renderSafeRichTextToHtml,
  RESERVED_ANCHOR_IDS,
  validateAnchorId,
  validateSafeLinkDestination,
} from './safe-rich-text';

const FAST_CHECK_RUNS = process.env.CI ? 10000 : 2000;

describe('safe-rich-text — Gramática cerrada y utilidades deterministas', () => {
  it('parsea **negrita** en modo bold_only y mantiene enlaces/código como texto plano', () => {
    const input = 'Algodón de **240 gramos** con `codigo` y [link](https://zez-anomaly.com)';
    const tokens = parseSafeRichText(input, 'bold_only');
    expect(tokens.filter((t) => t.type === 'bold')).toEqual([
      { type: 'bold', text: '240 gramos' },
    ]);
    expect(tokens.some((t) => t.type === 'code' || t.type === 'link')).toBe(false);
  });

  it('parsea **negrita**, `código` y [texto](destino) en modo legal', () => {
    const input =
      'Con **Ley 1581**, `anonymize_ip: true`, [privacidad@zaven.co](mailto:privacidad@zaven.co), ' +
      '[Retracto](#retracto), [Catálogo](/colecciones) y [SIC](https://www.sic.gov.co).';
    const fragment = renderSafeRichTextToFragment(input, 'legal');
    const container = document.createElement('p');
    container.appendChild(fragment);

    expect(container.querySelector('strong')?.textContent).toBe('Ley 1581');
    expect(container.querySelector('code')?.textContent).toBe('anonymize_ip: true');

    const links = Array.from(container.querySelectorAll('a'));
    expect(links).toHaveLength(4);
    expect(links[0].getAttribute('href')).toBe('mailto:privacidad@zaven.co');
    expect(links[0].getAttribute('target')).toBeNull();
    expect(links[1].getAttribute('href')).toBe('#retracto');
    expect(links[2].getAttribute('href')).toBe('/colecciones');
    expect(links[3].getAttribute('href')).toBe('https://www.sic.gov.co');
    expect(links[3].getAttribute('target')).toBe('_blank');
    expect(links[3].getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('degrada enlaces con protocolos prohibidos a texto literal inofensivo (defensa en profundidad)', () => {
    const hostile = [
      '[clic](javascript:alert(1))',
      '[clic](JaVaScRiPt:alert(1))',
      '[clic](data:text/html,<script>alert(1)</script>)',
      '[clic](vbscript:msgbox(1))',
      '[clic](http://inseguro.com)',
      '[clic](//evil.example.com)',
    ];
    for (const payload of hostile) {
      const frag = renderSafeRichTextToFragment(payload, 'legal');
      const div = document.createElement('div');
      div.appendChild(frag);
      expect(div.querySelector('a')).toBeNull();
      expect(div.textContent).toBe(payload);

      const html = renderSafeRichTextToHtml(payload, 'legal');
      expect(html).not.toContain('<a ');
      expect(html).not.toContain('href=');
    }
  });

  it('neutraliza vectores XSS, mXSS y DOM Clobbering sin crear elementos HTML arbitrarios', () => {
    const vectors = [
      '<script>alert(1)</script>',
      '<img src=x onerror=alert(1)>',
      '<svg/onload=alert(1)>',
      '<math><mtext><img src=x onerror=alert(1)></mtext></math>',
      '<form id="window"><input name="location"></form>',
      '**<img src=x onerror=alert(1)>**',
      '`<script>alert(1)</script>`',
      '[<svg onload=alert(1)>](https://zez-anomaly.com)',
    ];

    for (const vector of vectors) {
      const frag = renderSafeRichTextToFragment(vector, 'legal');
      const host = document.createElement('div');
      host.appendChild(frag);

      const forbidden = host.querySelectorAll(
        'script, img, svg, iframe, object, embed, form, input, math, style, link'
      );
      expect(forbidden.length).toBe(0);

      for (const el of Array.from(host.querySelectorAll('*'))) {
        expect(['STRONG', 'CODE', 'A']).toContain(el.tagName);
        for (const attr of Array.from(el.attributes)) {
          expect(attr.name.startsWith('on')).toBe(false);
          expect(['id', 'name', 'style']).not.toContain(attr.name);
        }
      }

      const ssrHtml = renderSafeRichTextToHtml(vector, 'legal');
      expect(ssrHtml).not.toMatch(/<script\b/i);
      expect(ssrHtml).not.toMatch(/<img\b/i);
      expect(ssrHtml).not.toMatch(/<svg\b/i);
      const parsedSsr = document.createElement('div');
      parsedSsr.innerHTML = ssrHtml;
      expect(
        parsedSsr.querySelectorAll(
          'script, img, svg, iframe, object, embed, form, input, math, style, link'
        ).length
      ).toBe(0);
      for (const el of Array.from(parsedSsr.querySelectorAll('*'))) {
        expect(['STRONG', 'CODE', 'A']).toContain(el.tagName);
        for (const attr of Array.from(el.attributes)) {
          expect(attr.name.startsWith('on')).toBe(false);
        }
      }
    }
  });

  it('mantiene complejidad lineal O(n) sin ReDoS frente a entradas patológicas', () => {
    const pathological = [
      '**'.repeat(5000),
      '`'.repeat(5000),
      '[texto]('.repeat(3000),
      '['.repeat(5000) + '](' + 'a'.repeat(5000),
    ];
    for (const sample of pathological) {
      const start = performance.now();
      const tokens = parseSafeRichText(sample, 'legal');
      const elapsedMs = performance.now() - start;
      expect(tokens.length).toBeGreaterThan(0);
      expect(elapsedMs).toBeLessThan(150);
    }
  });

  it('valida destinos de enlace y lista cerrada de 17 anclas reservadas', () => {
    expect(validateSafeLinkDestination('/colecciones')).toBe(true);
    expect(validateSafeLinkDestination('#retracto')).toBe(true);
    expect(validateSafeLinkDestination('https://zez-anomaly.com/a')).toBe(true);
    expect(validateSafeLinkDestination('mailto:privacidad@zaven.co')).toBe(true);

    expect(validateSafeLinkDestination('//evil.com')).toBe(false);
    expect(validateSafeLinkDestination('http://evil.com')).toBe(false);
    expect(validateSafeLinkDestination('javascript:alert(1)')).toBe(false);
    expect(validateSafeLinkDestination('data:text/html,hi')).toBe(false);
    expect(validateSafeLinkDestination('vbscript:msgbox(1)')).toBe(false);

    expect(validateAnchorId('retracto')).toBe(true);
    expect(validateAnchorId('cuidados')).toBe(true);
    expect(validateAnchorId('envios-2026')).toBe(true);

    expect(validateAnchorId('a')).toBe(false);
    expect(validateAnchorId('-bad')).toBe(false);
    expect(validateAnchorId('bad-')).toBe(false);
    expect(validateAnchorId('bad--id')).toBe(false);
    expect(validateAnchorId('BadCase')).toBe(false);

    for (const reserved of [
      'top',
      'window',
      'document',
      'location',
      'self',
      'parent',
      'frames',
      'history',
      'navigator',
      'main-content',
      'header',
      'footer',
      'constructor',
      'prototype',
      '__proto__',
      'toString',
      'valueOf',
    ]) {
      expect(RESERVED_ANCHOR_IDS.has(reserved.toLowerCase())).toBe(true);
      expect(validateAnchorId(reserved)).toBe(false);
    }
  });

  it('formatea fechas ISO YYYY-MM-DD en español de forma determinista sin desfase horario', () => {
    expect(formatLegalDateEs('2026-10-30')).toBe('30 de octubre de 2026');
    expect(formatLegalDateEs('2026-01-01')).toBe('1 de enero de 2026');
    expect(formatLegalDateEs('2025-12-31')).toBe('31 de diciembre de 2025');
    expect(formatLegalDateEs('2026-02-30')).toBe('2026-02-30');
  });

  it(`fuzzing fast-check (${FAST_CHECK_RUNS} corridas): inmunidad total XSS, mXSS, Prototype Pollution y DOM Clobbering`, () => {
    const allowedTags = new Set(['STRONG', 'CODE', 'A']);
    const allowedAttrs = new Set(['href', 'target', 'rel']);

    fc.assert(
      fc.property(
        fc.string({ maxLength: 240 }),
        fc.constantFrom<'plain' | 'bold_only' | 'legal'>('plain', 'bold_only', 'legal'),
        (raw, mode) => {
          const frag = renderSafeRichTextToFragment(raw, mode);
          const root = document.createElement('div');
          root.appendChild(frag);

          for (const el of Array.from(root.querySelectorAll('*'))) {
            if (!allowedTags.has(el.tagName)) return false;
            for (const attr of Array.from(el.attributes)) {
              if (!allowedAttrs.has(attr.name)) return false;
            }
            if (el.tagName === 'A') {
              const href = el.getAttribute('href') ?? '';
              if (!validateSafeLinkDestination(href)) return false;
              if (href.startsWith('https://')) {
                if (el.getAttribute('target') !== '_blank') return false;
                if (el.getAttribute('rel') !== 'noopener noreferrer') return false;
              }
            }
          }

          // Ninguna contaminación de prototipo
          if (({} as Record<string, unknown>).polluted !== undefined) return false;
          return true;
        }
      ),
      { numRuns: FAST_CHECK_RUNS }
    );
  });
});
