import { describe, it, expect, beforeEach, vi } from 'vitest';
import { calculateTooltipPosition, showTooltip, hideTooltip } from './tooltip';

describe('Tooltip Utility (US6 / FR-023)', () => {
  describe('calculateTooltipPosition', () => {
    it('ubica el tooltip centrado arriba si hay espacio suficiente', () => {
      const triggerRect = {
        top: 200,
        bottom: 240,
        left: 100,
        right: 200,
        width: 100,
        height: 40,
      } as DOMRect;

      const tooltipRect = {
        width: 120,
        height: 30,
      } as DOMRect;

      const viewport = { width: 1024, height: 768 };

      const pos = calculateTooltipPosition(triggerRect, tooltipRect, viewport);
      expect(pos.placement).toBe('top');
      // trigger.top (200) - tooltip.height (30) - gap (8) = 162
      expect(pos.top).toBe(162);
      // trigger.left (100) + trigger.width/2 (50) - tooltip.width/2 (60) = 90
      expect(pos.left).toBe(90);
    });

    it('conmuta a la parte inferior si está muy cerca del borde superior (<40px)', () => {
      const triggerRect = {
        top: 20,
        bottom: 60,
        left: 100,
        right: 200,
        width: 100,
        height: 40,
      } as DOMRect;

      const tooltipRect = {
        width: 120,
        height: 30,
      } as DOMRect;

      const viewport = { width: 1024, height: 768 };

      const pos = calculateTooltipPosition(triggerRect, tooltipRect, viewport);
      expect(pos.placement).toBe('bottom');
      // trigger.bottom (60) + gap (8) = 68
      expect(pos.top).toBe(68);
    });

    it('evita desbordamiento por la derecha ajustándose con margen de 12px', () => {
      const triggerRect = {
        top: 200,
        bottom: 240,
        left: 950,
        right: 1010,
        width: 60,
        height: 40,
      } as DOMRect;

      const tooltipRect = {
        width: 150,
        height: 30,
      } as DOMRect;

      const viewport = { width: 1000, height: 768 };

      const pos = calculateTooltipPosition(triggerRect, tooltipRect, viewport);
      // viewport.width (1000) - 12 - tooltip.width (150) = 838
      expect(pos.left).toBeLessThanOrEqual(838);
    });

    it('evita desbordamiento por la izquierda ajustándose con margen de 12px', () => {
      const triggerRect = {
        top: 200,
        bottom: 240,
        left: 10,
        right: 50,
        width: 40,
        height: 40,
      } as DOMRect;

      const tooltipRect = {
        width: 120,
        height: 30,
      } as DOMRect;

      const viewport = { width: 1000, height: 768 };

      const pos = calculateTooltipPosition(triggerRect, tooltipRect, viewport);
      expect(pos.left).toBeGreaterThanOrEqual(12);
    });
  });

  describe('DOM y Accesibilidad', () => {
    let mockElement: any;
    let appendedTooltip: any = null;

    beforeEach(() => {
      appendedTooltip = null;

      mockElement = {
        getAttribute: vi.fn((attr: string) => {
          if (attr === 'data-tooltip') return 'Ayuda interactiva';
          return null;
        }),
        setAttribute: vi.fn(),
        removeAttribute: vi.fn(),
        hasAttribute: vi.fn(),
        getBoundingClientRect: vi.fn(() => ({
          top: 100,
          bottom: 140,
          left: 100,
          right: 200,
          width: 100,
          height: 40,
        })),
      };

      const docMock = {
        createElement: vi.fn((_tag: string) => {
          const el = {
            id: '',
            className: '',
            textContent: '',
            style: {},
            offsetWidth: 120,
            offsetHeight: 30,
            setAttribute: vi.fn((k: string, v: string) => {
              (el as any)[k] = v;
            }),
            remove: vi.fn(() => {
              appendedTooltip = null;
            }),
          };
          return el;
        }),
        body: {
          appendChild: vi.fn((node: any) => {
            appendedTooltip = node;
          }),
        },
      };

      Object.defineProperty(globalThis, 'document', {
        value: docMock,
        writable: true,
        configurable: true,
      });

      Object.defineProperty(globalThis, 'window', {
        value: {
          innerWidth: 1024,
          innerHeight: 768,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        },
        writable: true,
        configurable: true,
      });
    });

    it('genera elemento con role="tooltip" y asocia aria-describedby', () => {
      showTooltip(mockElement as any);
      expect(appendedTooltip).not.toBeNull();
      expect(appendedTooltip.textContent).toBe('Ayuda interactiva');
      expect(mockElement.setAttribute).toHaveBeenCalledWith('aria-describedby', appendedTooltip.id);

      hideTooltip();
      expect(appendedTooltip).toBeNull();
      expect(mockElement.removeAttribute).toHaveBeenCalledWith('aria-describedby');
    });
  });
});
