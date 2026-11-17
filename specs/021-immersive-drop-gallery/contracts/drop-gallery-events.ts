/**
 * Contratos de eventos, telemetría y ciclo de vida para la Drop Gallery Inmersiva 3D.
 * Feature Branch: 021-immersive-drop-gallery
 * Basado en la especificación formal specs/021-immersive-drop-gallery/spec.md
 */

import type { CollectionAisleContract, EngineStatus, DrawerStatus } from './drop-gallery-types';

export interface GalleryScrollProgressEvent {
  progress: number; // [0.0, 1.0]
  cameraZ: number; // Mapeado de 5.0 a -18.0
  activeCollectionIndex: number;
}

export interface CollectionSelectEvent {
  collection: CollectionAisleContract;
  trigger: 'raycast' | 'marker' | 'keyboard' | 'nav_button';
  timestamp: string;
}

export interface DrawerStateChangeEvent {
  status: DrawerStatus;
  activeCollectionId?: string;
  durationMs: number;
}

export interface EngineLifecycleEvent {
  status: EngineStatus;
  fps?: number;
  dpr?: number;
  vramEstimatedMb?: number;
  reason?: 'viewport_exit' | 'viewport_enter' | 'tab_hidden' | 'tab_visible' | 'unmount' | 'fps_degraded';
}

export interface DropGalleryComponentApi {
  /** Inicializa la escena 3D o activa fallback si WebGL no está disponible */
  init(container: HTMLElement): Promise<void>;
  
  /** Enfoca una colección específica por su índice ordinal */
  focusCollection(index: number): void;
  
  /** Cierra la ficha informativa y reanuda el recorrido libre */
  closeDrawer(): void;
  
  /** Pausa el render loop manualmente */
  pause(): void;
  
  /** Reanuda el render loop */
  resume(): void;
  
  /** Destruye y libera la escena, context singleton, listeners y geometrías */
  destroy(): void;
}
