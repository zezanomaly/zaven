/**
 * Modo degradado bidimensional editorial accesible (Fallback sin WebGL) para Drop Gallery.
 * Feature Branch: 021-immersive-drop-gallery
 * Requerimientos: FR-019, SC-008
 */

export function activate2DFallback(): void {
  const fallbackElement = document.getElementById('drop-gallery-fallback');
  const canvasWrap = document.getElementById('drop-gallery-canvas-wrap');
  const markers = document.getElementById('drop-gallery-markers');
  const ticks = document.getElementById('ticks');
  const track = document.getElementById('drop-gallery-track');
  const stage = document.getElementById('drop-gallery-stage');
  const loader = document.getElementById('aisleLoader');
  const tag = document.getElementById('tag');
  const hint = document.getElementById('hint');
  const header = typeof document.querySelector === 'function'
    ? (document.querySelector('.aisle__top') as HTMLElement | null)
    : null;

  if (loader) {
    loader.classList.add('is-hidden');
    loader.style.display = 'none';
  }
  if (canvasWrap) {
    canvasWrap.style.display = 'none';
  }
  if (markers) {
    markers.style.display = 'none';
  }
  if (ticks) {
    ticks.style.display = 'none';
  }
  if (tag) {
    tag.style.display = 'none';
  }
  if (hint) {
    hint.style.display = 'none';
  }
  if (header) {
    header.style.display = 'none';
  }
  if (track) {
    // Reducir la altura del track en modo degradado para evitar scroll innecesario de 660vh
    track.style.height = 'auto';
    track.style.minHeight = 'auto';
  }
  if (stage) {
    stage.style.height = 'auto';
    stage.style.position = 'relative';
    stage.style.top = '0';
    stage.style.overflow = 'visible';
  }

  if (fallbackElement) {
    fallbackElement.classList.remove('hidden');
    fallbackElement.style.position = 'relative';
  }
}
