/**
 * Motor WebGL, cámara, iluminación y cinemática inmersiva para Drop Gallery.
 * Feature Branch: 021-immersive-drop-gallery
 * Requerimientos: FR-009, FR-010, FR-015, FR-018, FR-019, FR-020, SC-005
 * Equivalencia funcional completa con perchero-luxury.html.
 */

import {
  AmbientLight,
  CircleGeometry,
  Clock,
  Color,
  DirectionalLight,
  DoubleSide,
  Fog,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NoToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  RingGeometry,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import {
  ACCENT,
  STAGE_CONFIG,
  ROOM_H,
  RAIL_Y,
  CAM_Y,
  SHIRT_W,
  SHIRT_H,
  HANGER_ATTACH,
  HANG_C,
  SHIRT_TOTAL_H,
  SHIRT_Z0,
  SHIRT_GAP,
  FOCUS_D,
  CAM_Z0,
  ROOM_FRONT,
  PAPER,
  buildRoomStructure,
  createCollectionItem,
  makeHangerHookGeometry,
  makeGarmentGeometry,
  type RoomStructure,
  type AisleElements,
} from './aisle';
import {
  createFloorTexture,
  createWallTexture,
  createBlobTexture,
  buildSignTexture,
  makeCollectionTexture,
  type EndWallSignConfig,
} from './textures';
import { isUvHitOnAlphaMask } from './interaction';
import type { EngineStatus, ViewLayout, FocusLayout, CollectionItem3D } from './types';
import type { CollectionWithProducts } from './drawer';

export function clamp(v: number, a: number, b: number): number {
  return Math.min(b, Math.max(a, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function damp(a: number, b: number, lambda: number, dt: number): number {
  return a + (b - a) * (1 - Math.exp(-lambda * dt));
}

export function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function isWebGLSupported(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl') ||
      canvas.getContext('webgl2') ||
      canvas.getContext('experimental-webgl');
    return !!(gl && typeof (gl as WebGLRenderingContext).getParameter === 'function');
  } catch {
    return false;
  }
}

export function checkPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export class WebGLRendererSingleton {
  private static instance: WebGLRenderer | null = null;
  private static currentContainer: HTMLElement | null = null;

  public static getInstance(container?: HTMLElement, canvas?: HTMLCanvasElement): WebGLRenderer {
    const existingCanvas =
      canvas ||
      (container && typeof container.querySelector === 'function'
        ? (container.querySelector('canvas') as HTMLCanvasElement | null)
        : null) ||
      undefined;

    if (!this.instance) {
      this.instance = new WebGLRenderer({
        canvas: existingCanvas,
        antialias: true,
        powerPreference: 'high-performance',
      });
      const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2.0) : 1;
      this.instance.setPixelRatio(dpr);
      this.instance.outputColorSpace = SRGBColorSpace;
      this.instance.toneMapping = NoToneMapping;
    }

    if (container && this.currentContainer !== container) {
      if (this.instance.domElement.parentElement !== container) {
        if (this.instance.domElement.parentElement) {
          this.instance.domElement.parentElement.removeChild(this.instance.domElement);
        }
        container.appendChild(this.instance.domElement);
      }
      this.currentContainer = container;
    }

    return this.instance;
  }

  public static hasInstance(): boolean {
    return this.instance !== null;
  }

  public static resize(width: number, height: number): void {
    if (this.instance) {
      this.instance.setSize(width, height, false);
    }
  }

  public static setDpr(dpr: number): void {
    if (this.instance) {
      this.instance.setPixelRatio(dpr);
    }
  }

  public static dispose(): void {
    if (this.instance) {
      if (this.instance.domElement.parentElement && !this.instance.domElement.id) {
        this.instance.domElement.parentElement.removeChild(this.instance.domElement);
      }
      this.instance.dispose();
      this.instance = null;
      this.currentContainer = null;
    }
  }
}

export interface EngineOptions {
  onStatusChange?: (status: EngineStatus) => void;
  onFocusChange?: (collectionIndex: number | null) => void;
  onActiveChange?: (activeIndex: number) => void;
  onFpsDegraded?: (fps: number) => void;
}

export class DropGalleryEngine {
  public scene: Scene;
  public camera: PerspectiveCamera;
  public renderer: WebGLRenderer;

  public readonly container: HTMLElement;
  public readonly stageElement: HTMLElement;
  public readonly trackElement: HTMLElement;
  public collections: CollectionWithProducts[];

  public roomStructure: RoomStructure | null = null;
  public items: CollectionItem3D[] = [];
  public hitMeshes: Mesh[] = [];

  // Configuración de vista y enfoque responsivo
  public view: ViewLayout = {
    w: 1,
    h: 1,
    narrow: false,
    aisleHalf: 2.6,
    railX: 1.72,
    restAngle: 1.0,
    baseScale: 0.82,
  };
  public focus: FocusLayout = {
    scale: 1.1,
    xOff: 0,
    yOff: 0,
  };

  // Variables cinemáticas de animación
  public prog: number = 0;
  public targetProg: number = 0;
  public camZ: number = CAM_Z0;
  public camZ1: number = -18.0;
  public walk: number = 0;
  public selIdx: number = -1;
  public hoverIdx: number = -1;
  public nearestIdx: number = 0;
  public uiActive: number = -1;
  public tagIdx: number = -2;
  public selScroll: number = 0;
  public programmatic: boolean = false;
  public inView: boolean = true;
  public ready: boolean = false;

  // Puntero y paralaje
  public pointer: Vector2 = new Vector2(0, 0);
  public pointerInside: boolean = false;
  public parX: number = 0;
  public parY: number = 0;
  public isPointerDown: boolean = false;

  private clock: Clock = new Clock();
  private raycaster: Raycaster = new Raycaster();
  private tmpV: Vector3 = new Vector3();
  private rafId: number | null = null;
  private isRunning: boolean = false;
  private options: EngineOptions;
  private endWallSignVersion: number = 0;

  // Elementos DOM para sincronización UI
  public tagElement: HTMLElement | null = null;
  public tagNameElement: HTMLElement | null = null;
  public tagPriceElement: HTMLElement | null = null;
  public tagCtaElement: HTMLElement | null = null;
  public counterNowElement: HTMLElement | null = null;
  public counterTotalElement: HTMLElement | null = null;

  // Retrocompatibilidad con la API existente
  public aisleElements: AisleElements = {
    hangers: [],
    clothingMeshes: [],
    rails: [],
    floor: new Mesh(),
    lights: [],
    cleanup: () => {},
  };

  constructor(
    container: HTMLElement,
    collectionsData: CollectionWithProducts[] | number | any,
    options: EngineOptions = {},
    canvas?: HTMLCanvasElement
  ) {
    this.container = container;
    this.stageElement = (typeof container.closest === 'function'
      ? (container.closest('.drop-gallery-stage, .aisle__stage') as HTMLElement | null)
      : null) || container;
    this.trackElement = (typeof container.closest === 'function'
      ? (container.closest('.drop-gallery-track, .aisle__track') as HTMLElement | null)
      : null) || container;
    this.options = options;

    if (Array.isArray(collectionsData)) {
      this.collections = collectionsData;
    } else {
      this.collections = [];
    }

    this.scene = new Scene();
    this.scene.background = new Color(PAPER);
    this.scene.fog = new Fog(PAPER, 5, 24);

    const aspect = container.clientWidth / (container.clientHeight || 1);
    this.camera = new PerspectiveCamera(54, aspect, 0.1, 80);
    this.camera.rotation.order = 'YXZ';
    this.camera.position.set(0, CAM_Y, CAM_Z0);

    this.renderer = WebGLRendererSingleton.getInstance(container, canvas);
    this.setupLights();
    this.bindDomElements();
  }

  private setupLights(): void {
    const ambient = new AmbientLight(0xFFF6E8, 1.0);
    this.scene.add(ambient);

    const hemi = new HemisphereLight(0xFFFAF0, 0xCDBFA6, 1.1);
    this.scene.add(hemi);

    const keyLight = new DirectionalLight(0xFFF1DC, 2.1);
    keyLight.position.set(2, 6, 6);
    this.scene.add(keyLight);

    this.aisleElements.lights = [ambient, hemi, keyLight];
  }

  private bindDomElements(): void {
    this.tagElement = document.getElementById('tag');
    if (this.tagElement && typeof this.tagElement.querySelector === 'function') {
      this.tagNameElement = this.tagElement.querySelector('.tag__name');
      this.tagPriceElement = this.tagElement.querySelector('.tag__price');
      this.tagCtaElement = this.tagElement.querySelector('.tag__cta');
    }
    this.counterNowElement = document.getElementById('counterNow');
    this.counterTotalElement = document.getElementById('counterTotal');
    if (this.counterTotalElement && this.collections.length > 0) {
      this.counterTotalElement.textContent = pad(this.collections.length);
    }
  }

  public async buildScene(
    resolvedTextureUrls: Array<string | string[]> = [],
    endWallConfig?: EndWallSignConfig
  ): Promise<void> {
    const count = this.collections.length;
    const floorTex = createFloorTexture(this.renderer);
    const wallTex = createWallTexture(40, ROOM_H, this.renderer);
    const blobTex = createBlobTexture(this.renderer);
    const signTex = await buildSignTexture(this.renderer, endWallConfig);

    this.roomStructure = buildRoomStructure(this.scene, count, floorTex, wallTex, signTex);
    this.camZ1 = this.roomStructure.camZ1;

    // Recursos compartidos para perchas
    const hangerGeo = makeHangerHookGeometry();
    const hangerMat = new MeshStandardMaterial({ color: ACCENT, metalness: 0.4, roughness: 0.35 });
    const garmentGeo = makeGarmentGeometry();
    const hitGeo = new PlaneGeometry(1.25, 1.5);
    const hitMat = new MeshBasicMaterial({ visible: false, side: DoubleSide });
    const ringGeo = new RingGeometry(0.62, 0.665, 72);
    const discGeo = new CircleGeometry(0.62, 48);

    // Cargar texturas de cada colección en paralelo
    const textures = await Promise.all(
      this.collections.map((col, i) => {
        const entry = resolvedTextureUrls[i];
        const urls = Array.isArray(entry) ? entry : entry ? [entry] : [];
        const [primaryUrl = '', ...fallbackUrls] = urls;
        return makeCollectionTexture(primaryUrl, col.name, this.renderer, 1024, fallbackUrls);
      })
    );

    this.items = [];
    this.hitMeshes = [];
    this.collections.forEach((col, i) => {
      const item = createCollectionItem(
        col,
        i,
        textures[i],
        blobTex,
        hangerGeo,
        hangerMat,
        garmentGeo,
        hitGeo,
        hitMat,
        ringGeo,
        discGeo,
        this.scene,
        this.hitMeshes,
        col.representativeProduct
      );
      if (item.previewUrl) {
        (col as any).previewDataUrl = item.previewUrl;
      }
      this.items.push(item);
    });

    // Conectar mallas para la retrocompatibilidad
    this.aisleElements.hangers = this.items.map((it) => it.group);
    this.aisleElements.clothingMeshes = this.items.map((it) => it.mesh);
    this.aisleElements.rails = [this.roomStructure.railL, this.roomStructure.railR];
    this.aisleElements.floor = this.roomStructure.floor;

    this.applyLayout(true);
    this.syncUI(0);
    this.ready = true;
    this.options.onStatusChange?.('rendering');
  }

  public applyLayout(snap: boolean = false): void {
    const w = this.stageElement.clientWidth || window.innerWidth;
    const h = this.stageElement.clientHeight || window.innerHeight;
    if (!w || !h) return;

    this.view.w = w;
    this.view.h = h;
    this.view.narrow = w < 820;

    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = this.view.narrow ? (this.camera.aspect < 0.75 ? 68 : 60) : 54;
    this.camera.updateProjectionMatrix();

    const ah = this.view.narrow ? 1.55 : 2.6;
    this.view.aisleHalf = ah;
    this.view.railX = ah - (this.view.narrow ? 0.62 : 0.88);
    this.view.restAngle = this.view.narrow ? 0.85 : 1.0;
    this.view.baseScale = this.view.narrow ? 0.74 : 0.82;

    // Cálculo trigonométrico de foco (prenda seleccionada) centrado en el eje del escenario
    const visH = 2 * FOCUS_D * Math.tan((this.camera.fov * Math.PI) / 360);
    const visW = visH * this.camera.aspect;
    const frac = this.view.narrow ? 0.38 : 0.66;

    this.focus.scale = Math.min(
      (visH * frac) / SHIRT_TOTAL_H,
      (visW * (this.view.narrow ? 0.72 : 0.5)) / SHIRT_W
    );
    this.focus.xOff = 0;
    this.focus.yOff = this.view.narrow ? visH * 0.2 : visH * 0.015;

    // Actualizar dimensiones de la sala
    if (this.roomStructure) {
      const rs = this.roomStructure;
      rs.wallL.position.x = -ah;
      rs.wallR.position.x = ah;
      rs.floor.scale.x = ah * 2;
      rs.ceiling.scale.x = ah * 2;
      rs.endWall.scale.x = ah * 2;
      if (rs.floor.material && (rs.floor.material as MeshStandardMaterial).map) {
        (rs.floor.material as MeshStandardMaterial).map!.repeat.set((ah * 2) / 1.4, rs.roomL / 5);
      }
      rs.railL.position.x = -this.view.railX;
      rs.railR.position.x = this.view.railX;
      if (rs.finials && rs.finials.length >= 2) {
        rs.finials[0].position.x = -this.view.railX;
        rs.finials[1].position.x = this.view.railX;
      }
      rs.brackets.forEach((b) => {
        b.mesh.position.x = (b.side * (this.view.railX + ah)) / 2;
        b.mesh.scale.y = ah - this.view.railX;
      });
    }

    // Actualizar posiciones de elementos
    this.items.forEach((s) => {
      const rx = s.side * this.view.railX;
      s.ring.position.x = rx;
      s.disc.position.x = rx;
      s.floorBlob.position.x = rx;
      s.wallBlob.position.x = s.side * (ah - 0.012);
      if (snap) {
        s.group.position.set(rx, RAIL_Y, s.z);
        s.group.scale.setScalar(this.view.baseScale);
        s.pivot.rotation.y = -s.side * this.view.restAngle;
      }
    });
  }

  public setScrollProgress(progress: number): void {
    this.targetProg = clamp(progress, 0, 1);
  }

  public select(index: number, options: { focusInfo?: boolean } = {}): void {
    if (index < 0 || index >= this.items.length) return;
    this.selIdx = index;
    this.selScroll = window.scrollY;
    this.options.onFocusChange?.(index);
  }

  public deselect(): void {
    if (this.selIdx < 0) return;
    this.selIdx = -1;
    this.options.onFocusChange?.(null);
  }

  public focusCollection(index: number | null): void {
    if (index === null) {
      this.deselect();
    } else {
      this.select(index);
    }
  }

  public syncUI(idx: number): void {
    if (idx === this.uiActive || idx < 0 || idx >= this.collections.length) return;
    this.uiActive = idx;
    if (this.counterNowElement) {
      this.counterNowElement.textContent = pad(idx + 1);
    }
    this.options.onActiveChange?.(idx);
  }

  public updateTag(idx: number): void {
    if (idx === this.tagIdx) return;
    this.tagIdx = idx;

    if (!this.tagElement) return;

    if (idx < 0 || this.selIdx >= 0) {
      this.tagElement.classList.remove('is-visible');
      return;
    }

    const col = this.collections[idx];
    if (this.tagNameElement) this.tagNameElement.textContent = col.name;
    if (this.tagPriceElement) {
      const repProd = col.representativeProduct;
      if (repProd && repProd.price_cop) {
        this.tagPriceElement.textContent = `$ ${repProd.price_cop.toLocaleString('es-CO')}`;
      } else {
        const cnt = (col.products || []).length;
        this.tagPriceElement.textContent = `${cnt} prendas`;
      }
    }
    if (this.tagCtaElement) {
      const configuredActionText = this.tagElement?.dataset?.tagActionText?.trim();
      if (configuredActionText) {
        this.tagCtaElement.textContent = configuredActionText;
      } else {
        const supportsHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
        this.tagCtaElement.textContent = supportsHover ? 'Ver' : 'Toca';
      }
    }
  }

  public positionTag(): void {
    if (this.tagIdx < 0 || !this.tagElement || this.selIdx >= 0) return;

    const s = this.items[this.tagIdx];
    if (!s) return;

    this.tmpV.set(s.group.position.x, RAIL_Y + 0.14, s.group.position.z).project(this.camera);

    if (this.tmpV.z > 1 || Math.abs(this.tmpV.x) > 1.05 || this.tmpV.y > 1.05 || this.tmpV.y < -1.05) {
      this.tagElement.classList.remove('is-visible');
      return;
    }

    const sx = (this.tmpV.x * 0.5 + 0.5) * this.view.w;
    const sy = (-this.tmpV.y * 0.5 + 0.5) * this.view.h;
    this.tagElement.style.transform = `translate3d(${sx}px,${sy}px,0) translate(-50%,-100%)`;
    this.tagElement.classList.add('is-visible');
  }

  public pick(): number {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
    for (const hit of hits) {
      const uData = hit.object.userData || {};
      if (isUvHitOnAlphaMask(hit.uv, uData.alphaMask, uData.maskSize)) {
        return typeof uData.idx === 'number' ? uData.idx : -1;
      }
    }
    return -1;
  }

  public start(): void {
    if (this.isRunning) return;
    this.isRunning = true;
    this.clock.start();
    this.loop();
  }

  public pause(): void {
    if (!this.isRunning) return;
    this.isRunning = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.options.onStatusChange?.('paused');
  }

  public resume(): void {
    if (this.isRunning) return;
    this.start();
  }

  private loop = (): void => {
    if (!this.isRunning) return;
    this.rafId = requestAnimationFrame(this.loop);

    if (!this.ready || !this.inView) return;

    const dt = Math.min(0.05, this.clock.getDelta());
    const t = this.clock.elapsedTime;
    const reduceMotion = checkPrefersReducedMotion();
    const SM = reduceMotion ? 3 : 1;
    const supportsHover =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      Boolean(window.matchMedia('(hover: hover) and (pointer: fine)')?.matches);

    // Recorrido cinemático exponencial mediante damp
    const prevProg = this.prog;
    this.prog = damp(this.prog, this.targetProg, 5 * SM, dt);
    const speed = Math.abs(this.prog - prevProg) / Math.max(dt, 1e-3);
    this.camZ = lerp(CAM_Z0, this.camZ1, this.prog);
    this.walk = damp(this.walk, clamp(speed * 18, 0, 1), 8, dt);
    const bob = reduceMotion ? 0 : Math.sin(this.camZ * 2.6) * 0.022 * this.walk;

    // Paralaje con el puntero (se neutraliza en selección, dispositivos táctiles o reducción de movimiento)
    const hasSelection = this.selIdx >= 0;
    const allowParallax = !hasSelection && supportsHover && !reduceMotion && this.pointerInside;
    const tpx = allowParallax ? this.pointer.x : 0;
    const tpy = allowParallax ? this.pointer.y : 0;
    const parLambda = hasSelection ? 6.5 : 5.2;
    this.parX = damp(this.parX, tpx, parLambda, dt);
    this.parY = damp(this.parY, tpy, parLambda, dt);

    const camOffsetX = reduceMotion ? 0 : this.parX * 0.28;
    const camOffsetY = reduceMotion ? 0 : this.parY * 0.14;
    this.camera.position.set(camOffsetX, CAM_Y + bob + camOffsetY, this.camZ);
    this.camera.rotation.set(
      reduceMotion ? 0 : this.parY * 0.09,
      reduceMotion ? 0 : -this.parX * 0.16,
      0
    );

    // Detección de Hover
    if (supportsHover && this.pointerInside && !this.isPointerDown) {
      this.hoverIdx = this.pick();
    } else if (!supportsHover) {
      this.hoverIdx = -1;
    }
    this.stageElement?.classList?.toggle?.('is-hover', this.hoverIdx >= 0);

    // Colección más cercana al centro del recorrido
    let minD = Infinity;
    for (const s of this.items) {
      const d = Math.abs(s.z - (this.camZ - 4.2));
      if (d < minD) {
        minD = d;
        this.nearestIdx = s.idx;
      }
    }
    this.stageElement.classList.toggle('is-walking', this.prog > 0.012);

    const activeIdx = this.selIdx >= 0 ? this.selIdx : this.hoverIdx >= 0 ? this.hoverIdx : this.nearestIdx;
    this.syncUI(activeIdx);
    this.updateTag(this.selIdx >= 0 ? -1 : (supportsHover ? this.hoverIdx : this.nearestIdx));

    // Animación de cada colección tridimensional
    for (const s of this.items) {
      const i = s.idx;
      const isSel = i === this.selIdx;
      const isHov = i === this.hoverIdx;
      const near = !supportsHover && this.selIdx < 0 && i === this.nearestIdx;
      s.emph = damp(s.emph, isHov || near ? 1 : 0, 9 * SM, dt);

      const garmentH = s.garmentHeight || SHIRT_H;
      const itemHangC = -(HANGER_ATTACH - garmentH / 2);

      let tx: number, ty: number, tz: number, ts: number, tr: number;
      if (isSel) {
        tx = this.camera.position.x + this.focus.xOff;
        ty = CAM_Y + this.focus.yOff + itemHangC * this.focus.scale + (reduceMotion ? 0 : Math.sin(t * 1.1) * 0.02);
        tz = this.camZ - FOCUS_D;
        ts = this.focus.scale;
        tr = reduceMotion ? 0 : Math.sin(t * 0.7) * 0.1;
      } else {
        tx = s.side * this.view.railX - s.side * 0.16 * s.emph;
        ty = RAIL_Y;
        tz = s.z;
        ts = this.view.baseScale * (1 + 0.05 * s.emph);
        tr = -s.side * lerp(this.view.restAngle, this.view.restAngle * 0.5, s.emph);
      }

      const lam = (isSel ? 5 : 6) * SM;
      const g = s.group;
      g.position.x = damp(g.position.x, tx, lam, dt);
      g.position.y = damp(g.position.y, ty, lam, dt);
      g.position.z = damp(g.position.z, tz, lam, dt);
      g.scale.setScalar(damp(g.scale.x, ts, lam, dt));
      s.pivot.rotation.y = damp(s.pivot.rotation.y, tr, 5.5 * SM, dt);

      // Transición de opacidad suave al cargar y atenuación de no seleccionadas
      const isLoaded = s.loaded !== false;
      s.loadOpacity = damp(s.loadOpacity ?? 1, isLoaded ? 1 : 0, 5 * SM, dt);
      const dimT = (this.selIdx >= 0 && !isSel ? 0.25 : 1) * s.loadOpacity;
      s.mat.opacity = damp(s.mat.opacity, dimT, 6, dt);
      s.mat.color.setScalar(0.86 + 0.14 * Math.max(s.emph, isSel ? 1 : 0));
      s.mesh.renderOrder = isSel ? 5 : 0;

      // Sombra de silueta acoplada a la prenda y sombras de suelo/pared sincronizadas
      if (s.silhouetteShadow) {
        const silMat = s.silhouetteShadow.material as MeshBasicMaterial;
        const targetSilOp = (isSel ? 0.44 : 0.34) * dimT;
        silMat.opacity = damp(silMat.opacity ?? 0, targetSilOp, 6, dt);
        s.silhouetteShadow.renderOrder = isSel ? 4 : -1;
      }

      if (s.floorBlob) {
        s.floorBlob.position.x = g.position.x;
        s.floorBlob.position.z = g.position.z;
        const floorScale = g.scale.x / Math.max(0.1, this.view.baseScale);
        s.floorBlob.scale.setScalar(floorScale);
        const fMat = s.floorBlob.material as MeshBasicMaterial;
        if (fMat) {
          fMat.opacity = damp(fMat.opacity ?? 0.5, (isSel ? 0.58 : 0.46) * dimT, 6, dt);
        }
      }

      if (s.wallBlob) {
        const wMat = s.wallBlob.material as MeshBasicMaterial;
        if (wMat) {
          const railDistRatio = clamp(Math.abs(g.position.x) / Math.max(0.1, this.view.railX), 0, 1);
          wMat.opacity = 0.44 * railDistRatio * dimT;
        }
      }

      // Anillo e iluminación circular en el suelo
      const ringT = isSel ? 0.4 : isHov || near ? 1 : 0;
      s.ringV = damp(s.ringV, ringT, 8, dt);
      (s.ring.material as MeshBasicMaterial).opacity = 0.85 * s.ringV;
      (s.disc.material as MeshBasicMaterial).opacity = 0.1 * s.ringV;
    }

    this.positionTag();
    this.renderer.render(this.scene, this.camera);
  };

  /**
   * Actualiza dinámicamente la textura del mural al final del pasillo 3D
   * cuando llegan cambios en vivo desde el CMS (modo texto o imagen).
   */
  public async updateEndWallSign(config: EndWallSignConfig): Promise<void> {
    const signMesh = this.roomStructure?.sign;
    if (!signMesh) return;

    const currentVersion = (this.endWallSignVersion || 0) + 1;
    this.endWallSignVersion = currentVersion;
    const nextTex = await buildSignTexture(this.renderer, config);

    if (currentVersion !== this.endWallSignVersion) {
      nextTex.dispose();
      return;
    }

    const mat = signMesh.material as MeshBasicMaterial;
    if (!mat) {
      nextTex.dispose();
      return;
    }

    const prevTex = mat.map;
    mat.map = nextTex;
    mat.needsUpdate = true;
    if (prevTex && prevTex !== nextTex) {
      prevTex.dispose();
    }

    if (this.ready && this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public resize(width: number, height: number): void {
    this.applyLayout();
  }

  public dispose(): void {
    this.pause();
    this.hitMeshes = [];
    this.items.forEach((it) => {
      it.mesh.geometry.dispose();
      it.mat.dispose();
    });
    this.items = [];
    this.scene.clear();
    WebGLRendererSingleton.dispose();
    this.options.onStatusChange?.('disposed');
  }
}
