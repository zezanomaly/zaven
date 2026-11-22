/**
 * Interacciones, cinemática de scroll y controladores de Drop Gallery.
 * Feature Branch: 021-immersive-drop-gallery
 * Requerimientos: FR-009, FR-010, FR-017, SC-005
 * Equivalencia funcional completa con perchero-luxury.html.
 */

import {
  Vector2,
  Raycaster,
  type Camera,
  type Mesh,
} from 'three';
import { STAGE_CONFIG, SHIRT_Z0, SHIRT_GAP, CAM_Z0 } from './aisle';

/**
 * Calcula el progreso normalizado [0.0, 1.0] del scroll a lo largo del track de scroll.
 */
export function calculateScrollProgress(
  scrollY: number,
  trackOffsetTop: number,
  trackHeight: number,
  viewportHeight: number
): number {
  const maxScrollableDistance = trackHeight - viewportHeight;
  if (maxScrollableDistance <= 0) return 0.0;

  const currentScrolled = scrollY - trackOffsetTop;
  const progress = currentScrolled / maxScrollableDistance;
  return Math.max(0.0, Math.min(1.0, progress));
}

/**
 * Mapea linealmente el progreso de scroll [0.0, 1.0] a la coordenada Z de la cámara (FR-009).
 */
export function calculateCameraZFromProgress(
  progress: number,
  zStart: number = STAGE_CONFIG.cameraZStart,
  zEnd: number = STAGE_CONFIG.cameraZEnd
): number {
  const clamped = Math.max(0.0, Math.min(1.0, progress));
  return zStart + clamped * (zEnd - zStart);
}

/**
 * Determina cuál colección está activa según la coordenada Z actual de la cámara.
 */
export function getActiveCollectionIndex(cameraZ: number, totalCount: number): number {
  if (totalCount <= 0) return 0;

  let closestIndex = 0;
  let minDiff = Infinity;

  for (let i = 0; i < totalCount; i++) {
    const hangerZ = SHIRT_Z0 - i * SHIRT_GAP;
    const diff = Math.abs(cameraZ - (hangerZ + 3.0));
    if (diff < minDiff) {
      minDiff = diff;
      closestIndex = i;
    }
  }

  return closestIndex;
}

/**
 * Calcula el progreso de scroll normalizado necesario para enfocar la colección i.
 */
export function progressForShirt(i: number, count: number): number {
  const n = Math.max(1, count);
  const lastZ = SHIRT_Z0 - (n - 1) * SHIRT_GAP;
  const camZ1 = lastZ + 3.0;
  const z = SHIRT_Z0 - i * SHIRT_GAP + 4.4;
  const clamped = Math.max(0.0, Math.min(1.0, (CAM_Z0 - z) / (CAM_Z0 - camZ1)));
  return clamped;
}

/**
 * Calcula la coordenada Y absoluta de scroll para un progreso dado.
 */
export function scrollYForProgress(
  p: number,
  track: HTMLElement,
  stage: HTMLElement,
  headerHeight: number
): number {
  const rect = track.getBoundingClientRect();
  const top = rect.top + window.scrollY;
  const scrollTotal = track.offsetHeight - stage.clientHeight;
  return top - headerHeight + p * scrollTotal;
}

/**
 * Controladores de bloqueo / desbloqueo de scroll seguros (mantenidos para retrocompatibilidad de tests).
 */
export function lockBodyScroll(): void {
  // No bloquear el scroll por defecto para preservar la capacidad del usuario
  // de liberarse de la prenda seleccionada mediante desplazamiento vertical.
}

export function unlockBodyScroll(): void {
  // Sin efecto colateral en la experiencia de pasillo inmersivo
}

/**
 * Verifica en O(1) si la coordenada UV de una intersección de Raycaster cae sobre
 * un píxel visible de la silueta de la prenda (Alpha >= threshold), ignorando espacios transparentes.
 */
export function isUvHitOnAlphaMask(
  uv?: Vector2,
  alphaMask?: Uint8Array,
  maskSize: number = 64,
  threshold: number = 20
): boolean {
  if (!alphaMask || !uv || maskSize <= 0 || alphaMask.length < maskSize * maskSize) {
    return true;
  }
  const u = Math.max(0, Math.min(0.9999, uv.x));
  const v = Math.max(0, Math.min(0.9999, uv.y));
  const col = Math.floor(u * maskSize);
  const row = Math.floor((1 - v) * maskSize);
  return alphaMask[row * maskSize + col] >= threshold;
}

/**
 * Detección por puntero (Raycasting) sobre colisionadores de prendas y perchas (FR-010),
 * filtrando áreas transparentes alrededor de la silueta mediante alphaMask.
 */
export function detectRaycastHit(
  clientX: number,
  clientY: number,
  canvasRect: DOMRect,
  camera: Camera,
  meshes: Mesh[]
): number | null {
  if (meshes.length === 0) return null;

  const mouse = new Vector2(
    ((clientX - canvasRect.left) / canvasRect.width) * 2 - 1,
    -((clientY - canvasRect.top) / canvasRect.height) * 2 + 1
  );

  const raycaster = new Raycaster();
  raycaster.setFromCamera(mouse, camera);

  const intersects = raycaster.intersectObjects(meshes, false);
  for (const intersect of intersects) {
    const hit = intersect.object;
    const uData = hit.userData || {};
    if (!isUvHitOnAlphaMask(intersect.uv, uData.alphaMask, uData.maskSize)) {
      continue;
    }
    if (typeof uData.collectionIndex === 'number') {
      return uData.collectionIndex;
    }
    if (typeof uData.idx === 'number') {
      return uData.idx;
    }
  }

  return null;
}

export interface MarkersControllerCallbacks {
  onSelectCollection: (index: number) => void;
}

/**
 * Controlador de marcadores laterales (.ticks) conforme al prototipo original de lujo.
 */
export class MarkersController {
  private container: HTMLElement | null = null;
  private tabs: HTMLElement[] = [];
  private callbacks: MarkersControllerCallbacks;

  constructor(callbacks: MarkersControllerCallbacks) {
    this.callbacks = callbacks;
  }

  public init(containerId: string = 'ticks'): void {
    this.container = document.getElementById(containerId) || document.getElementById('drop-gallery-markers');
    if (!this.container) return;

    this.tabs = Array.from(this.container.querySelectorAll<HTMLElement>('.tick, [role="tab"]'));
    this.attachEventListeners();
  }

  private attachEventListeners(): void {
    this.tabs.forEach((tab, index) => {
      tab.addEventListener('click', (e) => {
        this.setActive(index);
        trackCollectionFocus(index);
        this.callbacks.onSelectCollection(index);
      });

      tab.addEventListener('keydown', (e) => {
        let newIndex = index;
        if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
          e.preventDefault();
          newIndex = Math.max(0, index - 1);
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
          e.preventDefault();
          newIndex = Math.min(this.tabs.length - 1, index + 1);
        } else if (e.key === 'Home') {
          e.preventDefault();
          newIndex = 0;
        } else if (e.key === 'End') {
          e.preventDefault();
          newIndex = this.tabs.length - 1;
        }

        if (newIndex !== index) {
          this.setActive(newIndex);
          this.tabs[newIndex]?.focus();
          trackCollectionFocus(newIndex);
          this.callbacks.onSelectCollection(newIndex);
        }
      });
    });
  }

  public setActive(index: number): void {
    this.tabs.forEach((tab, i) => {
      const isSelected = i === index;
      tab.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      if (isSelected) {
        tab.classList.add('is-active');
        tab.classList.add('active');
      } else {
        tab.classList.remove('is-active');
        tab.classList.remove('active');
      }
    });
  }

  public setSelected(index: number | null): void {
    this.tabs.forEach((tab, i) => {
      if (i === index) {
        tab.classList.add('is-selected');
      } else {
        tab.classList.remove('is-selected');
      }
    });
  }
}

/**
 * Telemetría y Analítica en Capa dataLayer (T033)
 */
export function pushTelemetryEvent(event: string, payload: Record<string, any> = {}): void {
  if (typeof window === 'undefined') return;
  (window as any).dataLayer = (window as any).dataLayer || [];
  (window as any).dataLayer.push({
    event,
    timestamp: Date.now(),
    ...payload,
  });
}

export function trackHangerClick(collectionIndex: number, metadata: Record<string, any> = {}): void {
  pushTelemetryEvent('gallery_hanger_click', {
    collection_index: collectionIndex,
    ...metadata,
  });
}

export function trackCollectionFocus(collectionIndex: number, metadata: Record<string, any> = {}): void {
  pushTelemetryEvent('gallery_collection_focus', {
    collection_index: collectionIndex,
    ...metadata,
  });
}

export function trackDrawerOpen(
  collectionIndex: number,
  collectionSlug?: string,
  metadata: Record<string, any> = {}
): void {
  pushTelemetryEvent('gallery_drawer_open', {
    collection_index: collectionIndex,
    collection_slug: collectionSlug,
    ...metadata,
  });
}

export function trackDrawerClose(metadata: Record<string, any> = {}): void {
  pushTelemetryEvent('gallery_drawer_close', {
    ...metadata,
  });
}
