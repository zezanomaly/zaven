/**
 * Motor de Simulación Física de Fluido Viscoso e Iluminación Óptica
 * Feature: 028-interactive-liquid-header
 * Basado en la ingeniería inversa matemática del prototipo "Header Liquid Glass v4 – Líquido viscoso.html"
 * Adaptado a la identidad cromática de ZAVEN: Radioactive Green (#DFFF00) y Graphite (#292929).
 */

import type { FluidSimulationEngine, StorefrontTheme } from '../../types/liquid-header';
import { FLUID_CONFIG } from './fluid-shaders';

const clamp = (v: number, a: number, b: number): number => Math.min(Math.max(v, a), b);
const sstep = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const hexToRgb = (h: string): [number, number, number] => {
  const clean = h.replace('#', '');
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  return [
    parseInt(clean.slice(0, 2), 16) || 239,
    parseInt(clean.slice(2, 4), 16) || 75,
    parseInt(clean.slice(4, 6), 16) || 35,
  ];
};

export class FluidEngine implements FluidSimulationEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private imgData: ImageData | null = null;

  // Parámetros de la malla física y resolución de supersampling
  private readonly GW = 200;
  private readonly GH = 12;
  private readonly N = 200 * 12;
  private readonly OW = 400;
  private readonly OH = 24;
  private readonly BASE = 0.2;

  // Constantes físicas del fluido viscoso (inercia, viscosidad, difusión y relajación)
  private readonly VISC_X = 0.968;
  private readonly VISC_Y = 0.945;
  private readonly DIFF_M = 0.07;
  private readonly DIFF_V = 0.22;
  private readonly RELAX = 0.003;

  // Búferes de simulación física (densidad y componentes vectoriales de velocidad)
  private m: Float32Array = new Float32Array(this.N).fill(this.BASE);
  private m2: Float32Array = new Float32Array(this.N);
  private vx: Float32Array = new Float32Array(this.N);
  private vy: Float32Array = new Float32Array(this.N);
  private vx2: Float32Array = new Float32Array(this.N);
  private vy2: Float32Array = new Float32Array(this.N);
  private hi: Float32Array = new Float32Array(this.OW * this.OH);

  // Cromatismo dinámico ZAVEN
  private currentTheme: StorefrontTheme = 'dark';
  private targetGlow: [number, number, number] = [223, 255, 0]; // #DFFF00 Radioactive Green
  private currentGlow: [number, number, number] = [223, 255, 0];
  private darkenFactor = 0.0;

  // Estado cinemático del cursor y suspensión energética
  private isRunning = false;
  private isSleeping = false;
  private rafId: number | null = null;
  private lastActivityTime = 0;
  private pointerInside = false;
  private pu = 0.5;
  private pv = 0.5;
  private pvx = 0;
  private pvy = 0;
  private lastPointerX: number | null = null;
  private lastPointerY: number | null = null;
  private ang = 300; // Ángulo de incidencia de la luz en grados
  private slosh = 0;

  // Especular de bisel squircle SDF
  private specCanvas: HTMLCanvasElement | null = null;
  private specCtx: CanvasRenderingContext2D | null = null;
  private rimPx: number[] = [];
  private readonly RADIUS = 20;
  private readonly BEZEL = 22;
  private readonly RIM = 3.2;

  public init(canvas: HTMLCanvasElement): boolean {
    this.canvas = canvas;
    this.canvas.width = this.OW;
    this.canvas.height = this.OH;

    try {
      this.ctx = this.canvas.getContext('2d');
      if (this.ctx && typeof this.ctx.createImageData === 'function') {
        this.imgData = this.ctx.createImageData(this.OW, this.OH);
      }
    } catch {
      // Entorno JSDOM o sin soporte directo de ImageData
    }

    // Inicializar canvas de especular de bisel (#capsule-spec) si existe en el DOM
    this.initBezelSpecular();

    // Inyección de chorros iniciales vigorosos para vitalidad visual al nacer
    setTimeout(() => {
      this.splat(0.12, 0.5, 1.1, 0, 0.5);
      this.splat(0.88, 0.5, -1.1, 0, 0.5);
      this.wakeUp();
    }, 900);

    this.resume();
    return true;
  }

  private initBezelSpecular(): void {
    if (typeof document === 'undefined') return;
    this.specCanvas = document.getElementById('capsule-spec') as HTMLCanvasElement | null;
    if (this.specCanvas) {
      try {
        this.specCtx = this.specCanvas.getContext('2d');
        const container = this.canvas?.closest('.liquid-capsule-container') as HTMLElement | null;
        const w = container ? container.offsetWidth : 840;
        const h = container ? container.offsetHeight : 64;
        this.buildGeometry(w || 840, h || 64);
      } catch {
        // Safe fallback
      }
    }
  }

  private lensSlope(t: number): number {
    const u = 1 - t;
    const den = Math.max(1 - Math.pow(u, 4), 1e-3);
    return Math.min(1, (0.32 * Math.pow(u, 3)) / Math.pow(den, 0.75));
  }

  private buildGeometry(W: number, H: number): void {
    const intW = Math.round(W);
    const intH = Math.round(H);
    if (!this.specCanvas || intW < 40 || intH < 20) return;
    this.specCanvas.width = intW;
    this.specCanvas.height = intH;
    this.rimPx = [];

    let mapCanvas: HTMLCanvasElement | null = null;
    let mapCtx: CanvasRenderingContext2D | null = null;
    let mapImg: ImageData | null = null;
    try {
      if (typeof document !== 'undefined') {
        mapCanvas = document.createElement('canvas');
        mapCanvas.width = intW;
        mapCanvas.height = intH;
        mapCtx = mapCanvas.getContext('2d');
        if (mapCtx && typeof mapCtx.createImageData === 'function') {
          mapImg = mapCtx.createImageData(intW, intH);
        }
      }
    } catch {
      mapCanvas = null;
      mapCtx = null;
      mapImg = null;
    }

    const hx = intW / 2, hy = intH / 2, bx = hx - this.RADIUS, by = hy - this.RADIUS;
    for (let y = 0; y < intH; y++) {
      for (let x = 0; x < intW; x++) {
        const px = x + 0.5 - hx, py = y + 0.5 - hy, ax = Math.abs(px) - bx, ay = Math.abs(py) - by;
        let dist: number, nx: number, ny: number;
        if (ax > 0 && ay > 0) {
          const l = Math.hypot(ax, ay);
          dist = l - this.RADIUS;
          nx = (Math.sign(px) * ax) / l;
          ny = (Math.sign(py) * ay) / l;
        } else if (ax > ay) {
          dist = ax - this.RADIUS;
          nx = Math.sign(px);
          ny = 0;
        } else {
          dist = ay - this.RADIUS;
          nx = 0;
          ny = Math.sign(py);
        }
        const depth = Math.max(-dist, 0);
        if (mapImg) {
          const slope = this.lensSlope(Math.min(depth / this.BEZEL, 1));
          const idx = (y * intW + x) * 4;
          mapImg.data[idx] = 128 - nx * slope * 127;
          mapImg.data[idx + 1] = 128 - ny * slope * 127;
          mapImg.data[idx + 2] = 128;
          mapImg.data[idx + 3] = 255;
        }
        if (dist > -this.RIM && dist <= 0) {
          this.rimPx.push(x, y, nx, ny, Math.pow(1 - depth / this.RIM, 1.6));
        }
      }
    }

    if (mapCanvas && mapCtx && mapImg) {
      try {
        mapCtx.putImageData(mapImg, 0, 0);
        const url = typeof mapCanvas.toDataURL === 'function' ? mapCanvas.toDataURL('image/png') : '';
        if (url.startsWith('data:image/')) {
          const filter = document.getElementById('liquid');
          const feMap = document.getElementById('lgMap');
          if (feMap) {
            feMap.setAttribute('href', url);
            feMap.setAttributeNS('http://www.w3.org/1999/xlink', 'href', url);
            feMap.setAttribute('width', String(intW));
            feMap.setAttribute('height', String(intH));
          }
          if (filter) {
            filter.setAttribute('filterUnits', 'userSpaceOnUse');
            filter.setAttribute('x', '0');
            filter.setAttribute('y', '0');
            filter.setAttribute('width', String(intW));
            filter.setAttribute('height', String(intH));
          }
        }
      } catch {
        // Entorno sin toDataURL o SVG completo
      }
    }

    this.drawSpec();
  }

  private drawSpec(): void {
    if (!this.specCanvas || !this.specCtx || !this.specCanvas.width || this.rimPx.length === 0) return;
    try {
      const W = this.specCanvas.width, H = this.specCanvas.height;
      const img = this.specCtx.createImageData(W, H);
      const d = img.data;
      const lx = Math.sin((this.ang * Math.PI) / 180);
      const ly = -Math.cos((this.ang * Math.PI) / 180);

      for (let k = 0; k < this.rimPx.length; k += 5) {
        const dot = this.rimPx[k + 2] * lx + this.rimPx[k + 3] * ly;
        const dir = Math.pow(Math.max(dot, 0), 3);
        const back = Math.pow(Math.max(-dot, 0), 4) * 0.38;
        const i = (this.rimPx[k + 1] * W + this.rimPx[k]) * 4;
        d[i] = d[i + 1] = d[i + 2] = 255;
        d[i + 3] = clamp((0.1 + dir * 0.95 + back) * this.rimPx[k + 4], 0, 1) * 255;
      }
      this.specCtx.putImageData(img, 0, 0);
    } catch {
      // Fallback
    }
  }

  /**
   * Muestreo bilineal en la malla física (Semi-Lagrangian advection sampling)
   */
  private samp(a: Float32Array, x: number, y: number): number {
    x = x < 0 ? 0 : x > this.GW - 1.001 ? this.GW - 1.001 : x;
    y = y < 0 ? 0 : y > this.GH - 1.001 ? this.GH - 1.001 : y;
    const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
    const i = y0 * this.GW + x0;
    return (
      (a[i] * (1 - fx) + a[i + 1] * fx) * (1 - fy) +
      (a[i + this.GW] * (1 - fx) + a[i + this.GW + 1] * fx) * fy
    );
  }

  /**
   * Paso de simulación física:
   * Advección semi-lagrangiana + difusión laplaciana + relajación a película base
   */
  private step(): boolean {
    // 1. Advección
    for (let y = 0; y < this.GH; y++) {
      for (let x = 0; x < this.GW; x++) {
        const i = y * this.GW + x;
        const px = x - this.vx[i];
        const py = y - this.vy[i];
        this.m2[i] = this.samp(this.m, px, py);
        this.vx2[i] = this.samp(this.vx, px, py) * this.VISC_X;
        this.vy2[i] = this.samp(this.vy, px, py) * this.VISC_Y;
      }
    }

    let tmp = this.m; this.m = this.m2; this.m2 = tmp;
    tmp = this.vx; this.vx = this.vx2; this.vx2 = tmp;
    tmp = this.vy; this.vy = this.vy2; this.vy2 = tmp;

    // 2. Difusión y relajación lenta hacia película base
    let mv = 0, md = 0;
    for (let y = 0; y < this.GH; y++) {
      for (let x = 0; x < this.GW; x++) {
        const i = y * this.GW + x;
        const l = x > 0 ? i - 1 : i;
        const r = x < this.GW - 1 ? i + 1 : i;
        const u = y > 0 ? i - this.GW : i;
        const d = y < this.GH - 1 ? i + this.GW : i;

        this.m2[i] =
          this.m[i] +
          this.DIFF_M * (this.m[l] + this.m[r] + this.m[u] + this.m[d] - 4 * this.m[i]) +
          (this.BASE - this.m[i]) * this.RELAX;
        this.vx2[i] =
          this.vx[i] + this.DIFF_V * (this.vx[l] + this.vx[r] + this.vx[u] + this.vx[d] - 4 * this.vx[i]);
        this.vy2[i] =
          this.vy[i] + this.DIFF_V * (this.vy[l] + this.vy[r] + this.vy[u] + this.vy[d] - 4 * this.vy[i]);

        mv = Math.max(mv, Math.abs(this.vx2[i]) + Math.abs(this.vy2[i]));
        md = Math.max(md, Math.abs(this.m2[i] - this.BASE));
      }
    }

    tmp = this.m; this.m = this.m2; this.m2 = tmp;
    tmp = this.vx; this.vx = this.vx2; this.vx2 = tmp;
    tmp = this.vy; this.vy = this.vy2; this.vy2 = tmp;

    return mv < 0.004 && md < 0.03;
  }

  /**
   * Inyección gaussiana de arrastre y masa (estela, gota o impacto radial)
   */
  public splat(u: number, v: number, dx: number, dy: number, dep: number, ring = 0): void {
    const w = this.canvas?.parentElement?.clientWidth || 840;
    const h = this.canvas?.parentElement?.clientHeight || 64;
    const gx = u * this.GW - 0.5;
    const gy = v * this.GH - 0.5;
    const rx = Math.max((28 / w) * this.GW, 1.3);
    const ry = Math.max((28 / h) * this.GH, 1.3);

    for (let y = Math.max(0, Math.floor(gy - ry * 2.5)); y <= Math.min(this.GH - 1, Math.ceil(gy + ry * 2.5)); y++) {
      for (let x = Math.max(0, Math.floor(gx - rx * 2.5)); x <= Math.min(this.GW - 1, Math.ceil(gx + rx * 2.5)); x++) {
        const a = (x - gx) / rx;
        const b = (y - gy) / ry;
        const g = Math.exp(-(a * a + b * b));
        const i = y * this.GW + x;
        const len = Math.hypot(a, b) || 1;

        this.vx[i] = clamp(this.vx[i] + dx * g + (a / len) * ring * g, -2.2, 2.2);
        this.vy[i] = clamp(this.vy[i] + dy * g + (b / len) * ring * g * 0.6, -1.2, 1.2);
        this.m[i] = Math.min(1.5, this.m[i] + dep * g);
      }
    }
  }

  /**
   * Transferencia inercial directa de scroll (slosh lateral)
   */
  public addSlosh(amount: number): void {
    this.slosh += amount;
    this.wakeUp();
  }

  /**
   * Renderizado final en canvas 2D con supersampling, normales 3D, metaballs,
   * brillo especular Blinn-Phong que sigue al cursor y película tornasolada de aceite.
   */
  private render(now: number): void {
    if (!this.ctx || !this.imgData) return;

    const isLight = this.darkenFactor > 0.15 || (this.currentTheme === 'light' && this.darkenFactor > 0);
    const tt = now * 0.0002;

    // Interpolación cromática suave del resplandor de sección
    for (let k = 0; k < 3; k++) {
      this.currentGlow[k] += (this.targetGlow[k] - this.currentGlow[k]) * 0.06;
    }

    // Supersampling bilineal a la malla de alta resolución
    for (let y = 0; y < this.OH; y++) {
      for (let x = 0; x < this.OW; x++) {
        this.hi[y * this.OW + x] = this.samp(
          this.m,
          ((x + 0.5) * this.GW) / this.OW - 0.5,
          ((y + 0.5) * this.GH) / this.OH - 0.5
        );
      }
    }

    // Vector de luz direccional y vector medio de Blinn-Phong basado en 'ang'
    const lx = Math.sin((this.ang * Math.PI) / 180) * 0.7;
    const ly = -Math.cos((this.ang * Math.PI) / 180) * 0.7;
    const lz = 0.6;
    const ll = Math.hypot(lx, ly, lz);
    const Lx = lx / ll, Ly = ly / ll, Lz = lz / ll;
    const hh = Math.hypot(Lx, Ly, Lz + 1);
    const Hx = Lx / hh, Hy = Ly / hh, Hz = (Lz + 1) / hh;

    const d = this.imgData.data;

    for (let y = 0; y < this.OH; y++) {
      for (let x = 0; x < this.OW; x++) {
        const i = y * this.OW + x;
        const mv = this.hi[i];

        // 1. Normales 3D a partir del gradiente espacial
        const gx =
          (this.hi[y * this.OW + Math.min(x + 1, this.OW - 1)] -
            this.hi[y * this.OW + Math.max(x - 1, 0)]) *
          9;
        const gy =
          (this.hi[Math.min(y + 1, this.OH - 1) * this.OW + x] -
            this.hi[Math.max(y - 1, 0) * this.OW + x]) *
          9;
        const nl = Math.hypot(gx, gy, 1);
        const nx = -gx / nl, ny = -gy / nl, nz = 1 / nl;

        // 2. Umbral de metaball para fundir masas tipo mercurio/miel
        const body = sstep(0.27, 0.52, mv);
        const diff = Math.max(nx * Lx + ny * Ly + nz * Lz, 0);

        // 3. Brillo especular y borde
        const spc = Math.pow(Math.max(nx * Hx + ny * Hy + nz * Hz, 0), 46);
        const edge = clamp(Math.hypot(gx, gy) * 0.55, 0, 1);

        // 4. Iridiscencia tornasolada de película de aceite
        const ph = mv * 5 + (nx + ny) * 2 + tt;
        const ir = [
          0.5 + 0.5 * Math.cos(ph),
          0.5 + 0.5 * Math.cos(ph + 2.1),
          0.5 + 0.5 * Math.cos(ph + 4.2),
        ];

        const o = i * 4;
        const mix = isLight ? 0.25 : 0.38;
        const sh = isLight ? 0.58 + 0.32 * diff : 0.62 + 0.48 * diff;

        for (let c = 0; c < 3; c++) {
          let col = ((this.currentGlow[c] / 255) * (1 - mix) + ir[c] * mix) * sh;
          col = clamp(col + (1 - col) * spc * body, 0, 1);
          d[o + c] = col * 255;
        }

        const alphaBase = isLight ? 0.22 : 0.20;
        d[o + 3] =
          clamp(
            body * (alphaBase + 0.28 * diff + edge * 0.32 + (isLight ? 0.08 : 0)) +
              spc * body * (isLight ? 0.65 : 0.55),
            0,
            0.85
          ) * 255;
      }
    }

    this.ctx.putImageData(this.imgData, 0, 0);
  }

  private loop = (now: number): void => {
    if (!this.isRunning) return;

    // Comportamiento 1: "Te sigue y se espesa" (depósito continuo de masa en movimiento)
    if (this.pointerInside) {
      this.splat(
        clamp(this.pu, 0, 1),
        clamp(this.pv, 0, 1),
        clamp(this.pvx, -1.6, 1.6),
        clamp(this.pvy, -0.8, 0.8),
        0.045 + Math.min(0.12, Math.hypot(this.pvx, this.pvy) * 0.08)
      );
      this.pvx *= 0.55;
      this.pvy *= 0.55;
      this.lastActivityTime = now;
    }

    // Comportamiento 5: "Se agita con el scroll" (transferencia elástica de inercia lateral)
    if (Math.abs(this.slosh) > 0.001) {
      for (let i = 0; i < this.N; i++) {
        this.vx[i] = clamp(this.vx[i] + this.slosh, -2.5, 2.5);
      }
      this.slosh = 0;
    }

    // Avance de simulación física y renderizado
    const settled = this.step();
    this.render(now);

    // Comportamiento 8: "Se duerme solo" (0% CPU cuando el líquido se asienta y no hay actividad)
    if (
      settled &&
      !this.pointerInside &&
      now - this.lastActivityTime > 1200 &&
      Math.abs(this.currentGlow[0] - this.targetGlow[0]) < 1
    ) {
      this.isSleeping = true;
      this.pause();
      return;
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  public onPointerMove(x: number, y: number, vx: number, vy: number): void {
    this.wakeUp();
    this.pointerInside = true;

    const width = this.canvas?.parentElement?.clientWidth || 840;
    const height = this.canvas?.parentElement?.clientHeight || 64;

    this.pu = x / width;
    this.pv = y / height;

    if (this.lastPointerX !== null && this.lastPointerY !== null) {
      this.pvx += ((x - this.lastPointerX) / width) * this.GW * 0.9;
      this.pvy += ((y - this.lastPointerY) / height) * this.GH * 0.9;
    }
    this.lastPointerX = x;
    this.lastPointerY = y;

    // Actualizar ángulo de incidencia luminosa para normales y especular de bisel
    const dx = x - width / 2;
    const dy = y - height / 2;
    let a = (Math.atan2(dx, -dy) * 180) / Math.PI;
    if (a < 0) a += 360;
    while (a - this.ang > 180) a -= 360;
    while (a - this.ang < -180) a += 360;
    this.ang += (a - this.ang) * 0.35;

    this.drawSpec();
    this.lastActivityTime = performance.now();
  }

  public onPointerLeave(): void {
    this.pointerInside = false;
    this.lastPointerX = null;
    this.lastPointerY = null;
  }

  public onPointerDown(x: number, y: number): void {
    this.wakeUp();
    const width = this.canvas?.parentElement?.clientWidth || 840;
    const height = this.canvas?.parentElement?.clientHeight || 64;

    // Comportamiento 4: "Salpica al hacer clic" (onda radial vigorosa con masa nueva)
    this.splat(
      clamp(x / width, 0, 1),
      clamp(y / height, 0, 1),
      0,
      0,
      0.4,
      1.5 // Ring de expansión radial
    );

    this.lastActivityTime = performance.now();
  }

  public onPointerUp(): void {
    // Relajación viscoelástica pasiva
  }

  public onScrollDelta(deltaY: number, speedPxPerSec: number, sloshOffsetPx: number = 0): void {
    if (speedPxPerSec > FLUID_CONFIG.scrollSpeedThresholdPxPerSec || Math.abs(sloshOffsetPx) > 0.001) {
      this.wakeUp();
      this.slosh += sloshOffsetPx || (speedPxPerSec * 0.001);
      this.lastActivityTime = performance.now();
    }
  }

  public setSectionGlow(glowColorHex: string, darkenFactor: number): void {
    this.targetGlow = hexToRgb(glowColorHex);
    this.darkenFactor = darkenFactor;
    this.wakeUp();
  }

  public setTheme(theme: StorefrontTheme): void {
    this.currentTheme = theme;
    if (theme === 'light') {
      this.targetGlow = [41, 41, 41]; // #292929 Graphite
    } else {
      this.targetGlow = [223, 255, 0]; // #DFFF00 Radioactive Green
    }
    this.wakeUp();
  }

  public resize(width: number, height: number): void {
    if (width > 0 && height > 0) {
      this.buildGeometry(width, height);
      this.wakeUp();
    }
  }

  public wakeUp(): void {
    this.lastActivityTime = performance.now();
    if (this.isSleeping || !this.isRunning) {
      this.isSleeping = false;
      this.resume();
    }
  }

  public pause(): void {
    this.isRunning = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public resume(): void {
    if (this.isRunning) return;
    this.isRunning = true;
    this.loop(performance.now());
  }

  public isAsleep(): boolean {
    return this.isSleeping;
  }

  public destroy(): void {
    this.pause();
    this.canvas = null;
    this.ctx = null;
    this.imgData = null;
    this.specCanvas = null;
    this.specCtx = null;
    this.rimPx = [];
  }
}
