/**
 * Tipos y contratos TypeScript formales para la Drop Gallery Inmersiva 3D de ZAVEN.
 * Feature Branch: 021-immersive-drop-gallery
 * Basado en la especificación formal specs/021-immersive-drop-gallery/spec.md
 */

export type LaunchPhase = 'live' | 'upcoming';

export interface Vector3D {
  x: number;
  y: number;
  z: number;
}

export interface ColorItem {
  code: string;
  name: string;
  hex: string;
}

export interface RepresentativeItemContract {
  product_slug: string;
  product_name: string;
  cover_url: string;
  alt_text: string;
  aspect_ratio: number;
  price_cop: number;
  available_sizes?: string[];
  colors?: ColorItem[];
  is_backup: boolean;
}

export interface CollectionAisleContract {
  id: string; // Slug de la colección
  name: string;
  concept_summary: string;
  launch_phase: 'live';
  detail_url: string;
  order_index: number;
  representative_item: RepresentativeItemContract;
  world_position: Vector3D;
}

export interface StageConfigContract {
  trackHeightDesktop: string; // '600vh'
  trackHeightMobile: string; // '600svh'
  cameraZStart: number; // 5.0
  cameraZEnd: number; // -18.0
  cameraFovDesktop: number; // 54
  cameraFovMobile: number; // 68
  railSpacingX: number; // 2.0
  railHeightY: number; // 2.25
  hangerSpacingZ: number; // 2.15
  planeDimension: number; // 1.85
  fogNear: number; // 5.0
  fogFar: number; // 24.0
  maxVramBytes: number; // 67108864 (64MB)
  maxAnisotropyMobile: number; // 4
  maxAnisotropyDesktop: number; // 8
  maxDpr: number; // 2.0
  lazyLoadZDistance: number; // 8.0
  lazyLoadBufferCount: number; // 2
}

export interface GallerySessionStorageSchema {
  version: number;
  timestamp: number;
  selections: Record<string, string>; // { [collectionSlug]: productSlug }
}

export type EngineStatus = 
  | 'unmounted' 
  | 'initializing' 
  | 'rendering' 
  | 'paused' 
  | 'degraded_2d' 
  | 'disposed';

export type DrawerStatus = 
  | 'closed' 
  | 'opening' 
  | 'open' 
  | 'closing';
