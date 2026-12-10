/**
 * Gestor de texturas de Cloudinary, procesamiento RGBA sin fondo, limpieza conservadora
 * de cuadrículas exteriores, máscaras de silueta y sombras adaptativas para Drop Gallery.
 * Feature Branch: 021-immersive-drop-gallery
 * Requerimientos: FR-006, FR-007, FR-008, FR-020
 */

import {
  CanvasTexture,
  Texture,
  TextureLoader,
  MeshStandardMaterial,
  DoubleSide,
  SRGBColorSpace,
  LinearMipmapLinearFilter,
  LinearFilter,
  RepeatWrapping,
  type WebGLRenderer,
  type Mesh,
} from 'three';
import { STAGE_CONFIG } from './aisle';
import type { ProcessedGarmentAsset } from './types';

export const DEFAULT_MASK_SIZE = 64;

/**
 * Aplica transformaciones obligatorias de Cloudinary para optimización de ancho de banda y formato:
 * f_auto (WebP, AVIF o PNG con canal alfa), q_auto:good y resolución máxima de 1024x1024 (c_limit) (FR-006).
 */
export function optimizeCloudinaryUrl(
  url: string,
  maxWidth: number = 1024,
  maxHeight: number = 1024
): string {
  if (!url || typeof url !== 'string') return '';

  const transformation = `f_auto,q_auto:good,w_${maxWidth},h_${maxHeight},c_limit`;

  if (url.includes('res.cloudinary.com') && url.includes('/upload/')) {
    const uploadIndex = url.indexOf('/upload/');
    const prefix = url.slice(0, uploadIndex + 8);
    const suffix = url.slice(uploadIndex + 8);

    if (suffix.startsWith('v') || suffix.startsWith('zaven/')) {
      return `${prefix}${transformation}/${suffix}`;
    }
    return `${prefix}${transformation}/${suffix.replace(/^[^/]+\//, '')}`;
  }

  if (url.includes('unsplash.com')) {
    const cleanUrl = url.split('?')[0];
    return `${cleanUrl}?auto=format&fit=crop&w=${maxWidth}&h=${maxHeight}&q=80`;
  }

  return url;
}

/**
 * Calcula las dimensiones ajustadas proporcionalmente (*aspect-fit*)
 * para que la imagen quepa dentro del volumen máximo de 1.85m x 1.85m sin estiramientos (FR-008).
 */
export function calculateAspectFitDimensions(
  imageWidth: number,
  imageHeight: number,
  containerSize: number = STAGE_CONFIG.planeDimension
): { width: number; height: number } {
  if (imageWidth <= 0 || imageHeight <= 0) {
    return { width: containerSize, height: containerSize };
  }

  const aspectRatio = imageWidth / imageHeight;

  if (aspectRatio >= 1.0) {
    const width = containerSize;
    const height = containerSize / aspectRatio;
    return { width, height };
  } else {
    const height = containerSize;
    const width = containerSize * aspectRatio;
    return { width, height };
  }
}

/**
 * Genera el material neutro institucional (#14120F) ante timeout o falla definitiva (FR-007).
 */
export function createNeutralBackupMaterial(): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color: 0x14120F,
    roughness: 0.85,
    metalness: 0.15,
    side: DoubleSide,
    transparent: true,
    alphaTest: 0.02,
  });
}

/**
 * Genera un Data URI SVG con una silueta neutra y elegante de prenda sobre fondo 100% transparente.
 * Se utiliza como respaldo en la miniatura de la ficha lateral ante errores de red o imágenes rotas.
 */
export function createNeutralSilhouetteDataUri(title: string = 'ZAVEN'): string {
  const safeTitle = (title || 'ZAVEN')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .slice(0, 26)
    .toUpperCase();

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 500" width="420" height="500" fill="none">
    <path d="M148 34 C168 54 252 54 272 34 L334 58 L396 154 L336 196 L306 142 L306 462 L114 462 L114 142 L84 196 L24 154 L86 58 Z" fill="#171512" stroke="#C4A672" stroke-width="2" stroke-opacity="0.55"/>
    <path d="M148 34 C172 68 248 68 272 34" stroke="#EDE6D6" stroke-width="2" stroke-opacity="0.3" fill="none"/>
    <circle cx="210" cy="195" r="32" stroke="#C4A672" stroke-width="1.5" stroke-opacity="0.7" fill="none"/>
    <circle cx="210" cy="195" r="18" stroke="#C4A672" stroke-width="1.2" stroke-opacity="0.5" fill="none"/>
    <text x="210" y="268" text-anchor="middle" fill="#EDE6D6" font-family="Montserrat, sans-serif" font-size="18" font-weight="300" letter-spacing="8">ZAVEN</text>
    <rect x="182" y="284" width="56" height="1.5" fill="#C4A672" fill-opacity="0.7"/>
    <text x="210" y="308" text-anchor="middle" fill="#C4A672" font-family="Montserrat, sans-serif" font-size="9" font-weight="500" letter-spacing="2.5">${safeTitle}</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Traza el contorno vectorial de una prenda (camiseta oversize de autor) sobre un contexto 2D.
 * El exterior del trazado permanece completamente transparente (Alpha = 0).
 */
export function traceGarmentSilhouettePath(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number
): void {
  ctx.beginPath();
  // Hombro izquierdo y cuello
  ctx.moveTo(w * 0.35, h * 0.05);
  ctx.quadraticCurveTo(w * 0.5, h * 0.115, w * 0.65, h * 0.05);
  // Caída de hombro derecho y manga derecha
  ctx.lineTo(w * 0.79, h * 0.105);
  ctx.lineTo(w * 0.95, h * 0.31);
  ctx.lineTo(w * 0.80, h * 0.395);
  ctx.lineTo(w * 0.725, h * 0.285);
  // Torso derecho hasta el bajo
  ctx.lineTo(w * 0.725, h * 0.94);
  // Bajo de la prenda
  ctx.quadraticCurveTo(w * 0.5, h * 0.955, w * 0.275, h * 0.94);
  // Torso izquierdo y manga izquierda
  ctx.lineTo(w * 0.275, h * 0.285);
  ctx.lineTo(w * 0.20, h * 0.395);
  ctx.lineTo(w * 0.05, h * 0.31);
  ctx.lineTo(w * 0.21, h * 0.105);
  ctx.closePath();
}

/**
 * Construye una máscara de opacidad 64x64 predeterminada con la forma de la silueta de prenda
 * para entornos sin canvas 2D o texturas procedurales de respaldo.
 */
export function createDefaultSilhouetteMask(maskSize: number = DEFAULT_MASK_SIZE): Uint8Array {
  const mask = new Uint8Array(maskSize * maskSize);
  for (let row = 0; row < maskSize; row++) {
    const ny = row / (maskSize - 1);
    for (let col = 0; col < maskSize; col++) {
      const nx = col / (maskSize - 1);
      const inTorso = ny >= 0.05 && ny <= 0.95 && nx >= 0.26 && nx <= 0.74;
      const inSleeves = ny >= 0.09 && ny <= 0.41 && nx >= 0.05 && nx <= 0.95;
      if (inTorso || inSleeves) {
        mask[row * maskSize + col] = 255;
      }
    }
  }
  return mask;
}

/**
 * Dilata los valores RGB de los píxeles visibles hacia los píxeles adyacentes con Alpha = 0.
 * Impide que el filtrado bilineal/trilineal (mipmaps) de WebGL mezcle el contorno con blanco o negro
 * eliminando por completo los halos alrededor de la silueta.
 */
export function bleedRgbAtTransparentEdges(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  passes: number = 2
): void {
  const total = width * height;
  const dirs = [-1, 0, 1, 0, 0, -1, 0, 1, -1, -1, 1, -1, -1, 1, 1, 1];

  for (let pass = 0; pass < passes; pass++) {
    const updates: number[] = [];
    for (let y = 0; y < height; y++) {
      const rowOffset = y * width;
      for (let x = 0; x < width; x++) {
        const idx = rowOffset + x;
        const p = idx * 4;
        if (data[p + 3] > 0) continue;

        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let count = 0;

        for (let d = 0; d < dirs.length; d += 2) {
          const nx = x + dirs[d];
          const ny = y + dirs[d + 1];
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
          const np = (ny * width + nx) * 4;
          if (data[np + 3] > 20) {
            sumR += data[np];
            sumG += data[np + 1];
            sumB += data[np + 2];
            count++;
          }
        }

        if (count > 0) {
          updates.push(p, Math.round(sumR / count), Math.round(sumG / count), Math.round(sumB / count));
        }
      }
    }

    for (let i = 0; i < updates.length; i += 4) {
      const p = updates[i];
      if (p >= 0 && p < total * 4) {
        data[p] = updates[i + 1];
        data[p + 1] = updates[i + 2];
        data[p + 2] = updates[i + 3];
        // Conserva data[p + 3] = 0 (totalmente transparente)
      }
    }
  }
}

/**
 * Limpieza automática conservadora (Opción B autorizada) y verificación de transparencia real.
 * - Si los bordes exteriores tienen Alpha = 0, conserva intacto el canal alfa original.
 * - Si el fondo exterior es opaco (cuadrícula de edición incrustada #FFFFFF/#EFEFEF o fondo uniforme),
 *   propaga la detección mediante BFS Flood-Fill exclusivamente desde el borde exterior,
 *   protegiendo el 100% de las zonas internas claras de la prenda y aplicando suavizado y
 *   descontaminación cromática en el contorno.
 */
export function cleanGarmentImageData(
  data: Uint8ClampedArray,
  width: number,
  height: number
): { hasRealTransparency: boolean; wasCleaned: boolean } {
  if (width <= 2 || height <= 2 || data.length < width * height * 4) {
    return { hasRealTransparency: true, wasCleaned: false };
  }

  // 1. Verificar si la imagen ya posee transparencia real en sus esquinas y perímetro
  const cornerCoords = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ];
  let transparentCorners = 0;
  for (const [cx, cy] of cornerCoords) {
    const a = data[(cy * width + cx) * 4 + 3];
    if (a <= 16) transparentCorners++;
  }

  let borderTotal = 0;
  let borderTransparent = 0;
  for (let x = 0; x < width; x++) {
    borderTotal += 2;
    if (data[x * 4 + 3] <= 16) borderTransparent++;
    if (data[((height - 1) * width + x) * 4 + 3] <= 16) borderTransparent++;
  }
  for (let y = 1; y < height - 1; y++) {
    borderTotal += 2;
    if (data[(y * width) * 4 + 3] <= 16) borderTransparent++;
    if (data[(y * width + (width - 1)) * 4 + 3] <= 16) borderTransparent++;
  }

  if (transparentCorners >= 3 || (borderTotal > 0 && borderTransparent / borderTotal >= 0.15)) {
    bleedRgbAtTransparentEdges(data, width, height, 2);
    return { hasRealTransparency: true, wasCleaned: false };
  }

  // 2. Muestrear parches de las esquinas y márgenes laterales superiores para extraer la paleta del fondo/cuadrícula
  const patchW = Math.max(2, Math.min(16, Math.floor(width / 6)));
  const patchH = Math.max(2, Math.min(16, Math.floor(height / 6)));
  const colorBuckets = new Map<number, { r: number; g: number; b: number; count: number }>();

  const addSample = (x: number, y: number) => {
    const p = (y * width + x) * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    // Cuantización fina (paso de 2 niveles) para agrupar ruido JPEG sin mezclar tonos distintos
    const key = ((r >> 1) << 16) | ((g >> 1) << 8) | (b >> 1);
    const existing = colorBuckets.get(key);
    if (existing) {
      existing.r += r;
      existing.g += g;
      existing.b += b;
      existing.count++;
    } else {
      colorBuckets.set(key, { r, g, b, count: 1 });
    }
  };

  for (let y = 0; y < patchH; y++) {
    for (let x = 0; x < patchW; x++) {
      addSample(x, y);
      addSample(width - 1 - x, y);
      addSample(x, height - 1 - y);
      addSample(width - 1 - x, height - 1 - y);
    }
  }
  const sideSampleMaxY = Math.floor(height * 0.72);
  for (let y = 0; y < sideSampleMaxY; y += 2) {
    addSample(0, y);
    addSample(width - 1, y);
  }

  const sortedClusters = Array.from(colorBuckets.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 10)
    .map((c) => ({
      r: c.r / c.count,
      g: c.g / c.count,
      b: c.b / c.count,
    }));

  if (sortedClusters.length === 0) {
    return { hasRealTransparency: false, wasCleaned: false };
  }

  // 3. Calcular distancia cromática mínima de cada píxel a las semillas del fondo exterior
  const totalPixels = width * height;
  const minSeedDist = new Float32Array(totalPixels);
  const nearestSeedIdx = new Uint8Array(totalPixels);

  for (let i = 0; i < totalPixels; i++) {
    const p = i * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    let bestD = 1e9;
    let bestIdx = 0;
    for (let s = 0; s < sortedClusters.length; s++) {
      const sc = sortedClusters[s];
      const dr = r - sc.r;
      const dg = g - sc.g;
      const db = b - sc.b;
      const d = dr * dr + dg * dg + db * db;
      if (d < bestD) {
        bestD = d;
        bestIdx = s;
      }
    }
    minSeedDist[i] = Math.sqrt(bestD);
    nearestSeedIdx[i] = bestIdx;
  }

  // 4. BFS Flood-Fill estrictamente conectado al borde exterior (protege interiores de la prenda)
  const SEED_TOL = 26.0;
  const GRAD_TOL = 36.0;
  const STEP_TOL = 10.0;

  const visited = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  const tryEnqueueBorder = (x: number, y: number) => {
    const idx = y * width + x;
    if (visited[idx] === 0 && minSeedDist[idx] <= SEED_TOL) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    tryEnqueueBorder(x, 0);
    tryEnqueueBorder(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    tryEnqueueBorder(0, y);
    tryEnqueueBorder(width - 1, y);
  }

  while (head < tail) {
    const curr = queue[head++];
    const cx = curr % width;
    const cy = (curr - cx) / width;
    const cp = curr * 4;
    const cr = data[cp];
    const cg = data[cp + 1];
    const cb = data[cp + 2];

    // 4 vecinos (arriba, abajo, izquierda, derecha)
    const neighbors = [
      cy > 0 ? curr - width : -1,
      cy < height - 1 ? curr + width : -1,
      cx > 0 ? curr - 1 : -1,
      cx < width - 1 ? curr + 1 : -1,
    ];

    for (let n = 0; n < 4; n++) {
      const next = neighbors[n];
      if (next < 0 || visited[next] !== 0) continue;

      const dSeed = minSeedDist[next];
      if (dSeed <= SEED_TOL) {
        visited[next] = 1;
        queue[tail++] = next;
      } else if (dSeed <= GRAD_TOL) {
        const np = next * 4;
        const dr = data[np] - cr;
        const dg = data[np + 1] - cg;
        const db = data[np + 2] - cb;
        const step = Math.sqrt(dr * dr + dg * dg + db * db);
        if (step <= STEP_TOL) {
          visited[next] = 1;
          queue[tail++] = next;
        }
      }
    }
  }

  // Si no se detectó región exterior conectada significativa, conservar imagen intacta
  if (tail < totalPixels * 0.01) {
    return { hasRealTransparency: false, wasCleaned: false };
  }

  // 5. Convertir en transparentes únicamente los píxeles del fondo exterior inundado
  for (let i = 0; i < totalPixels; i++) {
    if (visited[i] === 1) {
      data[i * 4 + 3] = 0;
    }
  }

  // 6. Suavizado de alfa y descontaminación de color en el contorno (1px-2px junto al fondo exterior)
  const FEATHER_MAX_DIST = 88.0;
  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      const idx = rowOffset + x;
      if (visited[idx] !== 0) continue;

      let touchesBg = false;
      if (
        (x > 0 && visited[idx - 1] === 1) ||
        (x < width - 1 && visited[idx + 1] === 1) ||
        (y > 0 && visited[idx - width] === 1) ||
        (y < height - 1 && visited[idx + width] === 1)
      ) {
        touchesBg = true;
      }

      if (!touchesBg) continue;

      const dSeed = minSeedDist[idx];
      const p = idx * 4;

      if (dSeed < FEATHER_MAX_DIST) {
        const rawAlpha = (dSeed - SEED_TOL) / (FEATHER_MAX_DIST - SEED_TOL);
        const alphaNorm = Math.max(0.08, Math.min(1.0, rawAlpha));
        data[p + 3] = Math.round(alphaNorm * 255);

        // Descontaminación cromática: eliminar el componente blanco/gris del fondo mezclado en el borde
        const bg = sortedClusters[nearestSeedIdx[idx]];
        const invAlpha = 1.0 - alphaNorm;
        const cleanR = Math.max(0, Math.min(255, (data[p] - invAlpha * bg.r) / alphaNorm));
        const cleanG = Math.max(0, Math.min(255, (data[p + 1] - invAlpha * bg.g) / alphaNorm));
        const cleanB = Math.max(0, Math.min(255, (data[p + 2] - invAlpha * bg.b) / alphaNorm));
        data[p] = Math.round(cleanR);
        data[p + 1] = Math.round(cleanG);
        data[p + 2] = Math.round(cleanB);
      }
    }
  }

  // 7. Sangrado RGB de 2 pasadas hacia píxeles Alpha = 0 colindantes para evitar halos en WebGL
  bleedRgbAtTransparentEdges(data, width, height, 2);

  return { hasRealTransparency: false, wasCleaned: true };
}

/**
 * Determina la caja delimitadora (bounding box) de los píxeles visibles (Alpha >= alphaThreshold)
 * para recortar espacios transparentes innecesarios y respetar las proporciones reales de la prenda.
 */
export function extractVisibleBoundingBox(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  alphaThreshold: number = 12
): { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number } {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      if (data[(rowOffset + x) * 4 + 3] >= alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { minX: 0, minY: 0, maxX: width - 1, maxY: height - 1, width, height };
  }

  // Margen ligero (1.5% lateral/inferior y 0.5% superior) para no cortar el antialiasing del borde
  // manteniendo el cuello/hombros pegados al borde superior de anclaje del gancho.
  const visW = maxX - minX + 1;
  const visH = maxY - minY + 1;
  const padX = Math.max(1, Math.round(visW * 0.015));
  const padTop = Math.max(1, Math.round(visH * 0.005));
  const padBottom = Math.max(1, Math.round(visH * 0.015));

  const cMinX = Math.max(0, minX - padX);
  const cMaxX = Math.min(width - 1, maxX + padX);
  const cMinY = Math.max(0, minY - padTop);
  const cMaxY = Math.min(height - 1, maxY + padBottom);

  return {
    minX: cMinX,
    minY: cMinY,
    maxX: cMaxX,
    maxY: cMaxY,
    width: Math.max(1, cMaxX - cMinX + 1),
    height: Math.max(1, cMaxY - cMinY + 1),
  };
}

/**
 * Construye una rejilla ligera de opacidad (64x64) a partir del buffer RGBA recortado
 * para que el Raycaster detecte únicamente la silueta visible de la prenda (incluyendo mangas).
 */
export function buildAlphaMaskFromRgba(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  maskSize: number = DEFAULT_MASK_SIZE
): Uint8Array {
  const rawMask = new Uint8Array(maskSize * maskSize);
  if (width <= 0 || height <= 0 || data.length < width * height * 4) {
    rawMask.fill(255);
    return rawMask;
  }

  for (let mr = 0; mr < maskSize; mr++) {
    const y0 = Math.floor((mr / maskSize) * height);
    const y1 = Math.max(y0 + 1, Math.floor(((mr + 1) / maskSize) * height));
    for (let mc = 0; mc < maskSize; mc++) {
      const x0 = Math.floor((mc / maskSize) * width);
      const x1 = Math.max(x0 + 1, Math.floor(((mc + 1) / maskSize) * width));
      let maxA = 0;
      for (let y = y0; y < y1 && y < height; y++) {
        const rowOffset = y * width;
        for (let x = x0; x < x1 && x < width; x++) {
          const a = data[(rowOffset + x) * 4 + 3];
          if (a > maxA) maxA = a;
        }
      }
      rawMask[mr * maskSize + mc] = maxA;
    }
  }

  // Dilatación de 1 celda para cubrir con holgura mangas y extremos delgados de la silueta
  const dilated = new Uint8Array(maskSize * maskSize);
  for (let r = 0; r < maskSize; r++) {
    for (let c = 0; c < maskSize; c++) {
      let best = rawMask[r * maskSize + c];
      for (let dr = -1; dr <= 1; dr++) {
        const nr = r + dr;
        if (nr < 0 || nr >= maskSize) continue;
        for (let dc = -1; dc <= 1; dc++) {
          const nc = c + dc;
          if (nc < 0 || nc >= maskSize) continue;
          const val = rawMask[nr * maskSize + nc];
          if (val > best) best = val;
        }
      }
      dilated[r * maskSize + c] = best;
    }
  }

  return dilated;
}

/**
 * Construye una textura de sombra suave basada en la silueta real del canal alfa de la prenda,
 * evitando manchas rectangulares y sin activar shadow maps costosos en WebGL.
 */
export function createSilhouetteShadowTexture(
  sourceCanvas?: HTMLCanvasElement,
  renderer?: WebGLRenderer
): CanvasTexture {
  if (typeof document === 'undefined') {
    return new CanvasTexture({} as HTMLCanvasElement);
  }

  const shW = 256;
  const aspect =
    sourceCanvas && sourceCanvas.width > 0 && sourceCanvas.height > 0
      ? sourceCanvas.width / sourceCanvas.height
      : 0.84;
  const shH = Math.max(64, Math.min(512, Math.round(shW / aspect)));

  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shW;
  shadowCanvas.height = shH;
  const ctx = shadowCanvas.getContext('2d');
  if (!ctx) {
    return new CanvasTexture(shadowCanvas);
  }

  ctx.clearRect(0, 0, shW, shH);

  // Crear máscara negra de la silueta en un lienzo temporal
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = shW;
  maskCanvas.height = shH;
  const mCtx = maskCanvas.getContext('2d');

  // Dejar margen perimetral del 14% para que el desenfoque nunca se corte en los bordes del plano
  const padX = Math.round(shW * 0.14);
  const padY = Math.round(shH * 0.14);
  const drawW = shW - padX * 2;
  const drawH = shH - padY * 2;

  if (mCtx && sourceCanvas && sourceCanvas.width > 0 && sourceCanvas.height > 0) {
    mCtx.clearRect(0, 0, shW, shH);
    mCtx.drawImage(sourceCanvas, padX, padY, drawW, drawH);
    mCtx.globalCompositeOperation = 'source-in';
    mCtx.fillStyle = '#000000';
    mCtx.fillRect(0, 0, shW, shH);
  } else if (mCtx) {
    mCtx.save();
    mCtx.translate(padX, padY);
    traceGarmentSilhouettePath(mCtx, drawW, drawH);
    mCtx.fillStyle = '#000000';
    mCtx.fill();
    mCtx.restore();
  }

  // Pintar silueta difuminada para lograr una sombra suave y orgánica
  ctx.save();
  if ('filter' in ctx) {
    (ctx as any).filter = 'blur(12px)';
  }
  const offsets = [
    [0, 0, 0.55],
    [-4, -3, 0.18],
    [4, -3, 0.18],
    [-4, 5, 0.18],
    [4, 5, 0.18],
  ];
  for (const [ox, oy, alpha] of offsets) {
    ctx.globalAlpha = alpha;
    ctx.drawImage(maskCanvas, ox, oy);
  }
  ctx.restore();

  const tex = new CanvasTexture(shadowCanvas);
  if (renderer && renderer.capabilities) {
    tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  }
  return tex;
}

/**
 * Genera textura procedural de autor con forma de silueta de prenda y exterior 100% transparente (Alpha = 0).
 * Se utiliza como recurso alternativo elegante cuando una imagen no puede descargarse o procesarse.
 */
export function createProceduralGarmentTexture(
  title: string = 'ZAVEN',
  accentHex: string = '#C4A672'
): Texture {
  if (typeof document === 'undefined') {
    return new Texture();
  }

  const w = 440;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const fallbackTex = new Texture(canvas);
    fallbackTex.userData = {
      garmentAsset: {
        texture: fallbackTex,
        shadowTexture: new Texture(),
        width: STAGE_CONFIG.planeDimension * (w / h),
        height: STAGE_CONFIG.planeDimension,
        aspectRatio: w / h,
        alphaMask: createDefaultSilhouetteMask(DEFAULT_MASK_SIZE),
        maskSize: DEFAULT_MASK_SIZE,
        previewDataUrl: createNeutralSilhouetteDataUri(title),
        hasRealTransparency: true,
        wasCleaned: false,
      } satisfies ProcessedGarmentAsset,
    };
    return fallbackTex;
  }

  // Garantizar lienzo exterior 100% transparente (sin rectángulo de fondo)
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  traceGarmentSilhouettePath(ctx, w, h);
  ctx.clip();

  // Interior de la silueta: tejido peinado Luxury
  ctx.fillStyle = '#171512';
  ctx.fillRect(0, 0, w, h);

  // Trama sutil textil solo dentro de la silueta
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
  ctx.lineWidth = 1;
  for (let i = 0; i < w; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, h);
    ctx.stroke();
  }

  // Costura superior del cuello
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.02, w * 0.16, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.strokeStyle = 'rgba(237, 230, 214, 0.28)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Emblema de autor ZAVEN en el pecho
  ctx.save();
  ctx.translate(w / 2, h * 0.39);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI, true);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI, true);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI, true);
  ctx.stroke();
  ctx.restore();

  // Tipografía institucional dentro de la prenda
  ctx.textAlign = 'center';
  ctx.fillStyle = '#EDE6D6';
  ctx.font = '300 24px "Montserrat", sans-serif';
  if ('letterSpacing' in ctx) {
    (ctx as any).letterSpacing = '10px';
  }
  ctx.fillText('ZAVEN', w / 2 + 5, h * 0.56);

  ctx.fillStyle = accentHex;
  ctx.fillRect(w / 2 - 32, h * 0.60, 64, 1.5);

  ctx.fillStyle = '#C4A672';
  ctx.font = '500 12px "Montserrat", sans-serif';
  if ('letterSpacing' in ctx) {
    (ctx as any).letterSpacing = '2.5px';
  }
  const cleanTitle = (title || 'COLECCIÓN DE AUTOR').toUpperCase();
  ctx.fillText(cleanTitle.slice(0, 28), w / 2, h * 0.66);
  ctx.restore();

  // Contorno fino de acabado sartorial sobre la silueta
  ctx.save();
  traceGarmentSilhouettePath(ctx, w, h);
  ctx.strokeStyle = 'rgba(196, 166, 114, 0.32)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  let alphaMask = createDefaultSilhouetteMask(DEFAULT_MASK_SIZE);
  try {
    const imgData = ctx.getImageData(0, 0, w, h);
    bleedRgbAtTransparentEdges(imgData.data, w, h, 2);
    ctx.putImageData(imgData, 0, 0);
    alphaMask = buildAlphaMaskFromRgba(imgData.data, w, h, DEFAULT_MASK_SIZE);
  } catch {}

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.premultiplyAlpha = false;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;

  const dims = calculateAspectFitDimensions(w, h, STAGE_CONFIG.planeDimension);
  const shadowTexture = createSilhouetteShadowTexture(canvas);
  const previewDataUrl = createNeutralSilhouetteDataUri(title);

  texture.userData = {
    garmentAsset: {
      texture,
      shadowTexture,
      width: dims.width,
      height: dims.height,
      aspectRatio: w / h,
      alphaMask,
      maskSize: DEFAULT_MASK_SIZE,
      previewDataUrl,
      hasRealTransparency: true,
      wasCleaned: false,
    } satisfies ProcessedGarmentAsset,
  };

  return texture;
}

/**
 * Crea un material editorial para prendas con textura procedural de silueta sin fondo.
 */
export function createLuxuryGarmentMaterial(title?: string): MeshStandardMaterial {
  const texture = createProceduralGarmentTexture(title);
  return new MeshStandardMaterial({
    map: texture,
    roughness: 0.88,
    metalness: 0,
    side: DoubleSide,
    transparent: true,
    alphaTest: 0.02,
    depthWrite: true,
  });
}

/**
 * Helper para crear CanvasTexture con espacio de color sRGB y anisotropía máxima.
 */
export function canvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  renderer?: WebGLRenderer,
  srgb: boolean = true
): CanvasTexture {
  if (typeof document === 'undefined') {
    return new CanvasTexture({} as HTMLCanvasElement);
  }
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (ctx) {
    draw(ctx, w, h);
  }
  const t = new CanvasTexture(c);
  if (srgb) t.colorSpace = SRGBColorSpace;
  if (renderer && renderer.capabilities) {
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  }
  return t;
}

/**
 * Genera la textura del parquet oscuro de lujo (equivalente al prototipo original).
 */
export function createFloorTexture(renderer?: WebGLRenderer): CanvasTexture {
  const tex = canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = '#1C1713';
    x.fillRect(0, 0, w, h);
    const cols = 4;
    const cw = w / cols;
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < cols; i++) {
      let y = 0;
      while (y < h) {
        const len = 170 + rnd() * 210;
        const light = rnd() > 0.5;
        x.fillStyle = light
          ? `rgba(255,250,238,${0.05 + rnd() * 0.08})`
          : `rgba(120,95,60,${0.04 + rnd() * 0.07})`;
        x.fillRect(i * cw, y, cw, Math.min(len, h - y));
        x.fillStyle = 'rgba(0,0,0,.45)';
        x.fillRect(i * cw, y, cw, 1.5);
        y += len;
      }
      x.fillStyle = 'rgba(0,0,0,.5)';
      x.fillRect(i * cw, 0, 1.5, h);
    }
  }, renderer);

  tex.wrapS = tex.wrapT = RepeatWrapping;
  return tex;
}

/**
 * Genera la textura de pared Luxury con degradados de oclusión y molduras de latón.
 */
export function createWallTexture(roomL: number = 30, roomH: number = 3.6, renderer?: WebGLRenderer): CanvasTexture {
  const tex = canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = '#1A1714';
    x.fillRect(0, 0, w, h);
    const g = x.createLinearGradient(0, 0, 0, h * 0.22);
    g.addColorStop(0, 'rgba(0,0,0,.5)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h * 0.22);

    const g2 = x.createLinearGradient(0, h * 0.7, 0, h);
    g2.addColorStop(0, 'rgba(0,0,0,0)');
    g2.addColorStop(1, 'rgba(0,0,0,.35)');
    x.fillStyle = g2;
    x.fillRect(0, h * 0.7, w, h * 0.3);

    x.fillStyle = '#2B251D';
    x.fillRect(0, h - 42, w, 42);

    x.fillStyle = 'rgba(196,166,114,.2)';
    x.fillRect(0, h - 43, w, 2);

    x.fillStyle = 'rgba(196,166,114,.1)';
    x.fillRect(0, 0, 2, h);

    x.fillStyle = 'rgba(196,166,114,.07)';
    x.fillRect(w / 2, 0, 1.5, h - 42);
  }, renderer);

  tex.wrapS = RepeatWrapping;
  tex.repeat.set(roomL / roomH, 1);
  return tex;
}

/**
 * Genera textura de oclusión de contacto radial (blobs suaves para suelo).
 */
export function createBlobTexture(renderer?: WebGLRenderer): CanvasTexture {
  return canvasTex(256, 256, (x, w, h) => {
    const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,.55)');
    g.addColorStop(0.55, 'rgba(0,0,0,.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
  }, renderer);
}

export interface EndWallSignConfig {
  mode?: 'text' | 'image';
  title?: string | null;
  subtitle?: string | null;
  imageUrl?: string | null;
}

const DEFAULT_END_WALL_TITLE = 'ZAVEN';
const DEFAULT_END_WALL_SUBTITLE = 'FIN DEL PASILLO · EXPLORA LAS COLECCIONES';

function loadSignImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error(`Timeout loading end-wall sign image: ${url}`));
      }
    }, 3500);

    image.onload = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(image);
      }
    };
    image.onerror = (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    };
    image.src = optimizeCloudinaryUrl(url, 1024, 512);
  });
}

function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  baselineY: number,
  maxWidth: number,
  startPx: number,
  minPx: number,
  weight: string,
  letterSpacingPx: number
): void {
  let fontSize = startPx;
  while (fontSize >= minPx) {
    ctx.font = `${weight} ${fontSize}px "Montserrat", sans-serif`;
    if ('letterSpacing' in ctx) (ctx as any).letterSpacing = `${Math.round(letterSpacingPx * (fontSize / startPx))}px`;
    const measured = typeof ctx.measureText === 'function' ? ctx.measureText(text).width : text.length * fontSize * 0.6;
    if (measured <= maxWidth || fontSize === minPx) break;
    fontSize -= 4;
  }
  const appliedSpacing = Math.round(letterSpacingPx * (fontSize / startPx));
  ctx.fillText(text, centerX + appliedSpacing / 2, baselineY);
}

/**
 * Genera el mural al final del pasillo 3D (modo texto editorial o imagen personalizada).
 */
export async function buildSignTexture(
  renderer?: WebGLRenderer,
  config?: EndWallSignConfig
): Promise<CanvasTexture> {
  const mode = config?.mode === 'image' ? 'image' : 'text';
  const imageUrl = typeof config?.imageUrl === 'string' ? config.imageUrl.trim() : '';

  if (mode === 'image' && imageUrl && typeof Image !== 'undefined') {
    try {
      const img = await loadSignImage(imageUrl);
      const natW = Math.max(1, img.naturalWidth || img.width || 1024);
      const natH = Math.max(1, img.naturalHeight || img.height || 512);

      return canvasTex(1024, 512, (x, w, h) => {
        const padX = 48;
        const padY = 36;
        const boxW = w - padX * 2;
        const boxH = h - padY * 2;
        const scale = Math.min(boxW / natW, boxH / natH);
        const drawW = natW * scale;
        const drawH = natH * scale;
        const dx = (w - drawW) / 2;
        const dy = (h - drawH) / 2;
        x.drawImage(img, dx, dy, drawW, drawH);
      }, renderer);
    } catch {
      // Fallback limpio al cartel tipográfico si la imagen no pudo cargarse
    }
  }

  if (typeof document !== 'undefined' && document.fonts) {
    try {
      await Promise.race([
        document.fonts.load('300 120px "Montserrat"'),
        new Promise((resolve) => setTimeout(resolve, 300)),
      ]);
    } catch (_) {}
  }

  const title =
    config?.title !== undefined && config?.title !== null
      ? config.title.trim()
      : DEFAULT_END_WALL_TITLE;
  const subtitle =
    config?.subtitle !== undefined && config?.subtitle !== null
      ? config.subtitle.trim()
      : DEFAULT_END_WALL_SUBTITLE;

  return canvasTex(1024, 512, (x, w, h) => {
    x.textAlign = 'center';

    const hasTitle = title.length > 0;
    const hasSubtitle = subtitle.length > 0;

    if (hasTitle) {
      x.fillStyle = '#EDE6D6';
      const titleY = hasSubtitle ? 230 : Math.round(h / 2 + 34);
      drawFittedText(x, title, w / 2, titleY, w - 96, 120, 44, '300', 18);
    }

    if (hasTitle && hasSubtitle) {
      x.fillStyle = '#C4A672';
      x.fillRect(w / 2 - 36, 272, 72, 4);
    }

    if (hasSubtitle) {
      x.fillStyle = '#A89F8E';
      const subY = hasTitle ? 340 : Math.round(h / 2 + 10);
      drawFittedText(x, subtitle, w / 2, subY, w - 80, 24, 15, '500', 6);
    }
  }, renderer);
}

/**
 * Procesa integralmente el recurso gráfico de una prenda:
 * - Descarga la imagen con timeout controlado.
 * - Conserva su transparencia real o aplica la limpieza conservadora del fondo/cuadrícula exterior.
 * - Recorta márgenes vacíos al bounding box de la silueta visible y preserva su relación de aspecto real.
 * - Construye la textura principal sin fondos ni tarjetas, la textura de sombra de silueta,
 *   la máscara de opacidad 64x64 para Raycaster y el DataURL limpio para la ficha lateral.
 */
export async function processCollectionGarment(
  imageUrl: string,
  title: string = 'ZAVEN',
  renderer?: WebGLRenderer,
  maxDimension: number = 1024,
  fallbackUrls: string[] = []
): Promise<ProcessedGarmentAsset> {
  const buildFallbackAsset = (): ProcessedGarmentAsset => {
    const tex = createProceduralGarmentTexture(title);
    if (tex.userData?.garmentAsset) {
      return tex.userData.garmentAsset as ProcessedGarmentAsset;
    }
    const dims = calculateAspectFitDimensions(440, 512, STAGE_CONFIG.planeDimension);
    return {
      texture: tex,
      shadowTexture: createSilhouetteShadowTexture(undefined, renderer),
      width: dims.width,
      height: dims.height,
      aspectRatio: 440 / 512,
      alphaMask: createDefaultSilhouetteMask(DEFAULT_MASK_SIZE),
      maskSize: DEFAULT_MASK_SIZE,
      previewDataUrl: createNeutralSilhouetteDataUri(title),
      hasRealTransparency: true,
      wasCleaned: false,
    };
  };

  const candidateUrls: string[] = [];
  const seenUrls = new Set<string>();
  for (const rawCandidate of [imageUrl, ...fallbackUrls]) {
    if (typeof rawCandidate !== 'string') continue;
    const trimmed = rawCandidate.trim();
    if (!trimmed || seenUrls.has(trimmed)) continue;
    seenUrls.add(trimmed);
    candidateUrls.push(trimmed);
  }

  if (candidateUrls.length === 0 || typeof document === 'undefined') {
    return buildFallbackAsset();
  }

  const processSingleUrl = async (candidateUrl: string): Promise<ProcessedGarmentAsset | null> => {
    const optimizedUrl = optimizeCloudinaryUrl(candidateUrl, maxDimension, maxDimension);

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        reject(new Error(`Timeout loading garment image: ${optimizedUrl}`));
      }, 8000);

      image.onload = () => {
        if (!timedOut) {
          clearTimeout(timer);
          resolve(image);
        }
      };
      image.onerror = (e) => {
        if (!timedOut) {
          clearTimeout(timer);
          reject(e);
        }
      };
      image.src = optimizedUrl;
    });

    const natW = Math.max(1, img.naturalWidth || img.width || maxDimension);
    const natH = Math.max(1, img.naturalHeight || img.height || maxDimension);

    // 1. Lienzo de trabajo a resolución original (acotada a maxDimension) con fondo 100% transparente
    const workScale = Math.min(1, maxDimension / Math.max(natW, natH));
    const workW = Math.max(1, Math.round(natW * workScale));
    const workH = Math.max(1, Math.round(natH * workScale));

    const workCanvas = document.createElement('canvas');
    workCanvas.width = workW;
    workCanvas.height = workH;
    const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });
    if (!workCtx) {
      return null;
    }

    workCtx.clearRect(0, 0, workW, workH);
    workCtx.drawImage(img, 0, 0, workW, workH);

    // 2. Inspección del canal alfa y limpieza conservadora del fondo/cuadrícula exterior si aplica
    const imgData = workCtx.getImageData(0, 0, workW, workH);
    const { hasRealTransparency, wasCleaned } = cleanGarmentImageData(imgData.data, workW, workH);
    workCtx.putImageData(imgData, 0, 0);

    // 3. Recortar al volumen visible real de la silueta para eliminar márgenes vacíos y centrar en el gancho
    const bbox = extractVisibleBoundingBox(imgData.data, workW, workH, 12);
    const cropAspect = bbox.width / bbox.height;

    const outW =
      cropAspect >= 1
        ? maxDimension
        : Math.max(64, Math.round(maxDimension * cropAspect));
    const outH =
      cropAspect >= 1
        ? Math.max(64, Math.round(maxDimension / cropAspect))
        : maxDimension;

    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const outCtx = outCanvas.getContext('2d', { willReadFrequently: true });
    if (!outCtx) {
      return null;
    }

    // Lienzo final estrictamente transparente: sin rectángulos oscuros (#14120F) ni filetes artificiales
    outCtx.clearRect(0, 0, outW, outH);
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = 'high';
    outCtx.drawImage(
      workCanvas,
      bbox.minX,
      bbox.minY,
      bbox.width,
      bbox.height,
      0,
      0,
      outW,
      outH
    );

    const outImgData = outCtx.getImageData(0, 0, outW, outH);
    bleedRgbAtTransparentEdges(outImgData.data, outW, outH, 2);
    outCtx.putImageData(outImgData, 0, 0);

    const alphaMask = buildAlphaMaskFromRgba(outImgData.data, outW, outH, DEFAULT_MASK_SIZE);
    const dims = calculateAspectFitDimensions(outW, outH, STAGE_CONFIG.planeDimension);

    const tex = new CanvasTexture(outCanvas);
    tex.colorSpace = SRGBColorSpace;
    tex.premultiplyAlpha = false;
    tex.minFilter = LinearMipmapLinearFilter;
    tex.magFilter = LinearFilter;
    tex.generateMipmaps = true;
    if (renderer && renderer.capabilities) {
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    }

    const shadowTexture = createSilhouetteShadowTexture(outCanvas, renderer);
    let previewDataUrl = optimizedUrl;
    try {
      if (typeof outCanvas.toDataURL === 'function') {
        const dataUrl = outCanvas.toDataURL('image/png');
        if (dataUrl && dataUrl.startsWith('data:image/png')) {
          previewDataUrl = dataUrl;
        }
      }
    } catch {
      previewDataUrl = optimizedUrl;
    }

    const asset: ProcessedGarmentAsset = {
      texture: tex,
      shadowTexture,
      width: dims.width,
      height: dims.height,
      aspectRatio: cropAspect,
      alphaMask,
      maskSize: DEFAULT_MASK_SIZE,
      previewDataUrl,
      hasRealTransparency,
      wasCleaned,
    };

    tex.userData = { garmentAsset: asset };
    return asset;
  };

  let lastErr: unknown = null;
  for (const candidateUrl of candidateUrls) {
    try {
      const asset = await processSingleUrl(candidateUrl);
      if (asset) {
        return asset;
      }
    } catch (err) {
      lastErr = err;
    }
  }

  console.warn(`[DropGallery] No se pudo cargar o procesar la imagen para "${title}". Usando silueta neutra de respaldo.`, lastErr);
  return buildFallbackAsset();
}

/**
 * Descarga y procesa la textura de la prenda representativa respetando su transparencia y silueta real,
 * sin dibujar fondos rectangulares ni tarjetas detrás de la imagen.
 */
export async function makeCollectionTexture(
  imageUrl: string,
  title: string = 'ZAVEN',
  renderer?: WebGLRenderer,
  size: number = 1024,
  fallbackUrls: string[] = []
): Promise<Texture> {
  const asset = await processCollectionGarment(imageUrl, title, renderer, size, fallbackUrls);
  return asset.texture;
}

/**
 * Descarga una textura con límite estricto de timeout (4.0s).
 */
export function loadTextureWithTimeout(
  url: string,
  timeoutMs: number = 4000
): Promise<Texture> {
  return new Promise((resolve, reject) => {
    let hasTimedOut = false;
    const timer = setTimeout(() => {
      hasTimedOut = true;
      reject(new Error(`[TextureLoader] Timeout excedido de ${timeoutMs}ms para: ${url}`));
    }, timeoutMs);

    const loader = new TextureLoader();
    loader.load(
      url,
      (texture) => {
        if (hasTimedOut) {
          texture.dispose();
          return;
        }
        clearTimeout(timer);
        texture.colorSpace = SRGBColorSpace;
        const isMobile = typeof window !== 'undefined' && window.innerWidth < 820;
        texture.anisotropy = isMobile ? STAGE_CONFIG.maxAnisotropyMobile : STAGE_CONFIG.maxAnisotropyDesktop;
        resolve(texture);
      },
      undefined,
      (err) => {
        if (hasTimedOut) return;
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export class SpatialTextureManager {
  private loadedTextures: Map<number, Texture> = new Map();
  private pendingDownloads: Set<number> = new Set();
  private meshes: Mesh[];
  private urls: string[];
  private titles: string[];

  constructor(meshes: Mesh[], urls: string[], titles: string[] = []) {
    this.meshes = meshes;
    this.urls = urls;
    this.titles = titles;
  }

  public update(cameraZ: number): void {
    const thresholdDistance = STAGE_CONFIG.lazyLoadZDistance;

    this.meshes.forEach((_, index) => {
      if (this.loadedTextures.has(index) || this.pendingDownloads.has(index)) {
        return;
      }

      const hangerZ = -(index * STAGE_CONFIG.hangerSpacingZ);
      const distanceZ = Math.abs(cameraZ - hangerZ);

      if (distanceZ <= thresholdDistance || index < STAGE_CONFIG.lazyLoadBufferCount) {
        this.downloadTextureForIndex(index);
      }
    });
  }

  private async downloadTextureForIndex(index: number): Promise<void> {
    const rawUrl = this.urls[index];
    if (!rawUrl) {
      this.applyBackupMaterial(index);
      return;
    }

    this.pendingDownloads.add(index);

    try {
      const title = this.titles[index] || 'ZAVEN';
      const asset = await processCollectionGarment(rawUrl, title);
      this.loadedTextures.set(index, asset.texture);
      this.pendingDownloads.delete(index);

      const mesh = this.meshes[index];
      if (mesh) {
        const mat = new MeshStandardMaterial({
          map: asset.texture,
          roughness: 0.88,
          metalness: 0,
          side: DoubleSide,
          transparent: true,
          alphaTest: 0.02,
          depthWrite: true,
        });
        mesh.material = mat;
      }
    } catch (e) {
      this.pendingDownloads.delete(index);
      this.applyBackupMaterial(index);
    }
  }

  private applyBackupMaterial(index: number): void {
    const mesh = this.meshes[index];
    if (mesh) {
      const title = this.titles[index] || '';
      mesh.material = title ? createLuxuryGarmentMaterial(title) : createNeutralBackupMaterial();
    }
  }

  public dispose(): void {
    this.loadedTextures.forEach((texture) => texture.dispose());
    this.loadedTextures.clear();
    this.pendingDownloads.clear();
  }
}
