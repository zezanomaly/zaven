# Quickstart: Validación del Header Vivo con Cápsula de Cristal Líquido Interactivo

**Feature**: `028-interactive-liquid-header`  
**Date**: 2026-11-11  
**Status**: Ready for Verification  
**Spec Reference**: [spec.md](./spec.md) | [data-model.md](./data-model.md) | [contracts/liquid-header-types.ts](./contracts/liquid-header-types.ts)  

---

## Prerrequisitos del Entorno

1. **Node.js**: Versión 20.x o superior.
2. **Dependencias del Frontend**: Instaladas en el directorio `frontend/` (`three@^0.170.0`, `astro@^5.0.0`, `vitest@^2.1.3`).
3. **Navegador**: Navegador compatible con WebGL2 (Chromium 111+, Firefox 113+, Safari 16.4+).

---

## Comandos de Arranque y Ejecución de Pruebas

Desde la raíz del repositorio o dentro de `frontend/`:

```bash
# 1. Ejecutar suite de pruebas unitarias y de integración de Vitest
npm --prefix frontend run test

# 2. Iniciar servidor de desarrollo en modo local
npm --prefix frontend run dev

# 3. Compilación estática de verificación
npm --prefix frontend run build
```

Acceder en el navegador a: `http://localhost:4321/`

---

## Escenarios de Validación End-to-End

### Escenario 1: Flotación Inicial y Condensación a Cápsula 64px
- **Objetivo**: Validar `FR-001`, `FR-002`, `FR-003`, `SC-001`, `SC-003`.
- **Procedimiento**:
  1. Cargar `http://localhost:4321/` en escritorio con `scrollY = 0`.
  2. Verificar visualmente que el header no tiene bordes, fondo opaco ni sombra, flotando libremente sobre el Hero.
  3. Desplazar la rueda del ratón hacia abajo: constatar que a partir de 50px de scroll la cápsula comienza a insinuarse visualmente mediante interpolación cúbica suave, reduciendo la escala del isotipo/enlaces de 1.00 a 0.85.
  4. Al alcanzar 300px de scroll, verificar que la cápsula se consolida en 64px de altura, 840px de ancho máximo y 32px de radio perimetral, anclada a 16px del borde superior.
  5. Desplazar hacia arriba: constatar que la transición se revierte de forma continua hasta disolverse a transparente en `scrollY <= 50px`.
- **Criterio de Aceptación**: CLS = 0.000, sin parpadeos, anclaje fijo a 300px.

---

### Escenario 2: Estela de Cursor y Viscosidad en Reposo
- **Objetivo**: Validar `FR-005`, `FR-006`, `SC-002`.
- **Procedimiento**:
  1. Con la cápsula fijada (`scrollY >= 300px`), mover el cursor sobre su superficie libre.
  2. Verificar una estela orgánica de 14 a 20 px de ancho con radio de difusión suave de 12 px y atenuación en 300 ms.
  3. Detener el cursor por completo: constatar que tras 200 ms de inmovilidad el fluido desacelera y consolida viscosidad densa en reposo a los 600 ms totales.
  4. Mover el cursor fuera de la cápsula: verificar que la velocidad se amortigua suavemente en 150 ms en el contorno sin cortes abruptos ni salpicaduras fuera del cristal.
- **Criterio de Aceptación**: Latencia sensorial < 16 ms, reposo armónico a 600 ms.

---

### Escenario 3: Impulso Radial por Clic y Pulsación Sostenida (*Hold*)
- **Objetivo**: Validar `FR-007`, `SC-006`.
- **Procedimiento**:
  1. Hacer clic simple en un espacio libre de la cápsula: verificar la propagación radial instantánea de una onda de 48 px con emisión de 6 a 12 microgotas que caen y se reabsorben en 600 ms.
  2. Hacer clic y mantener presionado el botón (*hold*): verificar que se dispara el impulso inicial una sola vez y se sostiene una micro-tensión de radio ≤ 8 px sin ráfagas repetitivas; al soltar, relaja en 300 ms.
  3. Hacer clic sobre un enlace de navegación o sobre el botón "Añadir a la bolsa": constatar que el enlace/botón responde de inmediato (0 ms de retraso) sin generar salpicaduras.
- **Criterio de Aceptación**: Cero retraso en interactividad comercial, impulso radial contenido.

---

### Escenario 4: Agitación Inercial por Desplazamiento Rápido
- **Objetivo**: Validar `FR-008`, `SC-004`.
- **Procedimiento**:
  1. Realizar un scroll vertical rápido con velocidad superior a 800 px/s.
  2. Observar la agitación del fluido interno: oscilación vertical visible acotada a ≤ 8 px que se amortigua críticamente en 450 ms retornando a la calma.
- **Criterio de Aceptación**: Tasa sostenida de 60 fps sin saltos (*jank-free*).

---

### Escenario 5: Modo Respetuoso en Dispositivos Móviles y Movimiento Reducido
- **Objetivo**: Validar `FR-010`, `SC-005`.
- **Procedimiento**:
  1. Abrir DevTools y activar `Rendering > Emulate CSS media feature prefers-reduced-motion: reduce`.
  2. Verificar que la cápsula se presenta como un bloque sólido con 85% de opacidad base de fondo y `backdrop-filter: blur(30px)`, suprimiendo Three.js y toda simulación física.
  3. Probar en viewport móvil (< 768px): verificar idéntica cápsula sólida estática sin consumo de batería.
- **Criterio de Aceptación**: 100% de cumplimiento del modo respetuoso, cero animaciones continuas.

---

### Escenario 6: Adaptabilidad Cromática y Fallback Instantáneo (< 50ms)
- **Objetivo**: Validar `FR-011`, `FR-012`, `SC-007`, `SC-008`.
- **Procedimiento**:
  1. Alternar el selector de tema: constatar emisión Naranja Señal / Marfil en tema oscuro y transmutación a ámbar profundo en tema claro, conservando ratio de contraste tipográfico ≥ 4.5:1 (WCAG AA).
  2. En DevTools, deshabilitar WebGL o forzar fallo de contexto: verificar que el encabezado conmuta en < 50 ms a la presentación sólida estática sin pantallas en blanco ni errores visibles.
- **Criterio de Aceptación**: Conmutación de fallback en < 50 ms, legibilidad certificada en ambos temas.
