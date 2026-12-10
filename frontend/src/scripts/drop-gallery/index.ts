/**
 * Orquestador principal de la isla cliente Drop Gallery Inmersiva 3D.
 * Feature Branch: 021-immersive-drop-gallery
 * Requerimientos: FR-001 a FR-020, SC-001 a SC-008
 * Equivalencia funcional completa con perchero-luxury.html.
 */

import { isWebGLSupported, DropGalleryEngine, checkPrefersReducedMotion } from './engine';
import type { EndWallSignConfig } from './textures';
import { activate2DFallback } from './fallback';
import { DropGalleryDrawer, type CollectionWithProducts } from './drawer';
import {
  MarkersController,
  calculateScrollProgress,
  progressForShirt,
  scrollYForProgress,
  trackHangerClick,
} from './interaction';
import { publicApi } from '../../lib/public-api';
import {
  isRealMediaUrl,
  isUsableImageUrl,
  resolveProductImageUrl,
  selectRepresentativeItem,
} from './state';

let activeEngine: DropGalleryEngine | null = null;
let activeDrawer: DropGalleryDrawer | null = null;
let activeMarkers: MarkersController | null = null;
let cleanupHandlers: Array<() => void> = [];
let initGeneration = 0;

function findAstroScopeAttr(el: Element | null | undefined): string | null {
  if (!el || !el.attributes) return null;
  for (const attr of Array.from(el.attributes)) {
    if (attr?.name?.startsWith('data-astro-cid-')) {
      return attr.name;
    }
  }
  return null;
}

/**
 * Hidrata en vivo las colecciones y sus piezas desde /v1/collections para evitar datos SSG obsoletos.
 * Ante falla de red o timeout, conserva las colecciones SSG originales sin romper la escena 3D.
 */
export async function hydrateDropGalleryCollections(
  ssgCollections: CollectionWithProducts[],
  timeoutMs: number = 3000
): Promise<CollectionWithProducts[]> {
  if (typeof window === 'undefined') {
    return ssgCollections;
  }

  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    const fetchLive = async (): Promise<CollectionWithProducts[]> => {
      const allCollections = await publicApi.getCollections();
      const liveCollections = (allCollections || []).filter(
        (c) => c.launch_phase === 'live' || !c.launch_phase
      );
      if (liveCollections.length === 0) {
        return ssgCollections;
      }

      const ssgBySlug = new Map(ssgCollections.map((c) => [c.slug, c]));
      const loaded = await Promise.all(
        liveCollections.slice(0, 8).map(async (col) => {
          try {
            const prods = await publicApi.getCollectionProducts(col.slug);
            return { ...col, products: prods || [] } as CollectionWithProducts;
          } catch {
            const fallbackProducts = ssgBySlug.get(col.slug)?.products || [];
            return { ...col, products: fallbackProducts } as CollectionWithProducts;
          }
        })
      );

      return loaded.length > 0 ? loaded : ssgCollections;
    };

    const timeoutPromise = new Promise<CollectionWithProducts[]>((resolve) => {
      timer = setTimeout(() => resolve(ssgCollections), timeoutMs);
    });

    return await Promise.race([fetchLive(), timeoutPromise]);
  } catch {
    return ssgCollections;
  } finally {
    if (timer !== null) {
      clearTimeout(timer);
    }
  }
}

/**
 * Sincroniza el contador total y los marcadores laterales (.ticks) cuando la hidratación en vivo
 * modifica la lista de colecciones respecto al HTML SSG.
 */
export function syncDropGalleryMarkersDom(
  root: HTMLElement,
  collections: CollectionWithProducts[]
): void {
  const counterTotal = document.getElementById('counterTotal');
  if (counterTotal) {
    counterTotal.textContent = String(collections.length).padStart(2, '0');
  }

  const ticksNav = document.getElementById('ticks') || document.getElementById('drop-gallery-markers');
  const tablist =
    (ticksNav && typeof ticksNav.querySelector === 'function'
      ? (ticksNav.querySelector('.markers-tablist') as HTMLElement | null)
      : null) ||
    (typeof root.querySelector === 'function'
      ? (root.querySelector('.markers-tablist') as HTMLElement | null)
      : null);

  if (!tablist) return;

  const existingTabs =
    typeof tablist.querySelectorAll === 'function'
      ? Array.from(tablist.querySelectorAll<HTMLElement>('.tick, [role="tab"]'))
      : [];

  const matchesCurrent =
    existingTabs.length === collections.length &&
    existingTabs.every((tab, idx) => {
      const slug = tab.getAttribute?.('data-collection-slug');
      const labelEl = typeof tab.querySelector === 'function' ? tab.querySelector('.tick__name') : null;
      return slug === collections[idx].slug && labelEl?.textContent === collections[idx].name;
    });

  if (matchesCurrent) return;

  const scopeAttr = findAstroScopeAttr(root) || findAstroScopeAttr(tablist);

  const buttons = collections.map((col, index) => {
    const btn = document.createElement('button');
    btn.setAttribute('type', 'button');
    btn.setAttribute('role', 'tab');
    btn.setAttribute('id', `marker-tab-${index}`);
    btn.setAttribute('aria-selected', index === 0 ? 'true' : 'false');
    btn.setAttribute('aria-controls', 'drop-gallery-drawer');
    btn.setAttribute('data-collection-index', String(index));
    btn.setAttribute('data-collection-slug', col.slug);
    btn.className = `tick marker-dot-btn ${index === 0 ? 'is-active active' : ''}`;
    if (scopeAttr) btn.setAttribute(scopeAttr, '');

    const line = document.createElement('span');
    line.className = 'tick__line marker-dot';
    if (scopeAttr) line.setAttribute(scopeAttr, '');

    const name = document.createElement('span');
    name.className = 'tick__name marker-label';
    name.textContent = col.name;
    if (scopeAttr) name.setAttribute(scopeAttr, '');

    if (typeof btn.append === 'function') {
      btn.append(line, name);
    } else {
      btn.appendChild(line);
      btn.appendChild(name);
    }

    return btn;
  });

  if (typeof tablist.replaceChildren === 'function') {
    tablist.replaceChildren(...buttons);
  } else {
    tablist.innerHTML = '';
    buttons.forEach((btn) => tablist.appendChild(btn));
  }
}

function readEndWallConfigFromDom(root: HTMLElement): EndWallSignConfig {
  const mode = root.dataset.endWallMode === 'image' ? 'image' : 'text';
  const title = root.dataset.endWallTitle !== undefined ? root.dataset.endWallTitle : 'ZAVEN';
  const subtitle =
    root.dataset.endWallSubtitle !== undefined
      ? root.dataset.endWallSubtitle
      : 'FIN DEL PASILLO · EXPLORA LAS COLECCIONES';
  const imageUrl = root.dataset.endWallImageUrl || '';
  return { mode, title, subtitle, imageUrl };
}

export function syncHeaderHeight(): number {
  if (typeof document === 'undefined') return 68;
  const header = document.querySelector('header') || document.getElementById('header');
  const hh = header ? header.offsetHeight : 68;
  document.documentElement.style.setProperty('--hh', `${hh}px`);
  return hh;
}

export async function initDropGallery(): Promise<void> {
  destroyDropGallery();
  const myGen = ++initGeneration;

  const root = document.getElementById('drop-activo');
  const track = document.getElementById('drop-gallery-track') || document.getElementById('aisleTrack');
  const stage = document.getElementById('drop-gallery-stage') || document.getElementById('stage');
  const canvasWrap = document.getElementById('drop-gallery-canvas-wrap');
  const canvas = (document.getElementById('drop-gallery-canvas') || document.getElementById('aisleCanvas')) as HTMLCanvasElement | null;
  const dataScript = document.getElementById('drop-gallery-data');
  const loader = (document.getElementById('aisleLoader') || document.querySelector('.aisle__loader')) as HTMLElement | null;

  const dismissLoader = () => {
    if (loader && !loader.classList.contains('is-hidden')) {
      loader.classList.add('is-hidden');
      setTimeout(() => {
        try {
          loader.remove();
        } catch {}
      }, 900);
    }
  };

  if (!root || !track || !stage || !canvasWrap || !canvas || !dataScript) {
    dismissLoader();
    return;
  }

  // Restauración defensiva de estilos escénicos en caso de fallback previo o transiciones
  if (canvasWrap.style.display === 'none') {
    canvasWrap.style.display = '';
  }
  const fallbackEl = document.getElementById('drop-gallery-fallback');
  if (fallbackEl && !fallbackEl.classList.contains('hidden')) {
    fallbackEl.classList.add('hidden');
    fallbackEl.style.position = '';
  }
  if (stage.style.position === 'relative') {
    stage.style.position = '';
    stage.style.height = '';
  }
  if (track.style.height === 'auto') {
    track.style.height = '';
  }

  // Sincronizar altura del encabezado real (FR-009)
  const getHeaderH = () => syncHeaderHeight();
  getHeaderH();

  // 1. Detección de soporte WebGL y activación de Fallback 2D (FR-019, SC-008)
  if (!isWebGLSupported()) {
    dismissLoader();
    activate2DFallback();
    return;
  }

  // 2. Carga y deserialización de colecciones + hidratación en vivo
  let ssgCollections: CollectionWithProducts[] = [];
  try {
    ssgCollections = JSON.parse(dataScript.textContent || '[]');
  } catch (e) {
    console.error('[DropGallery] Error parsing collections data:', e);
    dismissLoader();
    activate2DFallback();
    return;
  }

  // Marcar listo antes de hidratar en vivo para evitar disparo falso del timeout de 6s en DropGallery.astro
  root.setAttribute('data-drop-gallery-ready', 'true');

  const collections = await hydrateDropGalleryCollections(ssgCollections);
  if (myGen !== initGeneration) {
    return;
  }

  if (collections.length === 0) {
    dismissLoader();
    activate2DFallback();
    return;
  }

  dataScript.textContent = JSON.stringify(collections);
  syncDropGalleryMarkersDom(root, collections);

  // 3. Resolución determinista de prendas representativas en sessionStorage y lista de respaldo real (FR-003..FR-007)
  const resolvedTextureCandidates: string[][] = [];
  collections.forEach((col) => {
    const products = col.products || [];
    const selectedItem = selectRepresentativeItem(col.slug, products);
    col.representativeProduct = selectedItem;

    const candidates: string[] = [];
    const pushCandidate = (url: string) => {
      if (url && !candidates.includes(url)) {
        candidates.push(url);
      }
    };

    if (selectedItem) {
      pushCandidate(resolveProductImageUrl(selectedItem));
    }

    products.filter(isRealMediaUrl).forEach((prod) => {
      pushCandidate(resolveProductImageUrl(prod));
    });

    if (isUsableImageUrl(col.cover_public_url) && !col.cover_public_url.includes('res.cloudinary.com/zaven_cloudinary/')) {
      pushCandidate(col.cover_public_url.trim());
    }

    if (candidates.length === 0 && isUsableImageUrl(col.cover_public_url)) {
      pushCandidate(col.cover_public_url.trim());
    }

    resolvedTextureCandidates.push(candidates);
  });

  try {
    // 4. Inicialización del motor Three.js (FR-009, FR-015)
    const engine = new DropGalleryEngine(
      canvasWrap,
      collections,
      {
        onFocusChange: (idx) => {
          if (idx !== null) {
            stage.classList.add('has-selection');
            drawer.open(idx);
            markers.setActive(idx);
            markers.setSelected(idx);
          } else {
            stage.classList.remove('has-selection');
            drawer.close();
            markers.setSelected(null);
          }
        },
        onActiveChange: (activeIdx) => {
          markers.setActive(activeIdx);
        },
      },
      canvas
    );
    activeEngine = engine;

    // 5. Inicialización de la ficha modal informativa (FR-010, FR-011, FR-012)
    const drawer = new DropGalleryDrawer({
      onClose: () => {
        engine.deselect();
        markers.setSelected(null);
      },
      onSelectCollection: (index) => {
        goToShirt(index, true);
      },
    });
    drawer.init(collections);
    activeDrawer = drawer;

    // 6. Inicialización de marcadores laterales (FR-017)
    const markers = new MarkersController({
      onSelectCollection: (index) => {
        goToShirt(index, true);
      },
    });
    markers.init();
    activeMarkers = markers;

    // 7. Funciones de selección y navegación cinemática
    const selectCollection = (i: number, { focusInfo = false } = {}) => {
      if (i < 0 || i >= collections.length) return;
      engine.select(i);
      drawer.open(i, { focusInfo });
      stage.classList.add('has-selection');
      markers.setActive(i);
      markers.setSelected(i);
      trackHangerClick(i, { collection_slug: collections[i]?.slug });
    };

    const deselectCollection = () => {
      engine.deselect();
      drawer.close();
      stage.classList.remove('has-selection');
      markers.setSelected(null);
    };

    const goToShirt = (i: number, andSelect: boolean = false, focusInfo: boolean = false) => {
      if (i < 0 || i >= collections.length) return;
      const targetProg = progressForShirt(i, collections.length);
      const targetY = scrollYForProgress(targetProg, track, stage, getHeaderH());
      const reduceMotion = checkPrefersReducedMotion();

      engine.programmatic = true;
      window.scrollTo({ top: targetY, behavior: reduceMotion ? 'auto' : 'smooth' });

      const t0 = performance.now();
      const checkArrival = () => {
        if (Math.abs(window.scrollY - targetY) < 4 || performance.now() - t0 > 2400) {
          engine.programmatic = false;
          if (andSelect) {
            selectCollection(i, { focusInfo });
          }
          return;
        }
        requestAnimationFrame(checkArrival);
      };
      requestAnimationFrame(checkArrival);
    };

    // 8. Cálculo del progreso del recorrido guiado por scroll (FR-009)
    const updateScrollProgress = () => {
      const scrollY = window.scrollY;
      const rect = track.getBoundingClientRect();
      const trackOffsetTop = window.scrollY + rect.top;
      const trackHeight = track.offsetHeight;
      const viewportHeight = stage.clientHeight || window.innerHeight;

      const progress = calculateScrollProgress(
        scrollY,
        trackOffsetTop,
        trackHeight,
        viewportHeight
      );
      engine.setScrollProgress(progress);

      // Deseleccionar al continuar desplazándose más allá del umbral (70px)
      if (engine.selIdx >= 0 && !engine.programmatic) {
        if (Math.abs(window.scrollY - engine.selScroll) > 70) {
          deselectCollection();
        }
      }
    };

    let scrollTicking = false;
    const onScroll = () => {
      if (!scrollTicking) {
        window.requestAnimationFrame(() => {
          updateScrollProgress();
          scrollTicking = false;
        });
        scrollTicking = true;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    cleanupHandlers.push(() => window.removeEventListener('scroll', onScroll));

    // 9. Detección precisa de puntero (Raycasting) diferenciando clics de arrastres (FR-010)
    let pointerDownData: { x: number; y: number; t: number } | null = null;

    const setPointerCoords = (e: MouseEvent | PointerEvent | Touch) => {
      const rect = canvas.getBoundingClientRect();
      engine.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      engine.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      setPointerCoords(e);
      engine.pointerInside = true;
    };

    const onPointerLeave = () => {
      engine.pointerInside = false;
      engine.hoverIdx = -1;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownData = { x: e.clientX, y: e.clientY, t: performance.now() };
      engine.isPointerDown = true;
      setPointerCoords(e);
    };

    const onPointerUp = (e: PointerEvent) => {
      engine.isPointerDown = false;
      if (!pointerDownData) return;

      const moved = Math.hypot(e.clientX - pointerDownData.x, e.clientY - pointerDownData.y);
      const dur = performance.now() - pointerDownData.t;
      pointerDownData = null;

      // Descartar gestos de scroll o arrastre
      if (moved > 10 || dur > 700) return;

      setPointerCoords(e);
      const idx = engine.pick();
      if (idx >= 0) {
        selectCollection(idx);
      } else if (engine.selIdx >= 0) {
        deselectCollection();
      }
    };

    const onPointerCancel = () => {
      pointerDownData = null;
      engine.isPointerDown = false;
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);

    cleanupHandlers.push(() => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
    });

    // 10. Accesibilidad mediante teclado (FR-014, FR-017)
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && target.closest && target.closest('input, textarea')) return;

      if (e.key === 'Escape' && engine.selIdx >= 0) {
        deselectCollection();
        return;
      }

      if (engine.selIdx >= 0) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          goToShirt(engine.selIdx - 1, true);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          goToShirt(engine.selIdx + 1, true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    cleanupHandlers.push(() => window.removeEventListener('keydown', onKeyDown));

    // 11. Redimensionado y adaptabilidad responsiva
    const onResize = () => {
      getHeaderH();
      engine.applyLayout();
    };
    window.addEventListener('resize', onResize, { passive: true });
    cleanupHandlers.push(() => window.removeEventListener('resize', onResize));

    if (typeof ResizeObserver !== 'undefined') {
      const resizeObserver = new ResizeObserver(() => {
        getHeaderH();
        engine.applyLayout();
      });
      resizeObserver.observe(stage);
      cleanupHandlers.push(() => resizeObserver.disconnect());
    }

    // 12. Suspensión automática del bucle de animación fuera del viewport (FR-020, SC-005)
    if (typeof IntersectionObserver !== 'undefined') {
      const intersectionObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            engine.inView = entry.isIntersecting;
            if (entry.isIntersecting) {
              engine.resume();
            } else {
              engine.pause();
            }
          });
        },
        { rootMargin: '80px' }
      );
      intersectionObserver.observe(track);
      cleanupHandlers.push(() => intersectionObserver.disconnect());
    }

    // 13. Pausa ante cambio de visibilidad de pestaña (FR-020)
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        engine.pause();
      } else {
        engine.resume();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    cleanupHandlers.push(() => document.removeEventListener('visibilitychange', onVisibilityChange));

    // 14. Limpieza ante transiciones de página Astro
    const onPageHide = () => destroyDropGallery();
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('astro:before-swap', onPageHide);
    cleanupHandlers.push(() => {
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('astro:before-swap', onPageHide);
    });

    // 14b. Sincronización en vivo del mural al final del pasillo 3D tras hidratación CMS
    const onStorefrontHydrated = () => {
      void engine.updateEndWallSign(readEndWallConfigFromDom(root));
    };
    document.addEventListener('zaven:storefront-hydrated', onStorefrontHydrated);
    cleanupHandlers.push(() => {
      document.removeEventListener('zaven:storefront-hydrated', onStorefrontHydrated);
    });

    // 15. Construcción asíncrona de la escena 3D y desvanecimiento del loader
    root.setAttribute('data-drop-gallery-ready', 'true');

    // Watchdog de seguridad (máximo 2500ms): garantiza que el loader nunca bloquee la pantalla
    const loaderWatchdog = setTimeout(() => {
      console.warn('[DropGallery] Watchdog de carga alcanzado. Mostrando pasillo.');
      dismissLoader();
    }, 2500);

    engine.buildScene(resolvedTextureCandidates, readEndWallConfigFromDom(root))
      .then(() => {
        clearTimeout(loaderWatchdog);
        engine.items.forEach((it, idx) => {
          if (it.previewUrl) {
            drawer.setPreviewUrl(idx, it.previewUrl);
          }
        });
        engine.start();
        updateScrollProgress();
        dismissLoader();
      })
      .catch((err) => {
        clearTimeout(loaderWatchdog);
        console.error('[DropGallery] Error en buildScene, iniciando con materiales procedurales:', err);
        engine.start();
        updateScrollProgress();
        dismissLoader();
      });

  } catch (err) {
    console.error('[DropGallery] Error inicializando el pasillo 3D:', err);
    dismissLoader();
    activate2DFallback();
  }
}

export function destroyDropGallery(): void {
  initGeneration++;
  cleanupHandlers.forEach((handler) => {
    try {
      handler();
    } catch {}
  });
  cleanupHandlers = [];

  if (activeEngine) {
    activeEngine.dispose();
    activeEngine = null;
  }

  if (activeDrawer) {
    activeDrawer.close();
    activeDrawer = null;
  }

  activeMarkers = null;
}

export function getActiveEngine(): DropGalleryEngine | null {
  return activeEngine;
}

export function getActiveMarkers(): MarkersController | null {
  return activeMarkers;
}
