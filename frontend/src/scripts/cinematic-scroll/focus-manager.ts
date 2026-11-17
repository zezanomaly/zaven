/**
 * Gestor de asistencia de foco por teclado para escenas cinemáticas ancladas.
 * Feature: 027-cinematic-scroll-world (FR-017, WCAG 2.1 AA)
 * 
 * Garantiza que cuando un usuario navega con la tecla Tab y un elemento interactivo
 * dentro de una escena cinemática anclada recibe foco, el viewport se desplace
 * suavemente hacia él con scrollIntoView({ block: 'center', behavior: 'smooth' }).
 */

export function setupKeyboardFocusAssistance(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  const handleFocusIn = (event: FocusEvent) => {
    const target = event.target as HTMLElement | null;
    if (!target || typeof target.scrollIntoView !== 'function') {
      return;
    }

    // Verificar si el foco ocurrió dentro de una escena cinemática anclada
    const cinematicParent = target.closest(
      '.cinematic-track, #hero-cinematic, #tagline-reveal, #beneficios-showcase, #como-funciona-showcase, #social-proof-showcase, #faq-showcase, #final-cta-showcase, .social-proof-track'
    );
    if (!cinematicParent) {
      return;
    }

    try {
      target.scrollIntoView({
        block: 'center',
        behavior: 'smooth',
      });
    } catch {
      // Fallback para navegadores antiguos que no admiten objeto de opciones
      target.scrollIntoView();
    }
  };

  document.addEventListener('focusin', handleFocusIn, { passive: true });

  return () => {
    document.removeEventListener('focusin', handleFocusIn);
  };
}

/**
 * Puesta a tierra interactiva para formularios y controles de alta precisión (Feature 029, FR-007).
 * Aplica .is-interaction-grounded mientras cualquier control interno retenga el foco.
 */
export function setupFormInteractionGrounding(container: HTMLElement): () => void {
  const onFocusIn = () => {
    container.classList.add('is-interaction-grounded');
  };

  const onFocusOut = () => {
    // Si ningún control enfocado permanece dentro del contenedor
    setTimeout(() => {
      if (!container.contains(document.activeElement)) {
        container.classList.remove('is-interaction-grounded');
      }
    }, 10);
  };

  container.addEventListener('focusin', onFocusIn);
  container.addEventListener('focusout', onFocusOut);

  return () => {
    container.removeEventListener('focusin', onFocusIn);
    container.removeEventListener('focusout', onFocusOut);
  };
}
