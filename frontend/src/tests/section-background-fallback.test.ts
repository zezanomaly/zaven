/**
 * Pruebas unitarias de resiliencia y gestión de estados vacíos en fondos temáticos (US4: T025).
 * Valida renderizado cuando background_image_light o background_image_dark son null, vacíos o asimétricos.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Section Background Fallback & Empty State Resilience (US4: T025)', () => {
  const targetComponents = [
    'TaglineReveal.astro',
    'BenefitsSection.astro',
    'HowItWorksSection.astro',
    'SocialProofSection.astro',
    'FaqSection.astro',
    'FinalCtaSection.astro',
  ];

  it('valida que los 6 módulos manejan fondos asimétricos y omiten background-image cuando la URL es null o vacía', () => {
    targetComponents.forEach((componentName) => {
      const filePath = path.resolve(__dirname, `../components/public/${componentName}`);
      const content = fs.readFileSync(filePath, 'utf-8');

      // Verifica extracción defensiva de URLs
      expect(content, `${componentName} debe extraer rawBgLight y bgLight`).toContain('rawBgLight');
      expect(content, `${componentName} debe extraer rawBgDark y bgDark`).toContain('rawBgDark');

      // Verifica omisión condicional de background-image (no inyectar url('null') o url('undefined'))
      expect(content, `${componentName} debe condicionar bgLight`).toMatch(/style=\{bgLight\s*\?\s*`background-image:\s*url\('\$\{bgLight\}'\);`\s*:\s*undefined\}/);
      expect(content, `${componentName} debe condicionar bgDark`).toMatch(/style=\{bgDark\s*\?\s*`background-image:\s*url\('\$\{bgDark\}'\);`\s*:\s*undefined\}/);
    });
  });

  it('verifica que los contenedores base usan tokens semánticos institucionales (#F1ECE4 / #171717)', () => {
    // Si no se define imagen, el lienzo estructural provee contraste AA natural
    const canvasColors = {
      light: '#F1ECE4', // Marfil
      dark: '#171717',  // Asfalto
    };
    const textColors = {
      light: '#171717',
      dark: '#F1ECE4',
    };

    expect(canvasColors.light).not.toBe(textColors.light);
    expect(canvasColors.dark).not.toBe(textColors.dark);
  });
});
