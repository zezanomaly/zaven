/**
 * Suite de pruebas unitarias y de integración para la Drop Gallery Inmersiva 3D.
 * Cobertura de requerimientos FR-001 a FR-020 y criterios de éxito SC-001 a SC-008.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  selectRepresentativeItem,
  getGallerySessionState,
  saveGallerySessionState,
  hasValidImage,
  isRealMediaUrl,
  resolveProductImageUrl,
  STORAGE_KEY_GALLERY_SELECTION,
} from '../scripts/drop-gallery/state';
import {
  hydrateDropGalleryCollections,
  syncDropGalleryMarkersDom,
} from '../scripts/drop-gallery';
import { publicApi } from '../lib/public-api';
import {
  isWebGLSupported,
  WebGLRendererSingleton,
  checkPrefersReducedMotion,
  DropGalleryEngine,
} from '../scripts/drop-gallery/engine';
import {
  calculateScrollProgress,
  calculateCameraZFromProgress,
  MarkersController,
  pushTelemetryEvent,
  trackHangerClick,
  trackCollectionFocus,
  trackDrawerOpen,
  trackDrawerClose,
  isUvHitOnAlphaMask,
} from '../scripts/drop-gallery/interaction';
import { activate2DFallback } from '../scripts/drop-gallery/fallback';
import * as THREE from 'three';
import {
  calculateHangerPosition,
  STAGE_CONFIG,
  buildRoomStructure,
  createCollectionItem,
  makeGarmentGeometry,
  makeHangerHookGeometry,
  HANGER_ATTACH,
  ROOM_FRONT,
  RAIL_Y,
  CAM_Y,
} from '../scripts/drop-gallery/aisle';
import {
  calculateAspectFitDimensions,
  optimizeCloudinaryUrl,
  createNeutralBackupMaterial,
  cleanGarmentImageData,
  extractVisibleBoundingBox,
  buildAlphaMaskFromRgba,
  createNeutralSilhouetteDataUri,
  processCollectionGarment,
} from '../scripts/drop-gallery/textures';
import { DropGalleryDrawer, buildCollectionFilterUrl } from '../scripts/drop-gallery/drawer';
import fs from 'node:fs';
import path from 'node:path';

// Mock de WebGLRenderer de Three.js para entornos de prueba headless (Node/Vitest)
vi.mock('three', async (importOriginal) => {
  const actual = await importOriginal<typeof import('three')>();
  class MockWebGLRenderer {
    domElement: any;
    setPixelRatio = vi.fn();
    setSize = vi.fn();
    render = vi.fn();
    dispose = vi.fn();
    outputColorSpace = '';
    toneMapping = 0;
    toneMappingExposure = 1;

    constructor() {
      const parent: any = null;
      this.domElement = {
        parentElement: parent,
        style: {},
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        setAttribute: vi.fn(),
      };
    }
  }

  return {
    ...actual,
    WebGLRenderer: MockWebGLRenderer as any,
  };
});

// Emulación de Storage en memoria
class MockStorage implements Storage {
  private store: Record<string, string> = {};
  get length() { return Object.keys(this.store).length; }
  key(i: number) { return Object.keys(this.store)[i] ?? null; }
  getItem(k: string) { return this.store[k] ?? null; }
  setItem(k: string, v: string) { this.store[k] = v.toString(); }
  removeItem(k: string) { delete this.store[k]; }
  clear() { this.store = {}; }
}

const mockStorageInstance = new MockStorage();
if (typeof globalThis.sessionStorage === 'undefined') {
  (globalThis as any).sessionStorage = mockStorageInstance;
}
if (typeof globalThis.requestAnimationFrame === 'undefined') {
  (globalThis as any).requestAnimationFrame = (fn: any) => setTimeout(fn, 16);
  (globalThis as any).cancelAnimationFrame = (id: any) => clearTimeout(id);
}
if (typeof globalThis.window === 'undefined') {
  (globalThis as any).window = {
    sessionStorage: mockStorageInstance,
    devicePixelRatio: 2.0,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    requestAnimationFrame: (fn: any) => setTimeout(fn, 16),
    cancelAnimationFrame: (id: any) => clearTimeout(id),
  };
}

let mockWebGLAvailable = true;

// Mock de DOM Element y Document
function createMockElement(tag: string = 'div'): any {
  const children: any[] = [];
  const classes = new Set<string>();
  const classList = {
    add: vi.fn((c: string) => classes.add(c)),
    remove: vi.fn((c: string) => classes.delete(c)),
    contains: vi.fn((c: string) => classes.has(c)),
    toggle: vi.fn((c: string, force?: boolean) => {
      if (force === undefined) {
        if (classes.has(c)) {
          classes.delete(c);
          return false;
        }
        classes.add(c);
        return true;
      }
      if (force) classes.add(c);
      else classes.delete(c);
      return force;
    }),
  };

  const elem: any = {
    tagName: tag.toUpperCase(),
    children,
    parentElement: null,
    style: {},
    classList,
    appendChild: vi.fn((child: any) => {
      child.parentElement = elem;
      children.push(child);
      return child;
    }),
    removeChild: vi.fn((child: any) => {
      child.parentElement = null;
      const idx = children.indexOf(child);
      if (idx !== -1) children.splice(idx, 1);
      return child;
    }),
    getContext: vi.fn((type: string) => {
      if (mockWebGLAvailable && (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl')) {
        return {
          getParameter: vi.fn().mockReturnValue(16),
          getExtension: vi.fn().mockReturnValue({}),
        };
      }
      return null;
    }),
    setAttribute: vi.fn(),
    getAttribute: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    focus: vi.fn(),
  };

  return elem;
}

if (typeof globalThis.document === 'undefined') {
  (globalThis as any).document = {
    createElement: vi.fn((tag: string) => createMockElement(tag)),
    getElementById: vi.fn((_id: string) => createMockElement('div')),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    body: createMockElement('body'),
  };
} else {
  const originalCreate = globalThis.document.createElement;
  globalThis.document.createElement = vi.fn((tag: string) => {
    if (tag === 'canvas') {
      return createMockElement('canvas');
    }
    return originalCreate ? originalCreate.call(globalThis.document, tag) : createMockElement(tag);
  }) as any;
  if (!globalThis.document.getElementById) {
    (globalThis.document as any).getElementById = vi.fn((_id: string) => createMockElement('div'));
  }
}

// Helper de mock para IntersectionObserver
export function setupIntersectionObserverMock() {
  class MockIntersectionObserver {
    callback: IntersectionObserverCallback;
    elements: Set<Element> = new Set();

    constructor(callback: IntersectionObserverCallback, _options?: IntersectionObserverInit) {
      this.callback = callback;
    }

    observe(element: Element) {
      this.elements.add(element);
    }

    unobserve(element: Element) {
      this.elements.delete(element);
    }

    disconnect() {
      this.elements.clear();
    }

    trigger(entries: Partial<IntersectionObserverEntry>[]) {
      this.callback(entries as IntersectionObserverEntry[], this as any);
    }
  }

  const originalIO = (globalThis as any).IntersectionObserver;
  (globalThis as any).IntersectionObserver = MockIntersectionObserver;

  return () => {
    (globalThis as any).IntersectionObserver = originalIO;
  };
}

describe('Drop Gallery - Foundational Tests (T004 - T006)', () => {
  let restoreIO: () => void;

  beforeEach(() => {
    mockWebGLAvailable = true;
    restoreIO = setupIntersectionObserverMock();
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    restoreIO();
    sessionStorage.clear();
    WebGLRendererSingleton.dispose();
  });

  describe('Detector de Capacidades WebGL & Singleton (T005)', () => {
    it('detecta soporte WebGL correctamente cuando el contexto está disponible', () => {
      mockWebGLAvailable = true;
      expect(isWebGLSupported()).toBe(true);
    });

    it('detecta ausencia de WebGL cuando getContext retorna null', () => {
      mockWebGLAvailable = false;
      expect(isWebGLSupported()).toBe(false);
    });

    it('mantiene una única instancia activa de WebGLRenderer (Singleton) evitando Too many active WebGL contexts', () => {
      const container1 = createMockElement('div');
      const container2 = createMockElement('div');

      const renderer1 = WebGLRendererSingleton.getInstance(container1);
      const renderer2 = WebGLRendererSingleton.getInstance(container2);

      expect(renderer1).toBe(renderer2);
      WebGLRendererSingleton.dispose();
    });
  });

  describe('Almacén de Estado y Persistencia Determinista (T006 / FR-003, FR-004, FR-005)', () => {
    const mockProducts = [
      { slug: 'camiseta-totem', name: 'Camiseta Tótem', cover_url: 'https://res.cloudinary.com/zaven/totem.jpg' },
      { slug: 'camiseta-metamorfosis', name: 'Camiseta Metamorfosis', cover_url: 'https://res.cloudinary.com/zaven/meta.jpg' },
      { slug: 'camiseta-vortice', name: 'Camiseta Vórtice', cover_url: 'https://res.cloudinary.com/zaven/vortice.jpg' },
    ];

    it('selecciona una prenda aleatoria de la colección y la fija en sessionStorage', () => {
      const selected = selectRepresentativeItem('drop-inaugural', mockProducts as any);
      expect(selected).toBeDefined();
      expect(mockProducts.some(p => p.slug === selected?.slug)).toBe(true);

      expect(STORAGE_KEY_GALLERY_SELECTION).toBe('zaven:drop_gallery_selection');
      const stored = getGallerySessionState();
      expect(stored.selections['drop-inaugural']).toBe(selected?.slug);
    });

    it('mantiene la misma prenda en invocaciones subsiguientes si ya existe en sessionStorage (estabilidad 100%)', () => {
      saveGallerySessionState({
        version: 1,
        timestamp: Date.now(),
        selections: { 'drop-inaugural': 'camiseta-vortice' },
      });

      const selected = selectRepresentativeItem('drop-inaugural', mockProducts as any);
      expect(selected?.slug).toBe('camiseta-vortice');
    });

    it('retorna null controlado si la colección no posee productos con imágenes válidas (FR-007)', () => {
      const invalidProducts = [
        { slug: 'p1', name: 'Sin imagen', cover_url: '' },
        { slug: 'p2', name: 'Nulo', cover_url: null },
      ];
      const selected = selectRepresentativeItem('vacia', invalidProducts as any);
      expect(selected).toBeNull();
    });
  });

  describe('User Story 1 - Recorrido Cinemático del Pasillo 3D (T008 / FR-009, SC-005)', () => {
    it('mapea linealmente el progreso de scroll vertical al avance de cámara en el eje Z (Z = 5.0 a -18.0)', () => {
      // Entrada (inicio del track de scroll)
      expect(calculateCameraZFromProgress(0.0)).toBe(5.0);

      // Mitad del recorrido (progreso 50%)
      expect(calculateCameraZFromProgress(0.5)).toBeCloseTo(-6.5);

      // Final del recorrido (desanclaje al 100%)
      expect(calculateCameraZFromProgress(1.0)).toBe(-18.0);
    });

    it('acota progresos fuera de rango [0.0, 1.0] para evitar saltos o cámaras desorbitadas', () => {
      expect(calculateCameraZFromProgress(-0.5)).toBe(5.0);
      expect(calculateCameraZFromProgress(1.5)).toBe(-18.0);
    });

    it('calcula la posición espacial alternada de perchas con separación longitudinal de 2.15m en Z y rieles en X = ±2.0m', () => {
      // Percha 0 (primera colección: izquierda X = -2.0)
      const p0 = calculateHangerPosition(0);
      expect(p0.x).toBe(-2.0);
      expect(p0.y).toBe(2.25);
      expect(p0.z).toBe(-0.0);

      // Percha 1 (segunda colección: derecha X = +2.0)
      const p1 = calculateHangerPosition(1);
      expect(p1.x).toBe(2.0);
      expect(p1.y).toBe(2.25);
      expect(p1.z).toBe(-2.15);

      // Percha 2 (tercera colección: izquierda X = -2.0)
      const p2 = calculateHangerPosition(2);
      expect(p2.x).toBe(-2.0);
      expect(p2.y).toBe(2.25);
      expect(p2.z).toBe(-4.3);

      // Distancia entre perchas contiguas en Z debe ser exactamente 2.15m
      expect(Math.abs(p1.z - p0.z)).toBeCloseTo(2.15);
      expect(STAGE_CONFIG.hangerSpacingZ).toBe(2.15);
      expect(STAGE_CONFIG.cameraZStart).toBe(5.0);
      expect(STAGE_CONFIG.cameraZEnd).toBe(-18.0);
      expect(Math.abs(p2.z - p1.z)).toBeCloseTo(2.15);
    });

    it('calcula el progreso de scroll normalizado correctamente respecto al offset y dimensiones del track', () => {
      const trackOffsetTop = 1000;
      const viewportHeight = 800;
      const trackHeight = 4800; // 600vh

      // Antes del track
      expect(calculateScrollProgress(800, trackOffsetTop, trackHeight, viewportHeight)).toBe(0.0);

      // Al inicio exacto del track
      expect(calculateScrollProgress(1000, trackOffsetTop, trackHeight, viewportHeight)).toBe(0.0);

      // A la mitad del track scrollable
      expect(calculateScrollProgress(3000, trackOffsetTop, trackHeight, viewportHeight)).toBe(0.5);

      // Al final del track
      expect(calculateScrollProgress(5000, trackOffsetTop, trackHeight, viewportHeight)).toBe(1.0);
    });
  });

  describe('User Story 2 - Aspect-Fit, Optimización y Texturas Cloudinary (T013 / FR-006, FR-008)', () => {
    it('calcula las dimensiones de aspect-fit ajustando proporcionalmente prendas verticales sin deformación (FR-008)', () => {
      // Imagen vertical típica de camiseta (800x1200) sobre plano de 1.85m
      const dims = calculateAspectFitDimensions(800, 1200, 1.85);
      expect(dims.height).toBe(1.85);
      expect(dims.width).toBeCloseTo(1.85 * (800 / 1200));
      expect(dims.width).toBeLessThan(1.85);
    });

    it('calcula las dimensiones de aspect-fit para prendas horizontales sin exceder 1.85m', () => {
      // Imagen horizontal (1600x800)
      const dims = calculateAspectFitDimensions(1600, 800, 1.85);
      expect(dims.width).toBe(1.85);
      expect(dims.height).toBeCloseTo(1.85 * 0.5);
      expect(dims.height).toBeLessThan(1.85);
    });

    it('transforma URLs de Cloudinary inyectando f_auto, q_auto:good y c_limit a 1024x1024 (FR-006)', () => {
      const rawUrl = 'https://res.cloudinary.com/zaven/image/upload/v1730419200/zaven/drops/totem.jpg';
      const optimized = optimizeCloudinaryUrl(rawUrl);

      expect(optimized).toContain('f_auto,q_auto:good,w_1024,h_1024,c_limit');
      expect(optimized).toContain('totem.jpg');
    });

    it('genera material de respaldo neutro institucional (#14120F) con propiedades físicas correctas (FR-007)', () => {
      const backupMat = createNeutralBackupMaterial();
      expect(backupMat.color.getHexString()).toBe('14120f');
      expect(backupMat.roughness).toBe(0.85);
    });
  });

  describe('User Story 3 - Enfoque Interactivo y Ficha Descriptiva (T017 / FR-010, FR-011, FR-012, FR-014)', () => {
    const mockCollections = [
      {
        slug: 'col-01',
        name: 'Colección Uno',
        description: 'Concepto Uno',
        launch_at: '',
        launch_phase: 'live' as const,
        products: [],
      },
      {
        slug: 'col-02',
        name: 'Colección Dos',
        description: 'Concepto Dos',
        launch_at: '',
        launch_phase: 'live' as const,
        products: [],
      },
      {
        slug: 'col-03',
        name: 'Colección Tres',
        description: 'Concepto Tres',
        launch_at: '',
        launch_phase: 'live' as const,
        products: [],
      },
    ];

    it('abre la ficha modal con el enlace directo exclusivo a /colecciones/[slug] (FR-012)', () => {
      const drawer = new DropGalleryDrawer();
      drawer.init(mockCollections);

      drawer.open(1); // Abrir col-02
      expect(drawer.isDrawerOpen()).toBe(true);
      expect(drawer.getCurrentIndex()).toBe(1);

      drawer.close();
      expect(drawer.isDrawerOpen()).toBe(false);
      expect(drawer.getCurrentIndex()).toBe(-1);
    });

    it('restringe la navegación secuencial deshabilitando Anterior en el inicio y Siguiente en el final (FR-014)', () => {
      const drawer = new DropGalleryDrawer();
      drawer.init(mockCollections);

      // Abrir primera colección (index 0)
      drawer.open(0);
      expect(drawer.getCurrentIndex()).toBe(0);

      // Avanzar a la segunda (index 1)
      drawer.navigate(1);
      expect(drawer.getCurrentIndex()).toBe(1);

      // Avanzar a la última (index 2)
      drawer.navigate(1);
      expect(drawer.getCurrentIndex()).toBe(2);

      // Intentar avanzar más allá del extremo final no debe cambiar el índice
      drawer.navigate(1);
      expect(drawer.getCurrentIndex()).toBe(2);

      // Retroceder
      drawer.navigate(-1);
      expect(drawer.getCurrentIndex()).toBe(1);
    });
  });

  describe('User Story 4 - Navegación Accesible, Teclado y Reducción de Movimiento (T022 / FR-017, SC-007)', () => {
    it('detecta correctamente la preferencia prefers-reduced-motion', () => {
      const matchMediaSpy = vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('prefers-reduced-motion: reduce'),
        media: query,
      }));
      (globalThis as any).window.matchMedia = matchMediaSpy;

      expect(checkPrefersReducedMotion()).toBe(true);

      matchMediaSpy.mockReturnValue({ matches: false, media: '' });
      expect(checkPrefersReducedMotion()).toBe(false);
    });

    it('controla marcadores laterales con role=tablist y actualiza aria-selected y clases activas', () => {
      const container = createMockElement('div');
      const tab1 = createMockElement('button');
      tab1.setAttribute('role', 'tab');
      const tab2 = createMockElement('button');
      tab2.setAttribute('role', 'tab');

      container.appendChild(tab1);
      container.appendChild(tab2);

      const controller = new MarkersController({ onSelectCollection: vi.fn() });
      (controller as any).container = container;
      (controller as any).tabs = [tab1, tab2];

      controller.setActive(1);

      expect(tab1.setAttribute).toHaveBeenCalledWith('aria-selected', 'false');
      expect(tab1.classList.remove).toHaveBeenCalledWith('active');

      expect(tab2.setAttribute).toHaveBeenCalledWith('aria-selected', 'true');
      expect(tab2.classList.add).toHaveBeenCalledWith('active');
    });
  });

  describe('User Story 5 - Resiliencia, Fallback 2D y Ciclo de Vida (T027 / FR-019, FR-020, SC-008)', () => {
    it('activa el modo degradado bidimensional accesible ante ausencia de WebGL (FR-019, SC-008)', () => {
      const fallbackEl = createMockElement('div');
      const canvasWrap = createMockElement('div');
      const markers = createMockElement('div');
      const track = createMockElement('div');

      (globalThis.document.getElementById as any) = vi.fn((id: string) => {
        if (id === 'drop-gallery-fallback') return fallbackEl;
        if (id === 'drop-gallery-canvas-wrap') return canvasWrap;
        if (id === 'drop-gallery-markers') return markers;
        if (id === 'drop-gallery-track') return track;
        return null;
      });

      activate2DFallback();

      expect(canvasWrap.style.display).toBe('none');
      expect(markers.style.display).toBe('none');
      expect(fallbackEl.classList.remove).toHaveBeenCalledWith('hidden');
    });

    it('pausa y reactiva el bucle de renderizado correctamente según el estado de visibilidad (FR-020)', () => {
      const container = createMockElement('div');
      const engine = new DropGalleryEngine(container, 3);

      expect((engine as any).isRunning).toBe(false);

      engine.start();
      expect((engine as any).isRunning).toBe(true);

      engine.pause();
      expect((engine as any).isRunning).toBe(false);

      engine.resume();
      expect((engine as any).isRunning).toBe(true);

      engine.dispose();
      expect((engine as any).isRunning).toBe(false);
    });
  });

  describe('User Story 3 / Telemetría - dataLayer Analytics (T033)', () => {
    beforeEach(() => {
      (globalThis as any).dataLayer = [];
      if ((globalThis as any).window) {
        (globalThis as any).window.dataLayer = (globalThis as any).dataLayer;
      }
    });

    it('emite eventos genéricos a la capa dataLayer con timestamp', () => {
      pushTelemetryEvent('test_event', { key: 'value' });
      const dl = (globalThis as any).dataLayer;
      expect(dl.length).toBe(1);
      expect(dl[0].event).toBe('test_event');
      expect(dl[0].key).toBe('value');
      expect(typeof dl[0].timestamp).toBe('number');
    });

    it('emite evento gallery_hanger_click con el índice de la colección', () => {
      trackHangerClick(2, { collection_slug: 'origen' });
      const dl = (globalThis as any).dataLayer;
      expect(dl.length).toBe(1);
      expect(dl[0].event).toBe('gallery_hanger_click');
      expect(dl[0].collection_index).toBe(2);
      expect(dl[0].collection_slug).toBe('origen');
    });

    it('emite evento gallery_collection_focus con el índice seleccionado', () => {
      trackCollectionFocus(1);
      const dl = (globalThis as any).dataLayer;
      expect(dl.length).toBe(1);
      expect(dl[0].event).toBe('gallery_collection_focus');
      expect(dl[0].collection_index).toBe(1);
    });

    it('emite evento gallery_drawer_open y gallery_drawer_close sincronizados con el ciclo del modal', () => {
      trackDrawerOpen(0, 'silencio');
      let dl = (globalThis as any).dataLayer;
      expect(dl.length).toBe(1);
      expect(dl[0].event).toBe('gallery_drawer_open');
      expect(dl[0].collection_index).toBe(0);
      expect(dl[0].collection_slug).toBe('silencio');

      trackDrawerClose();
      dl = (globalThis as any).dataLayer;
      expect(dl.length).toBe(2);
      expect(dl[1].event).toBe('gallery_drawer_close');
    });
  });

  describe('Equivalencia Funcional con Prototipo perchero-luxury.html (Ingeniería Inversa)', () => {
    it('implementa la función de amortiguación exponencial damp() con independencia de framerate', async () => {
      const { damp } = await import('../scripts/drop-gallery/engine');
      // Test de damp hacia el objetivo: damp(0, 10, lambda=5, dt=0.016)
      const val1 = damp(0, 10, 5, 0.016);
      expect(val1).toBeGreaterThan(0);
      expect(val1).toBeLessThan(10);
      expect(val1).toBeCloseTo(0.768, 2);

      // Si a == b, no hay cambio
      expect(damp(10, 10, 5, 0.016)).toBe(10);
    });

    it('calcula el progreso exacto progressForShirt para enfocar una colección en el pasillo', async () => {
      const { progressForShirt } = await import('../scripts/drop-gallery/interaction');
      const p0 = progressForShirt(0, 8);
      const p7 = progressForShirt(7, 8);

      expect(p0).toBeGreaterThanOrEqual(0);
      expect(p0).toBeLessThan(0.3);
      expect(p7).toBeLessThanOrEqual(1.0);
      expect(p7).toBeGreaterThan(0.7);
    });

    it('permite que el drawer permanezca abierto sin congelar el scroll del documento', async () => {
      (globalThis.document.getElementById as any) = vi.fn((_id: string) => createMockElement('div'));
      const drawer = new DropGalleryDrawer();
      const mockCols: any = [
        {
          slug: 'drop-1',
          name: 'Drop 1',
          description: 'Desc',
          products: [{ slug: 'p1', name: 'Pieza 1', price_cop: 125000, available_sizes: ['M', 'L'] }],
          representativeProduct: { slug: 'p1', name: 'Pieza 1', price_cop: 125000 },
        },
      ];
      drawer.init(mockCols);
      drawer.open(0);
      expect(drawer.isDrawerOpen()).toBe(true);

      // En la experiencia inmersiva el body overflow nunca se bloquea
      expect(document.body.style.overflow).not.toBe('hidden');
    });
  });

  describe('Diagnóstico y Corrección de Bloqueo de #aisleLoader y Fallback 2D', () => {
    it('oculta #aisleLoader, #ticks y restaura la altura de #drop-gallery-stage al activar activate2DFallback()', () => {
      const fallbackEl = createMockElement('div');
      const canvasWrap = createMockElement('div');
      const ticks = createMockElement('nav');
      const track = createMockElement('div');
      const stage = createMockElement('div');
      const loader = createMockElement('div');

      (globalThis.document.getElementById as any) = vi.fn((id: string) => {
        if (id === 'drop-gallery-fallback') return fallbackEl;
        if (id === 'drop-gallery-canvas-wrap') return canvasWrap;
        if (id === 'ticks') return ticks;
        if (id === 'drop-gallery-track') return track;
        if (id === 'drop-gallery-stage') return stage;
        if (id === 'aisleLoader') return loader;
        return null;
      });

      activate2DFallback();

      expect(loader.classList.add).toHaveBeenCalledWith('is-hidden');
      expect(loader.style.display).toBe('none');
      expect(ticks.style.display).toBe('none');
      expect(stage.style.height).toBe('auto');
      expect(stage.style.position).toBe('relative');
      expect(fallbackEl.classList.remove).toHaveBeenCalledWith('hidden');
    });

    it('prioriza productos con imágenes reales sobre URLs semilla ficticias (zaven_cloudinary)', () => {
      const mixedProducts = [
        {
          slug: 'distorsion',
          name: 'Distorsión',
          cover_public_url: 'https://res.cloudinary.com/zaven_cloudinary/image/upload/v1776111600/zaven/distorsion.jpg',
        },
        {
          slug: 'instinto',
          name: 'Instinto',
          cover_public_url: 'https://res.cloudinary.com/zaven_cloudinary/image/upload/v1776111600/zaven/instinto.jpg',
        },
        {
          slug: 'fuera-de-eje',
          name: 'Fuera de Eje',
          cover_public_url: 'http://localhost:8000/media/zaven/087276c9957048a0bd41ef857a253920',
        },
      ];

      const selected = selectRepresentativeItem('muestra-en-vivo', mixedProducts as any);
      expect(selected?.slug).toBe('fuera-de-eje');
    });

    it('descarta selección previa en sessionStorage si apunta a URL ficticia zaven_cloudinary existiendo una imagen real', () => {
      saveGallerySessionState({
        version: 1,
        timestamp: Date.now(),
        selections: { 'muestra-en-vivo': 'distorsion' },
      });

      const mixedProducts = [
        {
          slug: 'distorsion',
          name: 'Distorsión',
          cover_public_url: 'https://res.cloudinary.com/zaven_cloudinary/image/upload/v1776111600/zaven/distorsion.jpg',
        },
        {
          slug: 'fuera-de-eje',
          name: 'Fuera de Eje',
          cover_public_url: 'http://localhost:8000/media/zaven/087276c9957048a0bd41ef857a253920',
        },
      ];

      const selected = selectRepresentativeItem('muestra-en-vivo', mixedProducts as any);
      expect(selected?.slug).toBe('fuera-de-eje');
    });
  });

  describe('Pruebas 2, 3 y 4 — Centrado 3D, Modal sin Precios y Navegación ?collection= (Req 2.2, 2.3, 2.4)', () => {
    it('Prueba 2: mantiene focus.xOff === 0 en escritorio (1440x900), tableta (1024x768) y móvil (390x844)', () => {
      const container = createMockElement('div');
      const engine = new DropGalleryEngine(container, 3);

      // Escritorio 1440x900
      (globalThis as any).window.innerWidth = 1440;
      (globalThis as any).window.innerHeight = 900;
      container.clientWidth = 1440;
      container.clientHeight = 900;
      engine.resize(1440, 900);
      expect(engine.focus.xOff).toBe(0);

      // Tableta 1024x768
      (globalThis as any).window.innerWidth = 1024;
      (globalThis as any).window.innerHeight = 768;
      container.clientWidth = 1024;
      container.clientHeight = 768;
      engine.resize(1024, 768);
      expect(engine.focus.xOff).toBe(0);

      // Móvil 390x844
      (globalThis as any).window.innerWidth = 390;
      (globalThis as any).window.innerHeight = 844;
      container.clientWidth = 390;
      container.clientHeight = 844;
      engine.resize(390, 844);
      expect(engine.focus.xOff).toBe(0);

      engine.dispose();
    });

    it('Prueba 2: neutraliza el paralaje del puntero (parX = 0, parY = 0) cuando hay una colección seleccionada', () => {
      const container = createMockElement('div');
      const engine = new DropGalleryEngine(container, 2);

      engine.parX = 0.8;
      engine.parY = -0.6;
      engine.selIdx = 0;
      engine.ready = true;
      engine.inView = true;

      // Ejecutar un paso del loop interno (dt = 16ms) para verificar que el paralaje converge hacia 0 en selección activa
      (engine as any).clock.getDelta = () => 0.016;
      (engine as any).isRunning = true;
      (engine as any).loop();
      expect(Math.abs(engine.parX)).toBeLessThan(0.8);
      expect(Math.abs(engine.parY)).toBeLessThan(0.6);

      engine.dispose();
    });

    it('Prueba 3: elimina toda visualización de precios en DropGallery.astro y DropGalleryDrawer', () => {
      const dropGalleryPath = path.resolve(__dirname, '../components/public/DropGallery.astro');
      const content = fs.readFileSync(dropGalleryPath, 'utf-8');

      // No debe existir el nodo #drawer-price ni la clase .info__price
      expect(content).not.toContain('id="drawer-price"');
      expect(content).not.toContain('.info__price');

      // Debe incluir la vista previa de colección y el badge de conteo de piezas
      expect(content).toContain('id="drawer-cover-img"');
      expect(content).toContain('id="drawer-piece-badge"');
    });

    it('Prueba 4: configura el botón CTA del modal y tarjetas fallback hacia /colecciones?collection=<slug>', () => {
      expect(buildCollectionFilterUrl('coleccion-prueba')).toBe('/colecciones?collection=coleccion-prueba');
      expect(buildCollectionFilterUrl('muestra-en-vivo')).toBe('/colecciones?collection=muestra-en-vivo');

      const elementsMap: Record<string, any> = {};
      (globalThis.document.getElementById as any) = vi.fn((id: string) => {
        if (!elementsMap[id]) {
          elementsMap[id] = createMockElement(id === 'drawer-cta-btn' ? 'a' : 'div');
        }
        return elementsMap[id];
      });

      const drawer = new DropGalleryDrawer();
      drawer.init([
        {
          slug: 'coleccion-prueba',
          name: 'Colección Prueba',
          description: 'Descripción de prueba',
          launch_at: '2026-04-06T00:00:00Z',
          launch_phase: 'live',
          products: [{ slug: 'zaven-01', name: 'Zaven 01', price_cop: 95000, available_sizes: ['M', 'L'] } as any],
        },
        {
          slug: 'muestra-en-vivo',
          name: 'Muestra En Vivo',
          description: 'Segunda colección',
          launch_at: '2026-04-01T00:00:00Z',
          launch_phase: 'live',
          products: [],
        },
      ]);

      drawer.open(0);
      expect(drawer.getCtaHref()).toBe('/colecciones?collection=coleccion-prueba');
      expect(elementsMap['drawer-piece-badge'].textContent).toBe('1 Pieza');

      drawer.navigate(1);
      expect(drawer.getCtaHref()).toBe('/colecciones?collection=muestra-en-vivo');
      expect(elementsMap['drawer-piece-badge'].textContent).toBe('0 Piezas');

      const dropGalleryPath = path.resolve(__dirname, '../components/public/DropGallery.astro');
      const content = fs.readFileSync(dropGalleryPath, 'utf-8');
      expect(content).toContain('/colecciones?collection=${encodeURIComponent(col.slug)}');
      expect(content).not.toContain('href={`/colecciones/${col.slug}`}');
    });
  });

  describe('Ajustes al Pasillo del Perchero — Rieles con Remates y Paralaje de Cámara', () => {
    it('termina las barras después de la última camiseta con remates esféricos dorados y sin soportes flotantes', () => {
      const scene = new THREE.Scene();
      const tex = new THREE.Texture();
      const rs = buildRoomStructure(scene, 4, tex, tex);

      // El final de las barras está después de la última camiseta (lastZ) pero lejos de la pared del fondo (endZ)
      expect(rs.railEndZ).toBeLessThan(rs.lastZ);
      expect(rs.railEndZ).toBeGreaterThan(rs.endZ);

      // La longitud de cada barra coincide exactamente con ROOM_FRONT - railEndZ
      const expectedRailLen = ROOM_FRONT - rs.railEndZ;
      const expectedRailZC = (ROOM_FRONT + rs.railEndZ) / 2;
      expect((rs.railL.geometry as THREE.CylinderGeometry).parameters.height).toBeCloseTo(expectedRailLen);
      expect(rs.railL.position.z).toBeCloseTo(expectedRailZC);
      expect(rs.railR.position.z).toBeCloseTo(expectedRailZC);

      // Existen dos bolitas doradas (remates) exactamente en la punta de cada barra
      expect(rs.finials).toHaveLength(2);
      expect(rs.finials[0].position.z).toBeCloseTo(rs.railEndZ);
      expect(rs.finials[1].position.z).toBeCloseTo(rs.railEndZ);
      expect(rs.finials[0].position.y).toBeCloseTo(RAIL_Y);
      expect(rs.finials[1].position.y).toBeCloseTo(RAIL_Y);

      // Ningún soporte de pared aparece más allá del final de las barras
      expect(rs.brackets.length).toBeGreaterThan(0);
      for (const b of rs.brackets) {
        expect(b.mesh.position.z).toBeGreaterThanOrEqual(rs.railEndZ);
      }
    });

    it('desplaza y gira la cámara suavemente con el mouse en escritorio, y la mantiene fija en móvil o con reducción de movimiento', () => {
      const container = createMockElement('div');
      const engine = new DropGalleryEngine(container, 3);
      engine.ready = true;
      engine.inView = true;
      engine.pointerInside = true;
      engine.pointer.set(0.8, 0.5);

      // En escritorio con soporte de hover y sin reducción de movimiento
      (globalThis as any).window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('(hover: hover) and (pointer: fine)'),
        media: query,
      }));

      (engine as any).clock.getDelta = () => 0.016;
      (engine as any).isRunning = true;
      (engine as any).loop();

      expect(engine.parX).toBeGreaterThan(0);
      expect(engine.parY).toBeGreaterThan(0);
      expect(engine.camera.position.x).toBeCloseTo(engine.parX * 0.28);
      expect(engine.camera.position.y).toBeGreaterThan(CAM_Y);
      expect(engine.camera.rotation.y).toBeCloseTo(-engine.parX * 0.16);
      expect(engine.camera.rotation.x).toBeCloseTo(engine.parY * 0.09);

      // En dispositivos táctiles (sin hover) o con prefers-reduced-motion activo, la cámara queda quieta
      engine.parX = 0;
      engine.parY = 0;
      (globalThis as any).window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('prefers-reduced-motion: reduce'),
        media: query,
      }));

      (engine as any).loop();
      expect(engine.parX).toBe(0);
      expect(engine.parY).toBe(0);
      expect(engine.camera.position.x).toBe(0);
      expect(engine.camera.rotation.x).toBe(0);
      expect(engine.camera.rotation.y).toBe(0);

      engine.dispose();
    });
  });

  describe('Corrección del Renderizado de Prendas sin Fondo — Pasillo 3D y Ficha Lateral', () => {
    it('elimina el relleno oscuro #14120F y filetes artificiales en makeCollectionTexture / processCollectionGarment', () => {
      const texturesPath = path.resolve(__dirname, '../scripts/drop-gallery/textures.ts');
      const content = fs.readFileSync(texturesPath, 'utf-8');

      // No debe pintar un fondo opaco #14120F detrás de la prenda en el canvas
      expect(content).not.toContain("ctx.fillStyle = '#14120F'");
      expect(content).toContain('outCtx.clearRect(0, 0, outW, outH)');
    });

    it('detecta y respeta imágenes que ya poseen transparencia real en sus bordes sin alterar el interior', () => {
      const w = 32;
      const h = 32;
      const data = new Uint8ClampedArray(w * h * 4);
      // Interior de prenda blanca opaca en el centro (x=8..23, y=8..23), exterior transparente (Alpha = 0)
      for (let y = 8; y < 24; y++) {
        for (let x = 8; x < 24; x++) {
          const p = (y * w + x) * 4;
          data[p] = 255;
          data[p + 1] = 255;
          data[p + 2] = 255;
          data[p + 3] = 255;
        }
      }

      const result = cleanGarmentImageData(data, w, h);
      expect(result.hasRealTransparency).toBe(true);
      expect(result.wasCleaned).toBe(false);
      // Esquinas siguen transparentes (Alpha = 0) y centro sigue opaco (Alpha = 255)
      expect(data[3]).toBe(0);
      expect(data[((16 * w + 16) * 4) + 3]).toBe(255);
    });

    it('Opción B: elimina cuadrícula exterior (#FFFFFF / #EFEFEF) por conectividad desde bordes y protege zonas blancas internas de la prenda', () => {
      const w = 60;
      const h = 60;
      const data = new Uint8ClampedArray(w * h * 4);

      // 1. Pintar cuadrícula opaca de 15x15 (#FFFFFF y #EFEFEF) en todo el lienzo
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const isWhite = (Math.floor(x / 15) + Math.floor(y / 15)) % 2 === 0;
          const v = isWhite ? 255 : 239;
          const p = (y * w + x) * 4;
          data[p] = v;
          data[p + 1] = v;
          data[p + 2] = v;
          data[p + 3] = 255;
        }
      }

      // 2. Pintar silueta de prenda azul (x=15..44, y=10..50)
      for (let y = 10; y <= 50; y++) {
        for (let x = 15; x <= 44; x++) {
          const p = (y * w + x) * 4;
          data[p] = 60;
          data[p + 1] = 80;
          data[p + 2] = 140;
          data[p + 3] = 255;
        }
      }

      // 3. Pintar un detalle/etiqueta blanca (#FFFFFF) y gris (#EFEFEF) DENTRO de la prenda (x=26..33, y=24..32)
      for (let y = 24; y <= 32; y++) {
        for (let x = 26; x <= 33; x++) {
          const p = (y * w + x) * 4;
          const v = x < 30 ? 255 : 239;
          data[p] = v;
          data[p + 1] = v;
          data[p + 2] = v;
          data[p + 3] = 255;
        }
      }

      const result = cleanGarmentImageData(data, w, h);
      expect(result.hasRealTransparency).toBe(false);
      expect(result.wasCleaned).toBe(true);

      // Las 4 esquinas exteriores ahora tienen Alpha = 0 (transparentes)
      expect(data[(0 * w + 0) * 4 + 3]).toBe(0);
      expect(data[(0 * w + (w - 1)) * 4 + 3]).toBe(0);
      expect(data[((h - 1) * w + 0) * 4 + 3]).toBe(0);
      expect(data[((h - 1) * w + (w - 1)) * 4 + 3]).toBe(0);

      // El detalle blanco/gris INTERNO de la prenda (x=28, y=28 y x=31, y=28) permanece 100% opaco e intacto
      const innerWhiteIdx = (28 * w + 28) * 4;
      expect(data[innerWhiteIdx]).toBe(255);
      expect(data[innerWhiteIdx + 3]).toBe(255);

      const innerGrayIdx = (28 * w + 31) * 4;
      expect(data[innerGrayIdx]).toBe(239);
      expect(data[innerGrayIdx + 3]).toBe(255);

      // El bounding box visible recorta exactamente a la prenda (alrededor de x=15..44, y=10..50)
      const bbox = extractVisibleBoundingBox(data, w, h, 12);
      expect(bbox.minX).toBeGreaterThanOrEqual(13);
      expect(bbox.maxX).toBeLessThanOrEqual(46);
      expect(bbox.minY).toBeGreaterThanOrEqual(9);
      expect(bbox.maxY).toBeLessThanOrEqual(52);
    });

    it('adapta las dimensiones de la geometría y el anclaje al gancho según la proporción real de cada prenda', () => {
      const customW = 1.42;
      const customH = 1.85;
      const geo = makeGarmentGeometry(customW, customH) as THREE.PlaneGeometry;
      expect(geo.parameters.width).toBeCloseTo(customW);
      expect(geo.parameters.height).toBeCloseTo(customH);

      const scene = new THREE.Scene();
      const tex = new THREE.Texture();
      tex.userData = {
        garmentAsset: {
          texture: tex,
          shadowTexture: new THREE.Texture(),
          width: customW,
          height: customH,
          aspectRatio: customW / customH,
          alphaMask: new Uint8Array(64 * 64).fill(255),
          maskSize: 64,
          previewDataUrl: createNeutralSilhouetteDataUri('Test'),
          hasRealTransparency: true,
          wasCleaned: false,
        },
      };

      const hitMeshes: THREE.Mesh[] = [];
      const item = createCollectionItem(
        { slug: 'col-silueta', name: 'Colección Silueta' },
        0,
        tex,
        tex,
        makeHangerHookGeometry(),
        new THREE.MeshBasicMaterial(),
        geo,
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ visible: false }),
        new THREE.RingGeometry(0.6, 0.65),
        new THREE.CircleGeometry(0.6),
        scene,
        hitMeshes
      );

      // El borde superior de la prenda (mesh.position.y + customH / 2) coincide exactamente con HANGER_ATTACH (-0.44)
      expect(item.mesh.position.y + customH / 2).toBeCloseTo(HANGER_ATTACH);
      expect(item.garmentWidth).toBeCloseTo(customW);
      expect(item.garmentHeight).toBeCloseTo(customH);
      expect(item.silhouetteShadow).toBeDefined();
    });

    it('filtra intersecciones de Raycaster sobre zonas transparentes usando alphaMask', () => {
      const w = 64;
      const h = 64;
      const rgba = new Uint8ClampedArray(w * h * 4);
      // Silueta únicamente en el centro (x=20..44, y=16..48)
      for (let y = 16; y <= 48; y++) {
        for (let x = 20; x <= 44; x++) {
          const p = (y * w + x) * 4;
          rgba[p + 3] = 255;
        }
      }
      const mask = buildAlphaMaskFromRgba(rgba, w, h, 64);

      // Esquina superior izquierda (UV = 0.05, 0.95) es transparente -> no activa selección
      expect(isUvHitOnAlphaMask(new THREE.Vector2(0.05, 0.95), mask, 64)).toBe(false);

      // Centro del torso (UV = 0.5, 0.5) es opaco -> activa selección
      expect(isUvHitOnAlphaMask(new THREE.Vector2(0.5, 0.5), mask, 64)).toBe(true);
    });

    it('configura la miniatura de la ficha lateral sin fondo blanco, con object-fit: contain y badge superior sin solapar la prenda', () => {
      const dropGalleryPath = path.resolve(__dirname, '../components/public/DropGallery.astro');
      const content = fs.readFileSync(dropGalleryPath, 'utf-8');

      // Verifica que .drawer-cover-img use object-fit: contain y fondo transparente
      expect(content).toContain('object-fit: contain;');
      expect(content).toContain('padding-top: 28px;');
      expect(content).not.toMatch(/\.drawer-cover-img\s*\{[^}]*object-fit:\s*cover/s);
    });
  });

  describe('Resiliencia de Portadas Reales e Hidratación en Vivo de Drop Gallery 3D', () => {
    it('rechaza claves crudas zaven/... en hasValidImage, isRealMediaUrl, resolveProductImageUrl y selectRepresentativeItem', () => {
      const rawKeyProduct = {
        slug: 'built-by-resistance',
        name: 'BUILT BY RESISTANCE',
        cover_public_url: null,
        cover_storage_key: 'zaven/4266a73acde04dd69fe0fb3cd7e5353e',
      };
      const realUrlProduct = {
        slug: 'anubis-guardian',
        name: 'ANUBIS GUARDIAN',
        cover_public_url: 'https://api.zez-anomaly.com/media/zaven/a6d6a18652fd41589087feb2f28fd32b',
        cover_storage_key: 'zaven/a6d6a18652fd41589087feb2f28fd32b',
      };
      const secondRealProduct = {
        slug: 'zen-warrior',
        name: 'ZEN WARRIOR',
        cover_public_url: 'https://api.zez-anomaly.com/media/zaven/27bde6a6a3c9439dae9a86c96fa869d2',
        cover_storage_key: 'zaven/27bde6a6a3c9439dae9a86c96fa869d2',
      };

      expect(hasValidImage(rawKeyProduct)).toBe(false);
      expect(isRealMediaUrl(rawKeyProduct)).toBe(false);
      expect(resolveProductImageUrl(rawKeyProduct)).toBe('');

      expect(hasValidImage(realUrlProduct)).toBe(true);
      expect(isRealMediaUrl(realUrlProduct)).toBe(true);
      expect(resolveProductImageUrl(realUrlProduct)).toBe(realUrlProduct.cover_public_url);

      // Si sessionStorage guardó previamente una pieza cuya cover_public_url ahora es null, debe descartarse
      saveGallerySessionState({
        version: 1,
        timestamp: Date.now(),
        selections: { 'ilustracion-ornamental': 'built-by-resistance' },
      });

      const selected = selectRepresentativeItem('ilustracion-ornamental', [
        rawKeyProduct,
        realUrlProduct,
        secondRealProduct,
      ]);
      expect(selected).not.toBeNull();
      expect(['anubis-guardian', 'zen-warrior']).toContain(selected?.slug);

      // Selección aleatoria exclusivamente dentro del pool con URL válida real
      const randomSpy = vi.spyOn(Math, 'random').mockReturnValueOnce(0.0).mockReturnValueOnce(0.99);
      sessionStorage.clear();
      const firstPick = selectRepresentativeItem('ilustracion-ornamental', [
        rawKeyProduct,
        realUrlProduct,
        secondRealProduct,
      ]);
      sessionStorage.clear();
      const secondPick = selectRepresentativeItem('ilustracion-ornamental', [
        rawKeyProduct,
        realUrlProduct,
        secondRealProduct,
      ]);
      randomSpy.mockRestore();

      expect(firstPick?.slug).toBe('anubis-guardian');
      expect(secondPick?.slug).toBe('zen-warrior');
    });

    it('hydrateDropGalleryCollections reemplaza productos SSG obsoletos con la API viva y mantiene fallback ante fallo', async () => {
      const ssgCollections: any[] = [
        {
          slug: 'ilustracion-ornamental',
          name: 'ANOMALY GRAPHICS',
          description: 'Desc',
          launch_at: '2026-12-10T01:20:00Z',
          launch_phase: 'live',
          products: [
            {
              slug: 'built-by-resistance',
              name: 'BUILT BY RESISTANCE',
              cover_public_url: null,
              cover_storage_key: 'zaven/4266a73acde04dd69fe0fb3cd7e5353e',
            },
          ],
        },
      ];

      const liveCol = {
        slug: 'ilustracion-ornamental',
        name: 'ANOMALY GRAPHICS',
        description: 'Desc viva',
        launch_at: '2026-12-10T01:20:00Z',
        launch_phase: 'live',
      };
      const liveProds = [
        {
          slug: 'built-by-resistance',
          name: 'BUILT BY RESISTANCE',
          cover_public_url: 'https://api.zez-anomaly.com/media/zaven/4266a73acde04dd69fe0fb3cd7e5353e',
          cover_storage_key: 'zaven/4266a73acde04dd69fe0fb3cd7e5353e',
        },
        {
          slug: 'anubis-guardian',
          name: 'ANUBIS GUARDIAN',
          cover_public_url: 'https://api.zez-anomaly.com/media/zaven/a6d6a18652fd41589087feb2f28fd32b',
          cover_storage_key: 'zaven/a6d6a18652fd41589087feb2f28fd32b',
        },
      ];

      const getColsSpy = vi.spyOn(publicApi, 'getCollections').mockResolvedValueOnce([liveCol as any]);
      const getProdsSpy = vi.spyOn(publicApi, 'getCollectionProducts').mockResolvedValueOnce(liveProds as any);

      const hydrated = await hydrateDropGalleryCollections(ssgCollections);
      expect(hydrated).toHaveLength(1);
      expect(hydrated[0].description).toBe('Desc viva');
      expect(hydrated[0].products[0].cover_public_url).toBe(
        'https://api.zez-anomaly.com/media/zaven/4266a73acde04dd69fe0fb3cd7e5353e'
      );

      // Fallback seguro si la API falla
      getColsSpy.mockRejectedValueOnce(new Error('Network error'));
      const fallbackResult = await hydrateDropGalleryCollections(ssgCollections);
      expect(fallbackResult).toEqual(ssgCollections);

      getColsSpy.mockRestore();
      getProdsSpy.mockRestore();
    });

    it('syncDropGalleryMarkersDom actualiza #ticks .markers-tablist y #counterTotal preservando data-astro-cid-*', () => {
      const makeDomNode = (tag: string, attrs: Record<string, string> = {}) => {
        const attrMap = new Map<string, string>(Object.entries(attrs));
        const children: any[] = [];
        const node: any = {
          tagName: tag.toUpperCase(),
          className: '',
          textContent: '',
          children,
          get attributes() {
            return Array.from(attrMap.entries()).map(([name, value]) => ({ name, value }));
          },
          setAttribute: vi.fn((k: string, v: string) => attrMap.set(k, String(v))),
          getAttribute: vi.fn((k: string) => attrMap.get(k) ?? null),
          append: vi.fn((...els: any[]) => children.push(...els)),
          appendChild: vi.fn((el: any) => {
            children.push(el);
            return el;
          }),
          replaceChildren: vi.fn((...els: any[]) => {
            children.length = 0;
            children.push(...els);
          }),
          querySelector: vi.fn((selector: string): any => {
            if (selector === '.markers-tablist') {
              return children.find((c) => c.className?.includes('markers-tablist')) || null;
            }
            if (selector === '.tick__name') {
              return children.find((c) => c.className?.includes('tick__name')) || null;
            }
            return null;
          }),
          querySelectorAll: vi.fn((selector: string): any[] => {
            if (selector.includes('.tick')) {
              return children.filter((c) => c.className?.includes('tick'));
            }
            return [];
          }),
        };
        return node;
      };

      const root = makeDomNode('section', { id: 'drop-activo', 'data-astro-cid-xyz123': '' });
      const tablist = makeDomNode('div', { role: 'tablist' });
      tablist.className = 'markers-tablist';
      const oldTab = makeDomNode('button', { 'data-collection-slug': 'antigua' });
      oldTab.className = 'tick marker-dot-btn is-active active';
      const oldLabel = makeDomNode('span');
      oldLabel.className = 'tick__name marker-label';
      oldLabel.textContent = 'Antigua';
      oldTab.appendChild(oldLabel);
      tablist.appendChild(oldTab);

      const ticks = makeDomNode('nav', { id: 'ticks' });
      ticks.appendChild(tablist);
      const counterTotal = makeDomNode('span', { id: 'counterTotal' });
      counterTotal.textContent = '01';

      const originalGetById = globalThis.document.getElementById;
      const originalCreateEl = globalThis.document.createElement;
      (globalThis.document.getElementById as any) = vi.fn((id: string) => {
        if (id === 'ticks') return ticks;
        if (id === 'counterTotal') return counterTotal;
        return null;
      });
      (globalThis.document.createElement as any) = vi.fn((tag: string) => makeDomNode(tag));

      try {
        syncDropGalleryMarkersDom(root, [
          { slug: 'drop-uno', name: 'DROP UNO', description: '', launch_at: '', launch_phase: 'live', products: [] },
          { slug: 'drop-dos', name: 'DROP DOS', description: '', launch_at: '', launch_phase: 'live', products: [] },
        ]);

        expect(counterTotal.textContent).toBe('02');
        expect(tablist.children).toHaveLength(2);
        expect(tablist.children[0].getAttribute('data-collection-slug')).toBe('drop-uno');
        expect(tablist.children[0].getAttribute('data-astro-cid-xyz123')).toBe('');
        expect(tablist.children[1].getAttribute('data-collection-slug')).toBe('drop-dos');
        expect(tablist.children[1].getAttribute('data-astro-cid-xyz123')).toBe('');
      } finally {
        (globalThis.document.getElementById as any) = originalGetById;
        (globalThis.document.createElement as any) = originalCreateEl;
      }
    });

    it('processCollectionGarment soporta fallbackUrls cuando falla la primera imagen y usa timeout >= 8000ms', async () => {
      const texturesPath = path.resolve(__dirname, '../scripts/drop-gallery/textures.ts');
      const texturesSource = fs.readFileSync(texturesPath, 'utf-8');
      const timeoutMatch = texturesSource.match(/Timeout loading garment image:[\s\S]{0,120}\},\s*(\d+)\s*\)/);
      expect(timeoutMatch).not.toBeNull();
      expect(Number(timeoutMatch?.[1] || 0)).toBeGreaterThanOrEqual(8000);

      const attemptedUrls: string[] = [];
      const originalImage = (globalThis as any).Image;
      const originalCreateEl = globalThis.document.createElement;

      class MockImage {
        crossOrigin = '';
        width = 100;
        height = 100;
        naturalWidth = 100;
        naturalHeight = 100;
        onload: (() => void) | null = null;
        onerror: ((err: any) => void) | null = null;
        set src(val: string) {
          attemptedUrls.push(val);
          queueMicrotask(() => {
            if (val.includes('broken-first.png')) {
              this.onerror?.(new Error('404'));
            } else {
              this.onload?.();
            }
          });
        }
      }

      const makeCanvasMock = () => {
        let w = 100;
        let h = 100;
        const ctx: any = {
          clearRect: vi.fn(),
          drawImage: vi.fn(),
          putImageData: vi.fn(),
          fillRect: vi.fn(),
          beginPath: vi.fn(),
          moveTo: vi.fn(),
          lineTo: vi.fn(),
          quadraticCurveTo: vi.fn(),
          closePath: vi.fn(),
          fill: vi.fn(),
          save: vi.fn(),
          restore: vi.fn(),
          translate: vi.fn(),
          getImageData: vi.fn((_x: number, _y: number, cw: number, ch: number) => {
            const data = new Uint8ClampedArray(cw * ch * 4);
            for (let y = Math.floor(ch * 0.2); y < Math.floor(ch * 0.8); y++) {
              for (let x = Math.floor(cw * 0.2); x < Math.floor(cw * 0.8); x++) {
                const p = (y * cw + x) * 4;
                data[p] = 200;
                data[p + 1] = 200;
                data[p + 2] = 200;
                data[p + 3] = 255;
              }
            }
            return { data, width: cw, height: ch };
          }),
        };
        return {
          get width() { return w; },
          set width(v: number) { w = v; },
          get height() { return h; },
          set height(v: number) { h = v; },
          getContext: vi.fn(() => ctx),
          toDataURL: vi.fn(() => 'data:image/png;base64,validFallbackPng'),
        };
      };

      (globalThis as any).Image = MockImage;
      (globalThis.document.createElement as any) = vi.fn((tag: string) => {
        if (tag === 'canvas') return makeCanvasMock();
        return createMockElement(tag);
      });

      try {
        const asset = await (processCollectionGarment as any)(
          'https://api.zez-anomaly.com/media/zaven/broken-first.png',
          'ANOMALY GRAPHICS',
          undefined,
          128,
          ['https://api.zez-anomaly.com/media/zaven/valid-second.png']
        );

        expect(attemptedUrls).toEqual([
          'https://api.zez-anomaly.com/media/zaven/broken-first.png',
          'https://api.zez-anomaly.com/media/zaven/valid-second.png',
        ]);
        expect(asset.previewDataUrl).toBe('data:image/png;base64,validFallbackPng');
      } finally {
        (globalThis as any).Image = originalImage;
        (globalThis.document.createElement as any) = originalCreateEl;
      }
    });
  });
});
