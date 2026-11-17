# Contract: Componentes y Marcado de Scroll Animations

**Feature Branch**: `029-scroll-driven-animations`  
**Date**: 2026-11-15  
**Spec**: [spec.md](../spec.md)

---

## 1. Contrato de Marcado y Data-Attributes por Sección

### 1.1. Prueba Social (`SocialProofSection.astro`)

```html
<section 
  id="social-proof-showcase" 
  class="social-proof-track" 
  data-scroll-track="horizontal" 
  data-glow="#B83A1B"
  aria-labelledby="proof-heading"
>
  <div class="social-proof-sticky-frame" data-sticky-frame="true">
    <div class="social-proof-stage" id="social-proof-stage">
      
      <!-- Slide 1: Cabecera y Métricas Institucionales -->
      <div class="proof-slide proof-intro-slide" data-slide-index="0">
        <div class="proof-header">
          <span class="proof-badge">Comunidad y respaldo</span>
          <h2 id="proof-heading" class="proof-title">La voz de quienes visten autor</h2>
          <p class="proof-subtitle">Diseñadores, creativos y coleccionistas que apuestan por prendas con postura y confección ética en Colombia.</p>
        </div>
        <div class="stats-bar">
          <!-- 3 items de métricas -->
        </div>
      </div>

      <!-- Slides 2..4: Tarjetas de Testimonios Individuales -->
      <article class="proof-slide testimonial-card" data-slide-index="1">...</article>
      <article class="proof-slide testimonial-card" data-slide-index="2">...</article>
      <article class="proof-slide testimonial-card" data-slide-index="3">...</article>
      
    </div>
  </div>
</section>
```

**Reglas de Contrato**:
- `data-scroll-track="horizontal"` identifica el contenedor para el detector de motor y el orquestador rAF.
- `z-index` del marco sticky DEBE ser estrictamente `10` (`var(--z-layer-1-social-proof, 10)`).
- En móvil (`< 768px`), `.social-proof-stage` DEBE presentar `scroll-snap-type: x mandatory` con tarjetas en `scroll-snap-align: start`.

---

### 1.2. FAQ (`FaqSection.astro`)

```html
<section 
  id="faq-showcase" 
  class="faq-section" 
  data-glow="#8A3015" 
  aria-labelledby="faq-heading"
>
  <div class="faq-container">
    <div class="faq-header" data-reveal="fade-up">
      <span class="faq-badge">Respuestas claras</span>
      <h2 id="faq-heading" class="faq-title">Preguntas frecuentes</h2>
      <p class="faq-subtitle">Todo lo que necesitas saber sobre nuestros tirajes limitados, materiales y proceso de compra asistida.</p>
    </div>

    <div class="faq-accordion-list">
      <!-- Exactamente 8 items con ID único faq-1 a faq-8 -->
      <details class="faq-item" id="faq-1" data-stagger-index="0">
        <summary class="faq-summary">
          <span class="faq-question-text">¿Cuántas unidades se producen por cada diseño?</span>
          <span class="faq-chevron" aria-hidden="true"><!-- CaretDown SVG --></span>
        </summary>
        <div class="faq-answer">
          <p class="faq-answer-text">...</p>
        </div>
      </details>
      <!-- ... faq-2 a faq-8 ... -->
    </div>
  </div>
</section>
```

**Reglas de Contrato**:
- Cada `<details class="faq-item">` declara `animation-range: entry 10% entry 40%`.
- El chevron rota exactamente 180° vía `transform: rotate(180deg)` cuando `[open]` está presente.
- La altura mínima de `.faq-summary` DEBE ser `>= 44px` para satisfacer `--min-touch-target`.

---

### 1.3. CTA y CTA Final (`FinalCtaSection.astro`)

```html
<section 
  id="final-cta-showcase" 
  class="final-cta-section" 
  data-glow="#EF4B23" 
  aria-labelledby="final-cta-heading"
>
  <div class="final-cta-container">
    <div class="final-cta-card" data-reveal="scale-focus">
      
      <!-- Bloque Superior: CTA Primario hacia Drop -->
      <div class="cta-direct-block">
        <span class="final-cta-badge">Asegura tu pieza</span>
        <h2 id="final-cta-heading" class="final-cta-title">El arte gráfico no espera a nadie</h2>
        <p class="final-cta-desc">Nuestras prendas son de tiraje estrictamente limitado y numerado a 100 unidades por referencia.</p>
        <div class="final-cta-actions">
          <a 
            href="#drop-activo" 
            class="btn-final-primary" 
            id="final-primary-cta" 
            data-track-cta="final"
            aria-label="Explorar colección de drop activo"
          >
            <span>Explorar colección</span>
            <svg class="final-icon" ...><!-- ArrowDown SVG --></svg>
          </a>
        </div>
      </div>

      <!-- Divisor Semántico -->
      <div class="final-divider" role="separator">
        <span class="divider-text">O únete a la comunidad de acceso prioritario</span>
      </div>

      <!-- Bloque Inferior: Lead Capture Form -->
      <div class="lead-form-wrapper" data-reveal="horizon-fade">
        <LeadCaptureForm 
          variant="card" 
          title="Sé el primero en acceder al próximo drop"
          description="Recibe una invitación privada antes del lanzamiento público para asegurar tu talla y número de serie exclusivo."
          source="home_final_cta"
        />
      </div>

    </div>
  </div>
</section>
```

**Reglas de Contrato**:
- `.final-cta-card` aplica escala en el rango `cover 25% cover 55%` (`scale(0.96) -> scale(1.0)`).
- La flecha del botón `.btn-final-primary .final-icon` ejecuta `translateY(3px)` en `cover 35% cover 65%`.
- Al recibir foco cualquier elemento de `LeadCaptureForm`, `.final-cta-card` y `.lead-form` aplican `:focus-within { transform: none !important; }`.
