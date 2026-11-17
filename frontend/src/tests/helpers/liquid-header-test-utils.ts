/**
 * Utilidades de Testing y Mocks para Liquid Header
 * Feature: 028-interactive-liquid-header
 */

import { vi } from 'vitest';

/**
 * Crea un mock completo para WebGL2RenderingContext en entornos JSDOM
 */
export function createWebGL2MockContext(): Partial<WebGL2RenderingContext> {
  return {
    VERSION: 0x1f02,
    SHADING_LANGUAGE_VERSION: 0x8b8c,
    VENDOR: 0x1f00,
    RENDERER: 0x1f01,
    MAX_TEXTURE_IMAGE_UNITS: 0x8872,
    MAX_COMBINED_TEXTURE_IMAGE_UNITS: 0x8b4c,
    MAX_CUBE_MAP_TEXTURE_SIZE: 0x8073,
    MAX_TEXTURE_SIZE: 0x0d33,
    MAX_VERTEX_OUTPUT_COMPONENTS: 0x8dfa,
    MAX_FRAGMENT_INPUT_COMPONENTS: 0x8dfb,
    MAX_VERTEX_ATTRIBS: 0x8b4b,
    canvas: {} as any,
    drawingBufferWidth: 840,
    drawingBufferHeight: 64,
    getContextAttributes: vi.fn().mockReturnValue({ alpha: true, xrCompatible: false }),
    createShader: vi.fn().mockReturnValue({}),
    shaderSource: vi.fn(),
    compileShader: vi.fn(),
    getShaderParameter: vi.fn().mockReturnValue(true),
    getShaderInfoLog: vi.fn().mockReturnValue(''),
    createProgram: vi.fn().mockReturnValue({}),
    attachShader: vi.fn(),
    linkProgram: vi.fn(),
    getProgramParameter: vi.fn().mockReturnValue(true),
    getProgramInfoLog: vi.fn().mockReturnValue(''),
    useProgram: vi.fn(),
    createBuffer: vi.fn().mockReturnValue({}),
    bindBuffer: vi.fn(),
    bufferData: vi.fn(),
    createTexture: vi.fn().mockReturnValue({}),
    bindTexture: vi.fn(),
    texImage2D: vi.fn(),
    texImage3D: vi.fn(),
    texStorage2D: vi.fn(),
    texStorage3D: vi.fn(),
    texSubImage2D: vi.fn(),
    texSubImage3D: vi.fn(),
    compressedTexImage2D: vi.fn(),
    compressedTexSubImage2D: vi.fn(),
    copyTexSubImage2D: vi.fn(),
    drawBuffers: vi.fn(),
    readBuffer: vi.fn(),
    blitFramebuffer: vi.fn(),
    renderbufferStorage: vi.fn(),
    renderbufferStorageMultisample: vi.fn(),
    createRenderbuffer: vi.fn().mockReturnValue({}),
    bindRenderbuffer: vi.fn(),
    framebufferRenderbuffer: vi.fn(),
    createVertexArray: vi.fn().mockReturnValue({}),
    bindVertexArray: vi.fn(),
    deleteVertexArray: vi.fn(),
    deleteFramebuffer: vi.fn(),
    deleteRenderbuffer: vi.fn(),
    deleteTexture: vi.fn(),
    deleteProgram: vi.fn(),
    deleteShader: vi.fn(),
    deleteBuffer: vi.fn(),
    isContextLost: vi.fn().mockReturnValue(false),
    texParameteri: vi.fn(),
    createFramebuffer: vi.fn().mockReturnValue({}),
    bindFramebuffer: vi.fn(),
    framebufferTexture2D: vi.fn(),
    checkFramebufferStatus: vi.fn().mockReturnValue(36053 /* FRAMEBUFFER_COMPLETE */),
    viewport: vi.fn(),
    clearColor: vi.fn(),
    clearDepth: vi.fn(),
    clearStencil: vi.fn(),
    depthRange: vi.fn(),
    stencilFunc: vi.fn(),
    stencilOp: vi.fn(),
    stencilMask: vi.fn(),
    clear: vi.fn(),
    drawArrays: vi.fn(),
    drawElements: vi.fn(),
    drawElementsInstanced: vi.fn(),
    drawArraysInstanced: vi.fn(),
    getUniformLocation: vi.fn().mockReturnValue({}),
    getActiveUniform: vi.fn().mockReturnValue({ name: 'u_test', size: 1, type: 0x8b5e }),
    getActiveAttrib: vi.fn().mockReturnValue({ name: 'a_test', size: 1, type: 0x8b50 }),
    getAttribLocation: vi.fn().mockReturnValue(0),
    enableVertexAttribArray: vi.fn(),
    disableVertexAttribArray: vi.fn(),
    vertexAttribPointer: vi.fn(),
    uniform1f: vi.fn(),
    uniform2f: vi.fn(),
    uniform3f: vi.fn(),
    uniform1i: vi.fn(),
    enable: vi.fn(),
    disable: vi.fn(),
    blendFunc: vi.fn(),
    blendFuncSeparate: vi.fn(),
    blendEquation: vi.fn(),
    blendEquationSeparate: vi.fn(),
    depthFunc: vi.fn(),
    depthMask: vi.fn(),
    colorMask: vi.fn(),
    cullFace: vi.fn(),
    frontFace: vi.fn(),
    scissor: vi.fn(),
    pixelStorei: vi.fn(),
    activeTexture: vi.fn(),
    getShaderPrecisionFormat: vi.fn().mockReturnValue({ rangeMin: 127, rangeMax: 127, precision: 23 }),
    getParameter: vi.fn().mockImplementation((param: number) => {
      if (!param || param === 0x1f02 /* VERSION */) return 'WebGL 2.0 (OpenGL ES 3.0)';
      if (param === 0x8b8c /* SHADING_LANGUAGE_VERSION */) return 'WebGL GLSL ES 3.00';
      if (param === 0x1f00 /* VENDOR */) return 'WebKit';
      if (param === 0x1f01 /* RENDERER */) return 'WebKit WebGL';
      if (param === 0x8b86 /* ACTIVE_UNIFORMS */) return 0;
      if (param === 0x8b89 /* ACTIVE_ATTRIBUTES */) return 0;
      if (param === 0x8872 /* MAX_TEXTURE_IMAGE_UNITS */) return 16;
      if (param === 0x8b4c /* MAX_COMBINED_TEXTURE_IMAGE_UNITS */) return 32;
      if (param === 0x8073 /* MAX_CUBE_MAP_TEXTURE_SIZE */) return 4096;
      if (param === 0x0d33 /* MAX_TEXTURE_SIZE */) return 4096;
      if (param === 0x8dfa /* MAX_VERTEX_OUTPUT_COMPONENTS */) return 64;
      if (param === 0x8dfb /* MAX_FRAGMENT_INPUT_COMPONENTS */) return 64;
      if (param === 0x8b4b /* MAX_VERTEX_ATTRIBS */) return 16;
      return 16;
    }),
    getExtension: vi.fn().mockReturnValue({ loseContext: vi.fn() }),
  };
}

/**
 * Instala mocks globales de WebGL2 en HTMLCanvasElement
 */
export function setupWebGL2Mock(shouldSupport = true) {
  const originalGetContext = HTMLCanvasElement.prototype.getContext;

  if (shouldSupport) {
    const mockCtx = createWebGL2MockContext();
    HTMLCanvasElement.prototype.getContext = vi.fn(function (
      this: HTMLCanvasElement,
      contextId: string,
      ...args: any[]
    ) {
      if (contextId === 'webgl2') {
        return mockCtx as any;
      }
      return originalGetContext.call(this, contextId, ...args);
    }) as any;
  } else {
    HTMLCanvasElement.prototype.getContext = vi.fn(function (
      this: HTMLCanvasElement,
      contextId: string,
      ...args: any[]
    ) {
      if (contextId === 'webgl2') {
        return null;
      }
      return originalGetContext.call(this, contextId, ...args);
    }) as any;
  }

  return () => {
    HTMLCanvasElement.prototype.getContext = originalGetContext;
  };
}

/**
 * Mock para window.matchMedia
 */
export function setupMatchMediaMock(matchesMap: Record<string, boolean>) {
  const originalMatchMedia = window.matchMedia;

  window.matchMedia = vi.fn().mockImplementation((query: string) => {
    let matches = !!matchesMap[query];
    if (!matches && query.includes(',')) {
      const parts = query.split(',').map((p) => p.trim());
      matches = parts.some((part) => !!matchesMap[part]);
    }
    return {
      matches,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    };
  });

  return () => {
    window.matchMedia = originalMatchMedia;
  };
}
