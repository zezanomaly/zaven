# Quickstart & Verification Guide: Experiencia de Scroll Inmersiva y Header Flotante

**Feature**: `026-immersive-scroll-header` | **Date**: 2026-11-10 | **Spec**: [spec.md](./spec.md)

---

## 1. Preparación del Entorno de Verificación

### Prerrequisitos
- Node.js 20+ y npm instalados en el entorno de desarrollo.
- Navegador moderno con DevTools habilitadas (Chromium, Firefox o Safari).

### Comandos de Arranque
Desde la raíz del proyecto (`D:\PROYECTOS PYTHON\ZAVEN`):

```bash
# Navegar al directorio frontend y levantar el servidor de desarrollo Astro
cd frontend
npm run dev
```

La aplicación estará disponible localmente en `http://localhost:4321/`.

---

## 2. Escenarios de Validación End-to-End

### Escenario 1: Header Flotante y Transición Suave de Scroll
1. Abrir `http://localhost:4321/` con el scroll en la posición inicial (`scrollY = 0`).
2. **Resultado Esperado**: El encabezado no posee barra de fondo, borde inferior ni sombra (`background: transparent; border: none; box-shadow: none`). El logotipo y enlaces flotan directamente sobre el fondo del Hero.
3. Desplazar la página hacia abajo hasta superar los 50 píxeles (`scrollY > 50px`).
4. **Resultado Esperado**: El encabezado transiciona suavemente (250ms `ease`) adquiriendo fondo semitransparente al 85% (`color-mix`), borde inferior sutil de 1px y sombra `0 1px 3px rgba(0,0,0,0.15)`. Los textos incorporan `text-shadow: 0 1px 2px rgba(0,0,0,0.3)`.
5. Desplazar de regreso a la parte superior (`scrollY <= 50px`).
6. **Resultado Esperado**: El encabezado retorna a transparencia total sin parpadeos visuales (*flicker*).

---

### Escenario 2: Hero - Entrada Escalonada y Parallax de Prenda
1. Recargar la página en pantalla de escritorio (`>= 1024px`) sin tocar el scroll.
2. **Resultado Esperado**: Los 5 elementos del Hero (badge, título, lead, botón CTA y tira de prueba social) entran secuencialmente con un desfase de 100ms cada uno en una transición de 600ms con curva cúbica (`cubic-bezier(0.22, 1, 0.36, 1)`).
3. Desplazar verticalmente la rueda del ratón sobre el Hero.
4. **Resultado Esperado**: La imagen de la prenda (4:5, radio 8px) se desplaza verticalmente al 15% de la velocidad de scroll (`translateY(-scrollY * 0.15)`), generando una sutil sensación de profundidad.

---

### Escenario 3: Tagline Reveal - Manifiesto Palabra a Palabra
1. Desplazarse suavemente hacia la sección "Manifiesto de postura".
2. **Resultado Esperado**: Al cruzar el margen de anticipación inferior (`rootMargin: '0px 0px -20% 0px'`), las palabras individuales (`span.reveal-word`) transicionan de `opacity: 0.28; translateY(4px)` a `opacity: 1; translateY(0)` con duración de 600ms.
3. Inspeccionar el elemento en DevTools: comprobar que cada palabra activa es desobservada (`unobserve`) inmediatamente.

---

### Escenario 4: Beneficios - Cascada y Micro-parallax de Iconos
1. Desplazarse hacia "Diseñado con intención, confeccionado con rigor".
2. **Resultado Esperado**: El grid `.benefits-grid` se activa al 10% de visibilidad con `rootMargin: '0px 0px -15% 0px'`. Las 4 tarjetas entran en cascada escalonada con retraso proporcional (`120ms * index`).
3. En escritorio, continuar desplazando la vista:
4. **Resultado Esperado**: Las cajas de icono (`.benefit-icon-box`) aplican un micro-parallax al 5% (`translateY(-scrollY * 0.05)`). Al posar el cursor sobre cualquier tarjeta, la micro-interacción hover (`translateY(-2px)`) convive sin conflicto.

---

### Escenario 5: Proceso de Compra - Línea de Progreso y Revelado Alternado
1. Desplazarse hacia la sección "Cómo funciona la compra de autor".
2. **Resultado Esperado**: La línea vertical central en `.how-grid::before` se dibuja sincronizada al scroll mediante `transform: scaleY(--scroll-progress)` hasta completarse al 100% cuando el paso 03 entra en el área focal.
3. Las tarjetas 01 y 03 entran desde la izquierda (`translateX(-20px)` a 0) y la tarjeta 02 entra desde la derecha (`translateX(20px)` a 0).
4. En escritorio, los badges numéricos exhiben un micro-parallax al 10% (`translateY(-scrollY * 0.1)`).

---

### Escenario 6: Accesibilidad, Rendimiento y Movimiento Reducido
1. En Chrome DevTools, abrir *Rendering* y activar `Emulate CSS media feature prefers-reduced-motion: reduce`.
2. Recargar la página:
3. **Resultado Esperado**: Todo el contenido aparece de forma instantánea (0ms) sin animaciones cinéticas, sin parallax y con la línea de progreso estática.
4. Abrir la pestaña *Performance* y registrar un scroll continuo:
5. **Resultado Esperado**: La tasa de cuadros se mantiene a 60 FPS estables (<16.6ms por frame) sin picos de layout thrashing.
6. En modo móvil (`< 1024px` o emulación táctil), verificar que todo el parallax se encuentra desactivado.
7. Comprobar que el contraste de color en ambos temas (`dark` y `light`) cumple WCAG AA (≥ 4.5:1).
