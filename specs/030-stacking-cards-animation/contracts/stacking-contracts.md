# UI & DOM Contract: Stacking Cards Architecture

**Feature Branch**: `030-stacking-cards-animation`  
**Date**: 2026-11-15  
**Spec**: [spec.md](../spec.md)  
**Status**: Approved (Phase 1 Output)

---

## 1. Convención de Selectores y Atributos de Datos

Todos los componentes que implementen el patrón Stacking Cards deben cumplir de forma estricta con los siguientes atributos y selectores semánticos:

| Atributo Data | Valores Permitidos | Elemento DOM | Propósito |
| :--- | :--- | :--- | :--- |
| `data-stack-track` | `"social-proof"`, `"faq"`, `"cta-stack"` | `<section class="stacking-track">` | Contenedor externo que define la altura vertical total de desplazamiento. |
| `data-stack-card` | `"true"` | `<article class="stacking-card">` o `<div class="stacking-card">` | Unidad de tarjeta apilable con anclaje sticky. |
| `data-stack-index` | `"0"`, `"1"`, `"2"`, `"3"` | Cada `.stacking-card` | Índice ordinal para el cálculo del desfase superior y jerarquía de capas. |
| `data-grounding-container` | `"true"` | `.stacking-card` o formulario interior | Marca el contenedor que aplica puesta a tierra inmediata en foco. |

---

## 2. Estructura de Marcado por Sección

### 2.1. Prueba Social (`SocialProofSection.astro`)
```html
<section 
  id="social-proof-showcase" 
  class="stacking-track social-proof-stack-track" 
  data-stack-track="social-proof" 
  aria-labelledby="proof-heading"
>
  <div class="stacking-cards-container">
    <!-- Tarjeta 0: Métricas Institucionales -->
    <article class="stacking-card proof-card intro-card" data-stack-card="true" data-stack-index="0">
      <div class="card-inner">
        <span class="proof-badge">Comunidad y respaldo</span>
        <h2 id="proof-heading" class="proof-title">La voz de quienes visten autor</h2>
        <div class="stats-bar"><!-- métricas 100 piezas, 240g, 4.9/5 --></div>
      </div>
    </article>

    <!-- Tarjetas 1..3: Testimonios individuales -->
    <article class="stacking-card proof-card testimonial-card" data-stack-card="true" data-stack-index="1">
      <!-- Testimonio Mateo Cifuentes -->
    </article>
    <article class="stacking-card proof-card testimonial-card" data-stack-card="true" data-stack-index="2">
      <!-- Testimonio Juliana Vargas -->
    </article>
    <article class="stacking-card proof-card testimonial-card" data-stack-card="true" data-stack-index="3">
      <!-- Testimonio Daniel Restrepo -->
    </article>
  </div>
</section>
```

### 2.2. Preguntas Frecuentes (`FaqSection.astro`)
```html
<section 
  id="faq-showcase" 
  class="stacking-track faq-stack-track" 
  data-stack-track="faq" 
  aria-labelledby="faq-heading"
>
  <div class="stacking-cards-container">
    <!-- Tarjeta Temática 0: Exclusividad y Tirajes (Preguntas 1 y 2) -->
    <article class="stacking-card faq-thematic-card" data-stack-card="true" data-stack-index="0">
      <div class="card-inner">
        <h3 class="faq-category-title">Tirajes, Exclusividad y Edición Limitada</h3>
        <details class="faq-item" id="faq-1"><!-- Acordeón 1 --></details>
        <details class="faq-item" id="faq-2"><!-- Acordeón 2 --></details>
      </div>
    </article>

    <!-- Tarjetas Temáticas 1..3 -->
    <article class="stacking-card faq-thematic-card" data-stack-card="true" data-stack-index="1">
      <!-- Compra Asistida y Medios de Pago (Preguntas 3 y 4) -->
    </article>
    <article class="stacking-card faq-thematic-card" data-stack-card="true" data-stack-index="2">
      <!-- Despachos Nacionales y Selección de Talla (Preguntas 5 y 6) -->
    </article>
    <article class="stacking-card faq-thematic-card" data-stack-card="true" data-stack-index="3">
      <!-- Serigrafía Textil y Garantías de Confección (Preguntas 7 y 8) -->
    </article>
  </div>
</section>
```

### 2.3. CTA y CTA Final (`FinalCtaSection.astro`)
```html
<section 
  id="final-cta-showcase" 
  class="stacking-track conversion-stack-track" 
  data-stack-track="cta-stack" 
  aria-labelledby="final-cta-heading"
>
  <div class="stacking-cards-container">
    <!-- Tarjeta 0: Llamado a la Acción Primario -->
    <article class="stacking-card conversion-card cta-primary-card" data-stack-card="true" data-stack-index="0">
      <div class="card-inner">
        <span class="final-cta-badge">Asegura tu pieza</span>
        <h2 id="final-cta-heading" class="final-cta-title">El arte gráfico no espera a nadie</h2>
        <a href="#drop-activo" class="btn-final-primary" id="final-primary-cta">
          <span>Explorar colección</span>
        </a>
      </div>
    </article>

    <!-- Tarjeta 1: Captación VIP / Formulario Lead Capture -->
    <article 
      class="stacking-card conversion-card cta-lead-card" 
      data-stack-card="true" 
      data-stack-index="1"
      data-grounding-container="true"
    >
      <div class="card-inner">
        <div class="lead-form-wrapper">
          <LeadCaptureForm variant="card" source="home_final_cta" />
        </div>
      </div>
    </article>
  </div>
</section>
```

---

## 3. Invariantes del Contrato DOM

1. **Inmutabilidad del Honeypot**: El elemento `<input name="website" tabindex="-1" autocomplete="off" />` debe permanecer envuelto en `<div class="honeypot-field" aria-hidden="true">` con `left: -9999px; position: absolute;` en todo momento.
2. **Área táctil mínima**: Todo control clickeable (`<button>`, `<a>`, `<summary>`, `<input>`) debe mantener una caja delimitadora mínima de `44px x 44px`.
3. **Anillo de foco no recortado**: Los contenedores `.card-inner` o `.stacking-card` no deben declarar `overflow: hidden` sin proveer al menos `4px` de padding perimetral para alojar `outline: 2px solid var(--color-focus)`.
