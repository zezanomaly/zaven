/**
 * Escenario tridimensional del pasillo de colecciones de ZAVEN.
 * Feature Branch: 021-immersive-drop-gallery
 * Requerimientos: FR-008, FR-009, FR-015
 * Equivalencia funcional completa con perchero-luxury.html adaptada a colecciones.
 */

import * as THREE from 'three';
import type { StageConfigContract, Vector3D, CollectionItem3D, ProcessedGarmentAsset } from './types';
import {
  createLuxuryGarmentMaterial,
  createDefaultSilhouetteMask,
  DEFAULT_MASK_SIZE,
} from './textures';

export const ROOM_H = 3.6;
export const RAIL_Y = 2.25;
export const CAM_Y = 1.15;
export const SHIRT_W = 1.85;
export const SHIRT_H = 1.85;
export const HANGER_ATTACH = -0.44;
export const HANG_C = -(HANGER_ATTACH - SHIRT_H / 2); // 1.365
export const SHIRT_TOTAL_H = 0.44 + SHIRT_H; // 2.29
export const SHIRT_Z0 = -3.6;
export const SHIRT_GAP = 2.15;
export const FOCUS_D = 4.0;
export const CAM_Z0 = 5.0;
export const ROOM_FRONT = 10.0;
export const ACCENT = 0xC4A672;
export const PAPER = 0x0D0C0B;

export const STAGE_CONFIG: StageConfigContract = {
  trackHeightDesktop: '660vh',
  trackHeightMobile: '560svh',
  cameraZStart: CAM_Z0,
  cameraZEnd: -18.0,
  cameraFovDesktop: 54,
  cameraFovMobile: 68,
  railSpacingX: 2.0,
  railHeightY: RAIL_Y,
  hangerSpacingZ: SHIRT_GAP,
  planeDimension: SHIRT_W,
  fogNear: 5.0,
  fogFar: 24.0,
  maxVramBytes: 67108864, // 64 MB
  maxAnisotropyMobile: 4,
  maxAnisotropyDesktop: 8,
  maxDpr: 2.0,
  lazyLoadZDistance: 8.0,
  lazyLoadBufferCount: 2,
};

export function calculateHangerPosition(index: number): Vector3D {
  const isLeft = index % 2 === 0;
  return {
    x: isLeft ? -STAGE_CONFIG.railSpacingX : STAGE_CONFIG.railSpacingX,
    y: STAGE_CONFIG.railHeightY,
    z: -(index * STAGE_CONFIG.hangerSpacingZ),
  };
}

export function makeHangerHookGeometry(): THREE.BufferGeometry {
  const pts = [
    [0, -0.44], [0, -0.28], [0, -0.12],
    [-0.02, -0.04], [-0.05, 0.03], [-0.03, 0.09],
    [0.03, 0.10], [0.06, 0.05], [0.05, -0.01], [0.02, -0.04]
  ].map(([x, y]) => new THREE.Vector3(x, y, 0));

  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.0095, 6, false);
}

/**
 * Construye la geometría curvada de la prenda adaptada individualmente a sus dimensiones
 * y relación de aspecto reales (width x height), sin estirar ni deformar la silueta.
 */
export function makeGarmentGeometry(
  width: number = SHIRT_W,
  height: number = SHIRT_H
): THREE.BufferGeometry {
  const safeW = Math.max(0.1, width);
  const safeH = Math.max(0.1, height);
  const geo = new THREE.PlaneGeometry(safeW, safeH, 24, 32);
  const pos = geo.attributes.position;
  const halfW = safeW / 2;
  const halfH = safeH / 2;

  for (let v = 0; v < pos.count; v++) {
    const x = pos.getX(v);
    const y = pos.getY(v);
    const nx = x / halfW;
    const ny = y / halfH;

    pos.setZ(v, (1 - nx * nx) * 0.035 + (-ny * 0.018 * (1 - nx * nx)));
    pos.setY(v, y + (-0.015 * (1 - ny * ny)));
  }

  geo.computeVertexNormals();
  return geo;
}

export interface RoomStructure {
  floor: THREE.Mesh;
  ceiling: THREE.Mesh;
  wallL: THREE.Mesh;
  wallR: THREE.Mesh;
  endWall: THREE.Mesh;
  runner: THREE.Mesh;
  goldLines: THREE.Mesh[];
  railL: THREE.Mesh;
  railR: THREE.Mesh;
  finials: THREE.Mesh[];
  brackets: Array<{ mesh: THREE.Mesh; side: number }>;
  lamps: THREE.Mesh[];
  sign?: THREE.Mesh;
  roomL: number;
  roomZC: number;
  endZ: number;
  lastZ: number;
  railEndZ: number;
  camZ1: number;
}

export function buildRoomStructure(
  scene: THREE.Scene,
  count: number,
  floorTex: THREE.Texture,
  wallTex: THREE.Texture,
  signTex?: THREE.Texture
): RoomStructure {
  const n = Math.max(1, count);
  const lastZ = SHIRT_Z0 - (n - 1) * SHIRT_GAP;
  const camZ1 = lastZ + 3.0;
  const endZ = lastZ - 5.2;
  const roomL = ROOM_FRONT - endZ;
  const roomZC = (ROOM_FRONT + endZ) / 2;

  // Las barras terminan poco después de la última camiseta, antes de llegar a la pared del fondo
  const railEndZ = lastZ - 1.1;
  const railLen = ROOM_FRONT - railEndZ;
  const railZC = (ROOM_FRONT + railEndZ) / 2;

  const basic = (opts: THREE.MeshBasicMaterialParameters) => new THREE.MeshBasicMaterial(opts);

  // Suelo
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, roomL), basic({ map: floorTex }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, roomZC);
  scene.add(floor);

  // Techo
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(1, roomL), basic({ color: 0x090807 }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, ROOM_H, roomZC);
  scene.add(ceiling);

  // Paredes
  const wallMat = basic({ map: wallTex });
  const wallL = new THREE.Mesh(new THREE.PlaneGeometry(roomL, ROOM_H), wallMat);
  wallL.rotation.y = Math.PI / 2;
  wallL.position.set(-2.6, ROOM_H / 2, roomZC);
  scene.add(wallL);

  const wallR = new THREE.Mesh(new THREE.PlaneGeometry(roomL, ROOM_H), wallMat);
  wallR.rotation.y = -Math.PI / 2;
  wallR.position.set(2.6, ROOM_H / 2, roomZC);
  scene.add(wallR);

  // Pared de fondo
  const endWall = new THREE.Mesh(new THREE.PlaneGeometry(1, ROOM_H), basic({ color: 0x12100E }));
  endWall.position.set(0, ROOM_H / 2, endZ);
  scene.add(endWall);

  // Alfombra central y líneas guía
  const runner = new THREE.Mesh(new THREE.PlaneGeometry(1.15, roomL), basic({ color: 0x3A2C1E, transparent: true, opacity: 0.9 }));
  runner.rotation.x = -Math.PI / 2;
  runner.position.set(0, 0.003, roomZC);
  scene.add(runner);

  const goldLines: THREE.Mesh[] = [];
  [-0.575, 0.575].forEach((x) => {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.022, roomL), basic({ color: ACCENT, transparent: true, opacity: 0.55 }));
    line.rotation.x = -Math.PI / 2;
    line.position.set(x, 0.005, roomZC);
    scene.add(line);
    goldLines.push(line);
  });

  // Lámparas cenitales
  const lamps: THREE.Mesh[] = [];
  const lampMat = basic({ color: 0xF6E6C4 });
  const lampGeo = new THREE.BoxGeometry(0.34, 0.03, 2.2);
  for (let z = 7; z > endZ + 1; z -= 4.2) {
    const lamp = new THREE.Mesh(lampGeo, lampMat);
    lamp.position.set(0, ROOM_H - 0.02, z);
    scene.add(lamp);
    lamps.push(lamp);
  }

  // Rieles de latón acotados hasta después de la última camiseta
  const railMat = new THREE.MeshStandardMaterial({ color: 0xA68B58, metalness: 0.35, roughness: 0.35 });
  const railGeo = new THREE.CylinderGeometry(0.04, 0.04, railLen, 24);
  const railL = new THREE.Mesh(railGeo, railMat);
  const railR = new THREE.Mesh(railGeo, railMat);
  railL.rotation.x = Math.PI / 2;
  railL.position.set(-1.72, RAIL_Y, railZC);
  scene.add(railL);
  railR.rotation.x = Math.PI / 2;
  railR.position.set(1.72, RAIL_Y, railZC);
  scene.add(railR);

  // Remates esféricos dorados tipo joyería en la punta de cada barra
  const finialMat = new THREE.MeshStandardMaterial({ color: ACCENT, metalness: 0.45, roughness: 0.28 });
  const finialGeo = new THREE.SphereGeometry(0.072, 24, 18);
  const finials: THREE.Mesh[] = [];
  [-1, 1].forEach((side) => {
    const finial = new THREE.Mesh(finialGeo, finialMat);
    finial.position.set(side * 1.72, RAIL_Y, railEndZ);
    scene.add(finial);
    finials.push(finial);
  });

  // Soportes / brackets a las paredes (sin sobrepasar el extremo de las barras)
  const brackets: Array<{ mesh: THREE.Mesh; side: number }> = [];
  const brGeo = new THREE.CylinderGeometry(0.022, 0.022, 1, 10);
  for (let z = 6; z >= railEndZ + 0.25; z -= 4.3) {
    [-1, 1].forEach((side) => {
      const m = new THREE.Mesh(brGeo, railMat);
      m.rotation.z = Math.PI / 2;
      m.position.set(side * 2, RAIL_Y, z);
      scene.add(m);
      brackets.push({ mesh: m, side });
    });
  }

  // Cartel de fin de pasillo
  let sign: THREE.Mesh | undefined;
  if (signTex) {
    sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), basic({ map: signTex, transparent: true }));
    sign.position.set(0, 1.9, endZ + 0.015);
    scene.add(sign);
  }

  return {
    floor, ceiling, wallL, wallR, endWall, runner, goldLines, railL, railR, finials,
    brackets, lamps, sign, roomL, roomZC, endZ, lastZ, railEndZ, camZ1,
  };
}

export function createCollectionItem(
  collection: { slug: string; name: string; description?: string; products?: any[] },
  idx: number,
  texture: THREE.Texture,
  blobTex: THREE.Texture,
  hangerGeo: THREE.BufferGeometry,
  hangerMat: THREE.Material,
  _sharedGarmentGeo: THREE.BufferGeometry,
  _sharedHitGeo: THREE.BufferGeometry,
  hitMat: THREE.Material,
  ringGeo: THREE.BufferGeometry,
  discGeo: THREE.BufferGeometry,
  scene: THREE.Scene,
  hitMeshes: THREE.Mesh[],
  representativeProduct?: any
): CollectionItem3D {
  const side = idx % 2 === 0 ? -1 : 1;
  const z = SHIRT_Z0 - idx * SHIRT_GAP;

  const garmentAsset = texture?.userData?.garmentAsset as ProcessedGarmentAsset | undefined;
  const garmentWidth = garmentAsset?.width ?? SHIRT_W;
  const garmentHeight = garmentAsset?.height ?? SHIRT_H;
  const alphaMask = garmentAsset?.alphaMask ?? createDefaultSilhouetteMask(DEFAULT_MASK_SIZE);
  const maskSize = garmentAsset?.maskSize ?? DEFAULT_MASK_SIZE;
  const shadowTex = garmentAsset?.shadowTexture ?? blobTex;
  const previewUrl = garmentAsset?.previewDataUrl;

  const group = new THREE.Group();
  const pivot = new THREE.Group();
  group.add(pivot);

  const hook = new THREE.Mesh(hangerGeo, hangerMat);
  hook.userData = { idx, collectionIndex: idx, slug: collection.slug, isHook: true };
  group.add(hook);

  // Material configurado para transparencia real sin fondos ni artefactos de borde
  const mat = new THREE.MeshStandardMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.02,
    depthWrite: true,
    opacity: 0, // Inicia en 0 para transición suave de opacidad al estar lista
    side: THREE.DoubleSide,
    roughness: 0.88,
    metalness: 0,
  });

  // Geometría individual adaptada a la relación de aspecto real de la prenda
  const itemGarmentGeo = makeGarmentGeometry(garmentWidth, garmentHeight);
  const meshCenterY = HANGER_ATTACH - garmentHeight / 2;

  const mesh = new THREE.Mesh(itemGarmentGeo, mat);
  mesh.position.y = meshCenterY;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.userData = {
    idx,
    collectionIndex: idx,
    slug: collection.slug,
    alphaMask,
    maskSize,
  };
  pivot.add(mesh);

  // Sombra suave basada en la silueta real de la prenda (se desplaza con pivot/group)
  const silhouetteShadowGeo = new THREE.PlaneGeometry(garmentWidth * 1.18, garmentHeight * 1.18);
  const silhouetteShadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const silhouetteShadow = new THREE.Mesh(silhouetteShadowGeo, silhouetteShadowMat);
  silhouetteShadow.position.set(-side * 0.02, meshCenterY - 0.03, -0.055);
  silhouetteShadow.renderOrder = -1;
  pivot.add(silhouetteShadow);

  // Colisionador ajustado a las dimensiones reales de la prenda y validado por máscara alfa
  const itemHitGeo = new THREE.PlaneGeometry(garmentWidth, garmentHeight);
  const hit = new THREE.Mesh(itemHitGeo, hitMat);
  hit.position.set(0, meshCenterY, 0.025);
  hit.userData = {
    idx,
    collectionIndex: idx,
    slug: collection.slug,
    alphaMask,
    maskSize,
  };
  pivot.add(hit);
  hitMeshes.push(hit);

  group.position.set(side * 1.72, RAIL_Y, z);
  scene.add(group);

  // Sombra de silueta proyectada en pared y sombra de contacto en el suelo (independientes por prenda)
  const wallBlobMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const wallBlobGeo = new THREE.PlaneGeometry(garmentWidth * 1.2, garmentHeight * 1.2);
  const wallBlob = new THREE.Mesh(wallBlobGeo, wallBlobMat);
  wallBlob.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
  wallBlob.position.set(side * 2.58, RAIL_Y + meshCenterY * 0.82, z);
  scene.add(wallBlob);

  const floorBlobMat = new THREE.MeshBasicMaterial({
    map: blobTex,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  const floorBlobGeo = new THREE.PlaneGeometry(garmentWidth * 1.05, 1.45);
  const floorBlob = new THREE.Mesh(floorBlobGeo, floorBlobMat);
  floorBlob.rotation.x = -Math.PI / 2;
  floorBlob.position.set(side * 1.72, 0.006, z);
  scene.add(floorBlob);

  const ringMat = new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0, depthWrite: false });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(side * 1.72, 0.012, z);
  scene.add(ring);

  const discMat = new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0, depthWrite: false });
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.set(side * 1.72, 0.01, z);
  scene.add(disc);

  return {
    idx,
    slug: collection.slug,
    name: collection.name,
    description: collection.description || '',
    side,
    z,
    group,
    pivot,
    mesh,
    mat,
    wallBlob,
    floorBlob,
    silhouetteShadow,
    ring,
    disc,
    emph: 0,
    ringV: 0,
    garmentWidth,
    garmentHeight,
    alphaMask,
    maskSize,
    loaded: true,
    loadOpacity: 0,
    previewUrl,
    representativeProduct,
  };
}

export interface AisleElements {
  hangers: THREE.Group[];
  clothingMeshes: THREE.Mesh[];
  rails: THREE.Mesh[];
  floor: THREE.Mesh;
  lights: THREE.Light[];
  cleanup: () => void;
}

export function buildAisleStage(
  scene: THREE.Scene,
  countOrItems: number | Array<{ name: string; slug?: string }>
): AisleElements {
  const count = typeof countOrItems === 'number' ? countOrItems : countOrItems.length;
  const collections = typeof countOrItems === 'number' ? [] : countOrItems;

  const hangers: THREE.Group[] = [];
  const clothingMeshes: THREE.Mesh[] = [];
  const rails: THREE.Mesh[] = [];
  const lights: THREE.Light[] = [];

  scene.fog = new THREE.Fog(PAPER, STAGE_CONFIG.fogNear, STAGE_CONFIG.fogFar);
  scene.background = new THREE.Color(PAPER);

  const ambientLight = new THREE.AmbientLight(0xFFF6E8, 1.0);
  scene.add(ambientLight);
  lights.push(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0xFFFAF0, 0xCDBFA6, 1.1);
  scene.add(hemiLight);
  lights.push(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xFFF1DC, 2.1);
  dirLight.position.set(2, 6, 6);
  dirLight.castShadow = true;
  scene.add(dirLight);
  lights.push(dirLight);

  const floorGeo = new THREE.PlaneGeometry(1, 40);
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x161310 });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const railGeo = new THREE.CylinderGeometry(0.04, 0.04, 40, 24);
  const railMat = new THREE.MeshStandardMaterial({ color: 0xA68B58, metalness: 0.35, roughness: 0.35 });
  const leftRail = new THREE.Mesh(railGeo, railMat);
  leftRail.rotation.x = Math.PI / 2;
  leftRail.position.set(-1.72, RAIL_Y, 0);
  scene.add(leftRail);
  rails.push(leftRail);

  const rightRail = new THREE.Mesh(railGeo, railMat);
  rightRail.rotation.x = Math.PI / 2;
  rightRail.position.set(1.72, RAIL_Y, 0);
  scene.add(rightRail);
  rails.push(rightRail);

  const hookGeo = makeHangerHookGeometry();
  const hookMat = new THREE.MeshStandardMaterial({ color: ACCENT, metalness: 0.4, roughness: 0.35 });
  const garmentGeo = makeGarmentGeometry();

  for (let i = 0; i < count; i++) {
    const hangerGroup = new THREE.Group();
    const side = i % 2 === 0 ? -1 : 1;
    const z = SHIRT_Z0 - i * SHIRT_GAP;
    hangerGroup.position.set(side * 1.72, RAIL_Y, z);

    const pivot = new THREE.Group();
    hangerGroup.add(pivot);

    const hook = new THREE.Mesh(hookGeo, hookMat);
    hangerGroup.add(hook);

    const title = collections[i]?.name || 'ZAVEN';
    const mat = createLuxuryGarmentMaterial(title);
    const mesh = new THREE.Mesh(garmentGeo, mat);
    mesh.position.y = HANGER_ATTACH - SHIRT_H / 2;
    mesh.userData = { collectionIndex: i };
    pivot.add(mesh);

    hangerGroup.userData = {
      basePos: new THREE.Vector3(side * 1.72, RAIL_Y, z),
      side,
      pivot,
    };

    scene.add(hangerGroup);
    hangers.push(hangerGroup);
    clothingMeshes.push(mesh);
  }

  const cleanup = () => {
    floorGeo.dispose();
    floorMat.dispose();
    railGeo.dispose();
    railMat.dispose();
    hookGeo.dispose();
    hookMat.dispose();
    garmentGeo.dispose();
    clothingMeshes.forEach((m) => {
      m.geometry.dispose();
      if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
      else m.material.dispose();
    });
    scene.clear();
  };

  return { hangers, clothingMeshes, rails, floor, lights, cleanup };
}
