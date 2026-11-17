// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  dispatchTelemetryEvent,
  trackHeroCtaClick,
  trackScrollDepth,
  resetScrollMilestones,
} from '../scripts/cinematic-scroll/telemetry';

describe('Feature 027 - User Story 6: Telemetría Asíncrona No Bloqueante (FR-022, FR-032)', () => {
  beforeEach(() => {
    resetScrollMilestones();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('despacha eventos vía navigator.sendBeacon preferentemente sin bloquear hilo principal', () => {
    const sendBeaconMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'sendBeacon', {
      value: sendBeaconMock,
      configurable: true,
      writable: true,
    });

    dispatchTelemetryEvent({
      event: 'cta_click',
      cta_text: 'EXPLORAR PIEZAS',
      cta_target: '#drop-activo',
      section: 'hero',
      timestamp: '2026-11-10T21:00:00.000Z',
    });

    expect(sendBeaconMock).toHaveBeenCalledTimes(1);
    const [url, blob] = sendBeaconMock.mock.calls[0];
    expect(url).toBe('/api/v1/telemetry');
    expect(blob).toBeInstanceOf(Blob);
  });

  it('recurre a fetch con keepalive cuando sendBeacon no está disponible o retorna false', async () => {
    Object.defineProperty(navigator, 'sendBeacon', {
      value: vi.fn().mockReturnValue(false),
      configurable: true,
      writable: true,
    });

    const fetchMock = vi.fn().mockResolvedValue(new Response());
    global.fetch = fetchMock;

    dispatchTelemetryEvent({
      event: 'cta_click',
      cta_text: 'EXPLORAR PIEZAS',
      cta_target: '#drop-activo',
      section: 'hero',
      timestamp: '2026-11-10T21:00:00.000Z',
    });

    // Esperar la resolución diferida en timeout/requestIdleCallback
    await new Promise((r) => setTimeout(r, 10));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/telemetry');
    expect(options.keepalive).toBe(true);
    expect(options.method).toBe('POST');
  });

  it('registra correctamente el clic del CTA del Hero con el esquema contractual (FR-022)', () => {
    const sendBeaconMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'sendBeacon', {
      value: sendBeaconMock,
      configurable: true,
      writable: true,
    });

    trackHeroCtaClick();

    expect(sendBeaconMock).toHaveBeenCalledTimes(1);
    expect(sendBeaconMock.mock.calls[0][0]).toBe('/api/v1/telemetry');
  });

  it('despacha hitos de scroll_depth (25%, 50%, 75%, 100%) exactamente una sola vez', () => {
    const sendBeaconMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'sendBeacon', {
      value: sendBeaconMock,
      configurable: true,
      writable: true,
    });

    const docHeight = 5000;
    const winHeight = 1000;
    // Distancia scrolleable = 4000px

    // 1. Scroll a 1000px (25%) -> dispara milestone 25%
    trackScrollDepth(1000, docHeight, winHeight);
    expect(sendBeaconMock).toHaveBeenCalledTimes(1);

    // 2. Scroll repetido a 1000px -> no vuelve a disparar 25%
    trackScrollDepth(1000, docHeight, winHeight);
    expect(sendBeaconMock).toHaveBeenCalledTimes(1);

    // 3. Scroll a 2000px (50%) -> dispara milestone 50%
    trackScrollDepth(2000, docHeight, winHeight);
    expect(sendBeaconMock).toHaveBeenCalledTimes(2);

    // 4. Scroll a 3000px (75%) -> dispara milestone 75%
    trackScrollDepth(3000, docHeight, winHeight);
    expect(sendBeaconMock).toHaveBeenCalledTimes(3);

    // 5. Scroll a 4000px (100%) -> dispara milestone 100%
    trackScrollDepth(4000, docHeight, winHeight);
    expect(sendBeaconMock).toHaveBeenCalledTimes(4);

    // 6. Resetear hitos y volver a llamar -> vuelve a registrar
    resetScrollMilestones();
    trackScrollDepth(4000, docHeight, winHeight);
    // Dispara todos los hitos (25, 50, 75, 100)
    expect(sendBeaconMock).toHaveBeenCalledTimes(8);
  });
});
