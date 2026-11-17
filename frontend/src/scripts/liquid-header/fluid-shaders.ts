/**
 * Shaders GLSL y Constantes Físicas para Simulación de Fluido Viscoso
 * Feature: 028-interactive-liquid-header
 * Especificación: specs/028-interactive-liquid-header/spec.md
 */

import type { FluidSimulationConfig } from '../../types/liquid-header';

export const FLUID_CONFIG: FluidSimulationConfig = {
  trailBaseWidthMinPx: 14,
  trailBaseWidthMaxPx: 20,
  trailDiffusionRadiusPx: 12,
  trailHalfLifeMs: 300,
  standstillThresholdMs: 200,
  standstillDecelerationMs: 400,
  standstillTotalRestMs: 600,
  radialImpulseRadiusPx: 48,
  dropletCountMin: 6,
  dropletCountMax: 12,
  dropletDurationMinMs: 350,
  dropletDurationMaxMs: 450,
  reabsorptionTotalMs: 600,
  holdMicroTensionRadiusPx: 8,
  holdRelaxationMs: 300,
  scrollSpeedThresholdPxPerSec: 800,
  scrollMaxOscillationPx: 8,
  scrollDampingMs: 450,
  boundaryDampingMs: 150,
};

export const SHADER_CONSTANTS = {
  MAX_REFRACTION_SHIFT_PX: 4,
  IOR_SUBTLE: 1.08,
  METABALL_THRESHOLD: 0.28,
  METABALL_EDGE: 0.04,
  SPECULAR_POWER: 28.0,
} as const;

/**
 * Vertex shader común para renderizado a pantalla completa / FBO quads
 */
export const BASE_VERTEX_SHADER = `precision highp float;

in vec3 position;
in vec2 uv;
out vec2 v_uv;

void main() {
  v_uv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/**
 * Shader de Advección y Disipación Viscosa
 */
export const ADVECTION_FRAGMENT_SHADER = `precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_velocity;
uniform sampler2D u_source;
uniform vec2 u_texelSize;
uniform float u_dt;
uniform float u_dissipation;

void main() {
  vec4 val = texture(u_source, v_uv);
  // Menisco fluido orgánico en reposo en la base del cristal líquido
  float baseMeniscus = 0.36 * smoothstep(0.40, 0.06, v_uv.y);
  float density = max(baseMeniscus, val.r * u_dissipation);
  fragColor = vec4(density, density, density, 1.0);
}
`;

/**
 * Shader de Inyección Gaussiana (Splat): proyecta estelas, velocidad y masa de gotas
 */
export const SPLAT_FRAGMENT_SHADER = `precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_target;
uniform vec2 u_point;
uniform vec3 u_color;
uniform float u_radius;
uniform vec2 u_aspectRatio;

void main() {
  vec2 p = (v_uv - u_point) * u_aspectRatio;
  float gaussian = exp(-dot(p, p) / max(0.00001, u_radius));
  vec3 base = texture(u_target, v_uv).xyz;
  fragColor = vec4(base + gaussian * u_color, 1.0);
}
`;

/**
 * Shader de Difusión Viscosa (Iteración de Jacobi)
 */
export const JACOBI_FRAGMENT_SHADER = `precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_x;
uniform sampler2D u_b;
uniform vec2 u_texelSize;
uniform float u_alpha;
uniform float u_rBeta;

void main() {
  vec4 xL = texture(u_x, v_uv - vec2(u_texelSize.x, 0.0));
  vec4 xR = texture(u_x, v_uv + vec2(u_texelSize.x, 0.0));
  vec4 xB = texture(u_x, v_uv - vec2(0.0, u_texelSize.y));
  vec4 xT = texture(u_x, v_uv + vec2(0.0, u_texelSize.y));
  vec4 bC = texture(u_b, v_uv);

  fragColor = (xL + xR + xB + xT + u_alpha * bC) * u_rBeta;
}
`;

/**
 * Shader de Composición Final:
 * - Umbral metaball: masas cercanas se funden y estiran como mercurio o miel.
 * - Normales 3D e iluminación especular que sigue al cursor.
 * - Efecto tornasolado de película de aceite (iridiscencia).
 * - Adaptabilidad de color por sección (data-glow) y oscurecimiento en fondos claros.
 */
export const DISPLAY_FRAGMENT_SHADER = `precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_density;
uniform vec3 u_fluidColor;
uniform vec3 u_emissionColor;
uniform vec3 u_glowColor;
uniform float u_darkenFactor;
uniform vec2 u_cursorPos;
uniform vec2 u_resolution;
uniform float u_maxShiftPx;

void main() {
  vec2 texel = 1.0 / u_resolution;
  float density = texture(u_density, v_uv).r;

  // 1. Umbral metaball: genera gotas cohesivas que se estiran y funden
  float threshold = 0.26;
  float edge = 0.04;
  float liquidMask = smoothstep(threshold - edge, threshold + edge, density);

  if (liquidMask <= 0.002) {
    fragColor = vec4(0.0);
    return;
  }

  // 2. Normales de superficie 3D calculadas a partir del gradiente de campo metaball
  float dL = texture(u_density, v_uv - vec2(texel.x, 0.0)).r;
  float dR = texture(u_density, v_uv + vec2(texel.x, 0.0)).r;
  float dB = texture(u_density, v_uv - vec2(0.0, texel.y)).r;
  float dT = texture(u_density, v_uv + vec2(0.0, texel.y)).r;

  vec3 normal = normalize(vec3((dL - dR) * 3.5, (dB - dT) * 3.5, 0.45));

  // 3. Brillo especular Phong/Blinn que sigue la coordenada del cursor
  vec3 lightPos = vec3(u_cursorPos, 0.55);
  vec3 surfacePos = vec3(v_uv, 0.0);
  vec3 lightDir = normalize(lightPos - surfacePos);
  vec3 viewDir = vec3(0.0, 0.0, 1.0);
  vec3 halfVec = normalize(lightDir + viewDir);

  float spec = pow(max(0.0, dot(normal, halfVec)), 28.0) * liquidMask;

  // 4. Tornasolado / Película de aceite (fresnel + desfase cromático de onda)
  float fresnel = pow(1.0 - max(0.0, dot(normal, viewDir)), 2.4);
  vec3 oilSheen = 0.5 + 0.5 * cos(6.28318 * (vec3(0.0, 0.33, 0.67) + fresnel * 1.6 + normal.x * 0.4));

  // 5. Adaptabilidad cromática: combina color fluido con section glow y oscurecimiento
  vec3 baseTone = mix(u_fluidColor, u_glowColor, 0.45);
  // En secciones claras se oscurece para preservar contraste >= 4.5:1
  baseTone = mix(baseTone, vec3(0.08, 0.03, 0.01), u_darkenFactor);

  vec3 liquidColor = mix(baseTone, u_emissionColor, clamp(density * 0.6, 0.0, 0.85));
  liquidColor += spec * 0.85 + oilSheen * 0.22 * fresnel;

  fragColor = vec4(liquidColor, liquidMask * 0.94);
}
`;
