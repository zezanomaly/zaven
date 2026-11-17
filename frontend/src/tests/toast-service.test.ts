import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { showToast, clearAllToasts } from '../lib/toast';

describe('Toast Notification Service (US1 / FR-002, SC-005)', () => {
  let createdElements: any[] = [];
  let toastContainer: any = null;
  let originalDocument: any;

  beforeEach(() => {
    vi.useFakeTimers();
    createdElements = [];
    toastContainer = null;
    originalDocument = (globalThis as any).document;

    const mockBody = {
      appendChild: vi.fn((el: any) => {
        createdElements.push(el);
        if (el.id === 'toast-container') {
          toastContainer = el;
        }
        return el;
      }),
    };

    const docMock = {
      body: mockBody,
      getElementById: vi.fn((id: string) => {
        if (id === 'toast-container') return toastContainer;
        return null;
      }),
      createElement: vi.fn((tag: string) => {
        const el: any = {
          tagName: tag.toUpperCase(),
          id: '',
          className: '',
          style: {},
          attributes: {} as Record<string, string>,
          children: [] as any[],
          setAttribute: vi.fn((name: string, val: string) => {
            el.attributes[name] = val;
          }),
          getAttribute: vi.fn((name: string) => el.attributes[name] || null),
          appendChild: vi.fn((child: any) => {
            child.parentNode = el;
            el.children.push(child);
            return child;
          }),
          removeChild: vi.fn((child: any) => {
            const idx = el.children.indexOf(child);
            if (idx > -1) el.children.splice(idx, 1);
            child.parentNode = null;
            return child;
          }),
          querySelector: vi.fn((selector: string) => {
            if (selector === '.toast-close') {
              return el._closeBtn || null;
            }
            if (selector === '.toast-message') {
              return { textContent: '' };
            }
            return null;
          }),
          addEventListener: vi.fn((event: string, handler: Function) => {
            el._listeners = el._listeners || {};
            el._listeners[event] = handler;
          }),
          classList: {
            contains: vi.fn((cls: string) => el.className.includes(cls)),
            add: vi.fn((cls: string) => {
              el.className += ` ${cls}`;
            }),
            remove: vi.fn((cls: string) => {
              el.className = el.className.replace(cls, '').trim();
            }),
          },
          get innerHTML() {
            return el._innerHTML || '';
          },
          set innerHTML(val: string) {
            el._innerHTML = val;
            if (val.includes('toast-close')) {
              el._closeBtn = {
                addEventListener: vi.fn((_event: string, handler: Function) => {
                  el._closeBtnHandler = handler;
                }),
                click: () => {
                  if (el._closeBtnHandler) el._closeBtnHandler();
                },
              };
            }
          },
        };
        return el;
      }),
    };

    Object.defineProperty(globalThis, 'document', {
      value: docMock,
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    clearAllToasts();
    if (originalDocument !== undefined) {
      Object.defineProperty(globalThis, 'document', {
        value: originalDocument,
        writable: true,
        configurable: true,
      });
    } else {
      delete (globalThis as any).document;
    }
  });

  it('crea automáticamente el contenedor #toast-container con atributos WCAG si no existe', () => {
    showToast('Operación exitosa', 'success');
    expect(toastContainer).not.toBeNull();
    expect(toastContainer.id).toBe('toast-container');
    expect(toastContainer.getAttribute('role')).toBe('status');
    expect(toastContainer.getAttribute('aria-live')).toBe('polite');
  });

  it('renderiza la alerta con clases semánticas y mensaje sanitizado', () => {
    showToast('<b>Alerta</b> guardada', 'warning');
    expect(toastContainer.children.length).toBe(1);
    const toastItem = toastContainer.children[0];
    expect(toastItem.className).toContain('alert-warning');
    expect(toastItem.innerHTML).toContain('&lt;b&gt;Alerta&lt;/b&gt; guardada');
  });

  it('soporta sobrecarga booleana de error para compatibilidad con código legado', () => {
    showToast('Fallo crítico', true);
    expect(toastContainer.children.length).toBe(1);
    const toastItem = toastContainer.children[0];
    expect(toastItem.className).toContain('alert-error');
  });

  it('remueve el nodo DOM tras completar la duración especificada', () => {
    showToast('Mensaje temporal', 'info', { durationMs: 2000 });
    expect(toastContainer.children.length).toBe(1);

    vi.advanceTimersByTime(2010);
    expect(toastContainer.children.length).toBe(0);
  });

  it('permite descarte manual anticipado haciendo clic en el botón de cerrar', () => {
    showToast('Cerrar manualmente', 'success');
    expect(toastContainer.children.length).toBe(1);
    const toastItem = toastContainer.children[0];

    toastItem._closeBtn.click();
    vi.advanceTimersByTime(10);
    expect(toastContainer.children.length).toBe(0);
  });

  it('clearAllToasts limpia todas las alertas y cancela los temporizadores activos', () => {
    showToast('Toast 1', 'info');
    showToast('Toast 2', 'warning');
    expect(toastContainer.children.length).toBe(2);

    clearAllToasts();
    expect(toastContainer.innerHTML).toBe('');
  });
});
