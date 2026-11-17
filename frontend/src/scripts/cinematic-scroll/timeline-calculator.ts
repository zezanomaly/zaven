/**
 * ZAVEN - Feature 027: Cinemática de Scroll
 * Funciones puras de cálculo, interpolación y determinación de progreso (Path Independence).
 * Conforme a specs/027-cinematic-scroll-world/data-model.md
 */

/**
 * Función canónica de clamp para restringir un valor numérico a un intervalo cerrado [min, max].
 */
export function clamp(value: number, min: number, max: number): number {
  if (min > max) {
    throw new Error(`clamp error: min (${min}) no puede ser mayor que max (${max})`);
  }
  return Math.min(Math.max(value, min), max);
}

/**
 * Interpola linealmente entre dos valores en función de un progreso t in [0, 1].
 */
export function lerp(fromVal: number, toVal: number, t: number): number {
  return fromVal + (toVal - fromVal) * clamp(t, 0.0, 1.0);
}

/**
 * Calcula el progreso normalizado [0.0, 1.0] de una escena basado en coordenadas físicas de scroll.
 * Satisface el principio de determinismo y Path Independence (FR-027).
 */
export function calculateSceneProgress(
  scrollY: number,
  startOffsetPx: number,
  travelDistancePx: number
): number {
  if (travelDistancePx <= 0) return 0.0;
  return clamp((scrollY - startOffsetPx) / travelDistancePx, 0.0, 1.0);
}

/**
 * Interpola un valor dentro de un sub-rango [startProgress, endProgress] dentro del progreso general [0, 1].
 */
export function interpolateSubRange(
  progress: number,
  rangeStart: number,
  rangeEnd: number,
  outputStart: number,
  outputEnd: number
): number {
  if (rangeEnd <= rangeStart) return outputStart;
  const t = clamp((progress - rangeStart) / (rangeEnd - rangeStart), 0.0, 1.0);
  return lerp(outputStart, outputEnd, t);
}

/**
 * Cálculos cinemáticos específicos para la salida del Hero (FR-002).
 * Fases:
 * - 0.00 a 0.25: Reposo (opacity = 1.0, scale = 1.0)
 * - 0.25 a 1.00: Salida en grúa (opacity: 1.0 -> 0.0, scale: 1.0 -> 0.92)
 */
export function calculateHeroCinematics(progress: number): { opacity: number; scale: number } {
  const p = clamp(progress, 0.0, 1.0);
  if (p < 0.25) {
    return { opacity: 1.0, scale: 1.0 };
  }
  const t = (p - 0.25) / 0.75; // 0 a 1
  return {
    opacity: lerp(1.0, 0.0, t),
    scale: lerp(1.0, 0.92, t),
  };
}

/**
 * Cálculos cinemáticos para Tagline Reveal (FR-004, FR-005).
 * Fases:
 * - 0.00 a 0.70: Revelación de palabras (opacity: 0.28 -> 1.0, translateY: 4px -> 0px)
 * - 0.70 a 0.85: Pausa de lectura de 15dvh (opacity = 1.0, scale = 1.0)
 * - 0.85 a 1.00: Desvanecimiento de salida de 15dvh (opacity: 1.0 -> 0.0, scale: 1.0 -> 0.98)
 */
export function calculateTaglineWordState(
  wordIndex: number,
  totalWords: number,
  sceneProgress: number
): { opacity: number; translateY: number } {
  const p = clamp(sceneProgress, 0.0, 1.0);
  if (totalWords <= 0) return { opacity: 1.0, translateY: 0.0 };

  // Las palabras se revelan secuencialmente entre 0.00 y 0.70
  const revealEnd = 0.70;
  const segmentDuration = revealEnd / totalWords;
  const wordStart = wordIndex * segmentDuration;
  const wordEnd = (wordIndex + 1) * segmentDuration;

  if (p <= wordStart) {
    return { opacity: 0.28, translateY: 4.0 };
  }
  if (p >= wordEnd && p <= 0.85) {
    return { opacity: 1.0, translateY: 0.0 };
  }
  if (p > 0.85) {
    // Fase de salida
    const tExit = (p - 0.85) / 0.15;
    return { opacity: lerp(1.0, 0.0, tExit), translateY: 0.0 };
  }

  // En intervalo activo de revelación
  const tWord = (p - wordStart) / (wordEnd - wordStart);
  return {
    opacity: lerp(0.28, 1.0, tWord),
    translateY: lerp(4.0, 0.0, tWord),
  };
}

/**
 * Cálculos cinemáticos para las tarjetas 3D de Beneficios (FR-006).
 * 4 tarjetas en tramos de 25% (0.00-0.25, 0.25-0.50, 0.50-0.75, 0.75-1.00).
 * Animación por tarjeta: translateZ (-150px -> 0px), rotateY (5deg -> 0deg), opacity (0.0 -> 1.0).
 */
export function calculateBenefitCardTransform(
  cardIndex: number,
  sceneProgress: number
): { translateZ: number; rotateY: number; opacity: number } {
  const p = clamp(sceneProgress, 0.0, 1.0);
  const cardStart = cardIndex * 0.25;
  const cardEnd = (cardIndex + 1) * 0.25;

  if (p <= cardStart) {
    return { translateZ: -150.0, rotateY: 5.0, opacity: 0.0 };
  }
  if (p >= cardEnd) {
    return { translateZ: 0.0, rotateY: 0.0, opacity: 1.0 };
  }

  const t = (p - cardStart) / 0.25;
  return {
    translateZ: lerp(-150.0, 0.0, t),
    rotateY: lerp(5.0, 0.0, t),
    opacity: lerp(0.0, 1.0, t),
  };
}

/**
 * Cálculos cinemáticos para el plano secuencia de "Cómo Funciona" (FR-008, FR-009, FR-011).
 * Fases:
 * - Línea de 2px centrada: avance de 0% a 100% mapeado linealmente a scrollProgress.
 * - Paso 01 (umbral 0.20): rango revelación [0.15, 0.35], translateX(-40px -> 0), opacity (0 -> 1).
 * - Paso 02 (umbral 0.50): rango revelación [0.45, 0.65], translateX(40px -> 0), opacity (0 -> 1).
 * - Paso 03 (umbral 0.80): rango revelación [0.75, 0.90], translateX(-40px -> 0), opacity (0 -> 1).
 * - Culminación (0.90 a 1.00): resplandor activo, scale (1.0 -> 0.98), opacity (1.0 -> 0.0).
 */
export function calculateHowItWorksStepState(
  stepIndex: 1 | 2 | 3,
  sceneProgress: number
): { opacity: number; translateX: number; isThresholdReached: boolean } {
  const p = clamp(sceneProgress, 0.0, 1.0);
  const isOdd = stepIndex === 1 || stepIndex === 3;
  const initialOffset = isOdd ? -40.0 : 40.0;

  let rangeStart = 0.15;
  let rangeEnd = 0.35;
  let threshold = 0.20;

  if (stepIndex === 2) {
    rangeStart = 0.45;
    rangeEnd = 0.65;
    threshold = 0.50;
  } else if (stepIndex === 3) {
    rangeStart = 0.75;
    rangeEnd = 0.90;
    threshold = 0.80;
  }

  if (p <= rangeStart) {
    return { opacity: 0.0, translateX: initialOffset, isThresholdReached: false };
  }
  if (p >= rangeEnd) {
    // Si la escena entra en fase de salida final (>= 0.90)
    if (p >= 0.90) {
      const tExit = (p - 0.90) / 0.10;
      return { opacity: lerp(1.0, 0.0, tExit), translateX: 0.0, isThresholdReached: true };
    }
    return { opacity: 1.0, translateX: 0.0, isThresholdReached: p >= threshold };
  }

  const t = (p - rangeStart) / (rangeEnd - rangeStart);
  return {
    opacity: lerp(0.0, 1.0, t),
    translateX: lerp(initialOffset, 0.0, t),
    isThresholdReached: p >= threshold,
  };
}

/**
 * Parámetro normalizado t_out de salida final de Cómo Funciona (FR-011).
 */
export function calculateHowItWorksExit(progress: number): { scale: number; opacity: number; isGlowing: boolean } {
  const p = clamp(progress, 0.0, 1.0);
  if (p < 0.90) {
    return { scale: 1.0, opacity: 1.0, isGlowing: false };
  }
  const tOut = (p - 0.90) / 0.10; // 0 a 1
  return {
    scale: clamp(1.0 - (0.02 * tOut), 0.98, 1.0),
    opacity: clamp(1.0 - tOut, 0.0, 1.0),
    isGlowing: true,
  };
}
