// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  UPCOMING_FALLBACK_IMAGE,
  renderUpcomingCardHtml,
  resolveCollectionCoverUrl,
  syncUpcomingSection,
} from './upcoming';
import { publicApi } from '../../lib/public-api';
import type { CollectionOut } from '../../types/storefront';

describe('Storefront upcoming collections hydration', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <section id="upcoming-section" class="upcoming-section" hidden>
        <div id="upcoming-cards-stack" class="upcoming-cards-stack"></div>
      </section>
    `;
    vi.restoreAllMocks();
  });

  it('resolveCollectionCoverUrl prioriza URL real, filtra placeholder zaven_cloudinary y cae al fallback institucional', () => {
    expect(
      resolveCollectionCoverUrl({
        cover_public_url: 'https://res.cloudinary.com/zavenprod/image/upload/f_auto,q_auto/zaven/piece.webp',
        cover_storage_key: 'zaven/piece.webp',
      }),
    ).toBe('https://res.cloudinary.com/zavenprod/image/upload/f_auto,q_auto/zaven/piece.webp');

    expect(
      resolveCollectionCoverUrl({
        cover_public_url: 'https://res.cloudinary.com/zaven_cloudinary/image/upload/f_auto,q_auto/zaven/piece.webp',
        cover_storage_key: 'zaven/piece.webp',
      }),
    ).toBe(UPCOMING_FALLBACK_IMAGE);

    expect(
      resolveCollectionCoverUrl({
        cover_public_url: null,
        cover_storage_key: null,
      }),
    ).toBe(UPCOMING_FALLBACK_IMAGE);
  });

  it('renderUpcomingCardHtml escapa HTML/XSS y renderiza imagen, fecha y formulario Ley 1581', () => {
    const html = renderUpcomingCardHtml({
      slug: 'anomaly-graphics',
      name: 'ANOMALY <script>alert(1)</script>',
      description: 'Descripción "editorial" & trazos',
      launch_at: '2026-12-10T12:00:00Z',
      launch_phase: 'upcoming',
      cover_public_url: 'https://api.zez-anomaly.com/media/zaven/anomaly.webp',
      cover_alt_text: 'Camiseta Anubis Guardian',
    });

    expect(html).toContain('https://api.zez-anomaly.com/media/zaven/anomaly.webp');
    expect(html).toContain('alt="Camiseta Anubis Guardian"');
    expect(html).toContain('ANOMALY &lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('Lanzamiento estimado:');
    expect(html).toContain('data-collection="anomaly-graphics"');
    expect(html).toContain('name="consent"');
  });

  it('syncUpcomingSection hidrata tarjetas próximas con su portada real y oculta la sección cuando no hay upcoming', async () => {
    const registerSpy = vi
      .spyOn(publicApi, 'registerLead')
      .mockResolvedValue({ status: 'received', message: 'ok' });

    const collections: CollectionOut[] = [
      {
        slug: 'drop-live',
        name: 'Drop Live',
        description: 'Ya en vivo',
        launch_at: '2026-10-01T00:00:00Z',
        launch_phase: 'live',
        cover_public_url: 'https://api.zez-anomaly.com/media/zaven/live.webp',
      },
      {
        slug: 'ilustracion-ornamental',
        name: 'ANOMALY GRAPHICS',
        description: 'Ilustración ornamental en blanco y negro.',
        launch_at: '2026-12-10T01:20:00Z',
        launch_phase: 'upcoming',
        cover_public_url: 'https://api.zez-anomaly.com/media/zaven/anubis.webp',
        cover_alt_text: 'Portada ANOMALY GRAPHICS',
      },
    ];

    syncUpcomingSection(collections, document);

    const section = document.getElementById('upcoming-section') as HTMLElement;
    const stack = document.getElementById('upcoming-cards-stack') as HTMLElement;
    expect(section.hidden).toBe(false);

    const cards = stack.querySelectorAll('.upcoming-card');
    expect(cards.length).toBe(1);
    const img = cards[0].querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('https://api.zez-anomaly.com/media/zaven/anubis.webp');

    // Enlace idempotente del formulario
    syncUpcomingSection(collections, document);
    const form = stack.querySelector('.upcoming-lead-form') as HTMLFormElement;
    const emailInput = form.querySelector('input[name="email"]') as HTMLInputElement;
    const consentInput = form.querySelector('input[name="consent"]') as HTMLInputElement;
    emailInput.value = 'test@zaven.co';
    consentInput.checked = true;

    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await Promise.resolve();
    await Promise.resolve();

    expect(registerSpy).toHaveBeenCalledTimes(1);
    expect(registerSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'test@zaven.co',
        purpose: 'launch_notification',
        collection_slug: 'ilustracion-ornamental',
        consent: true,
        source: 'upcoming_card',
      }),
    );

    // Cuando todas pasan a live o dejan de existir upcoming, la sección se oculta
    syncUpcomingSection([collections[0]], document);
    expect(section.hidden).toBe(true);
    expect(stack.innerHTML).toBe('');
  });
});
