/**
 * Detector de Capacidades de Hardware y Perfil de Accesibilidad
 * Feature: 028-interactive-liquid-header
 * Especificación: specs/028-interactive-liquid-header/spec.md (FR-010, FR-012, SC-005, SC-007)
 */

import type { DeviceAccessibilityProfile, HeaderRuntimeMode } from '../../types/liquid-header';

/**
 * Comprueba de forma rápida si el navegador soporta WebGL2 sin provocar fugas de contexto
 */
export function checkWebGL2Support(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    const isSupported = !!gl;
    // Liberar contexto si es posible
    if (gl) {
      const loseContext = gl.getExtension('WEBGL_lose_context');
      if (loseContext) {
        loseContext.loseContext();
      }
    }
    return isSupported;
  } catch {
    return false;
  }
}

/**
 * Obtiene el perfil de accesibilidad y hardware en el cliente
 */
export function getDeviceAccessibilityProfile(): DeviceAccessibilityProfile {
  if (typeof window === 'undefined') {
    return {
      prefersReducedMotion: true,
      isMobileOrCoarse: true,
      hasWebGL2Support: false,
      activeMode: 'respectful',
    };
  }

  const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
  const isMobileOrCoarse = window.matchMedia?.('(max-width: 767px), (pointer: coarse)')?.matches ?? false;
  const hasWebGL2Support = checkWebGL2Support();

  let activeMode: HeaderRuntimeMode = 'fluid-active';

  if (prefersReducedMotion) {
    activeMode = 'respectful';
  } else if (!hasWebGL2Support) {
    activeMode = 'fallback';
  } else {
    activeMode = 'fluid-active';
  }

  return {
    prefersReducedMotion,
    isMobileOrCoarse,
    hasWebGL2Support,
    activeMode,
  };
}

export const evaluateDeviceAccessibilityProfile = getDeviceAccessibilityProfile;
