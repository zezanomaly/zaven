# Quickstart & Verification Guide: Rediseño Inmersivo de Drop Gallery

**Feature Branch**: `021-immersive-drop-gallery`  
**Date**: 2026-10-31  
**Spec Reference**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

---

## 1. Prerrequisitos de Entorno

- **Node.js**: v20.x o superior.
- **NPM**: v10.x o superior.
- **Workspace**: Directorio raíz `D:\PROYECTOS PYTHON\ZAVEN`.
- **Dependencias de frontend**: Instaladas en `frontend/` (`npm install`).

---

## 2. Configuración y Ejecución del Servidor

```bash
# 1. Navegar al frontend
cd frontend

# 2. Instalar dependencias requeridas (incluyendo three y @types/three)
npm install three @types/three

# 3. Ejecutar suite de pruebas unitarias y de integración
npm test

# 4. Iniciar servidor de desarrollo en modo Storefront
npm run dev
```

La aplicación quedará disponible en `http://localhost:4321/`.

---

## 3. Escenarios de Verificación Empírica

### Escenario 1: Recorrido Cinemático del Pasillo Tridimensional (User Story 1, SC-005)
1. Abrir `http://localhost:4321/` en el navegador.
2. Hacer scroll descendente hasta la sección **Drop Gallery** (`#drop-activo`).
3. **Verificación**:
   - El canvas tridimensional se ancla suavemente (*sticky pinning*) ocupando el viewport.
   - El desplazamiento vertical impulsa el avance de la cámara a lo largo del eje Z ($Z = 5.0 \to Z = -18.0$) a 60 FPS estables.
   - A izquierda y derecha se revelan las colecciones reales de ZAVEN suspendidas sobre rieles dorados con niebla volumétrica.
   - Al alcanzar el final del track (600vh), la sección se desancla de forma natural (*unpinning* continuo) permitiendo que la página continúe hacia la siguiente sección.

---

### Escenario 2: Selección Aleatoria y Estabilidad de Prenda en Sesión (User Story 2, SC-003)
1. Observar la pieza exhibida en cada posición de colección (anotar las prendas mostradas).
2. Desplazarse arriba y abajo varias veces por el pasillo.
3. Hacer clic en una colección, navegar a su página de detalle (`/colecciones/[slug]`) y pulsar el botón **Atrás** del navegador.
4. Redimensionar la ventana o rotar el dispositivo.
5. **Verificación**:
   - Las prendas exhibidas se mantienen **estrictamente idénticas** sin parpadeos ni alternancias indeseadas.
   - Abrir DevTools > Application > Session Storage: verificar que la clave `zaven:drop_gallery_selection` contiene el mapa determinista `{ [collectionSlug]: productSlug }`.
   - Abrir una nueva pestaña en modo incógnito: constatar que se genera una selección limpia e independiente.

---

### Escenario 3: Interacción de Enfoque y Ficha Descriptiva (User Story 3, SC-004, SC-006)
1. Hacer clic sobre la prenda o percha de cualquier colección del pasillo.
2. **Verificación**:
   - La pieza seleccionada se anima al centro del campo visual ($X: 0.0, Y: 1.15, Z: -1.0$) en $< 400\text{ms}$ con curva suave `cubic-bezier(0.16, 1, 0.3, 1)`.
   - El resto de colecciones reducen su luminosidad y opacidad al 30% (opacidad residual 0.3).
   - Emerge la ficha lateral informativa (o bottom sheet en móvil) con el nombre de la colección, concepto editorial y badge.
   - El scroll vertical de la página queda bloqueado (*body scroll lock*).
   - Al hacer clic en el botón principal **"Ver colección"**, el navegador navega a `/colecciones/[slug]` (nunca a la prenda individual).
   - Al pulsar la tecla `Escape`, hacer clic fuera o deslizar hacia abajo en móvil ($\ge 40\text{px}$), la ficha se cierra, la cámara se restaura y el scroll se desbloquea.

---

### Escenario 4: Accesibilidad por Teclado y Controles Secuenciales (User Story 4, SC-007)
1. Recargar la página y navegar exclusivamente usando la tecla `Tab`.
2. **Verificación**:
   - El `<canvas>` no captura foco (`tabindex="-1"`).
   - El foco se transfiere a los marcadores laterales (`role="tablist"` / `role="tab"`), recibiendo un anillo de foco dorado visible (`:focus-visible`, contraste $\ge 3:1$).
   - Al pulsar `Enter` o `Espacio` en un marcador, la vista se traslada a la colección y se abre la ficha informativa modal (`role="dialog"` con `aria-modal="true"`).
   - El foco queda atrapado dentro de la ficha mientras permanece abierta.
   - Los botones de navegación secuencial "Anterior" y "Siguiente" permiten transitar entre colecciones y se deshabilitan (`disabled`) correctamente en la primera y última posición.

---

### Escenario 5: Preferencia de Movimiento Reducido (User Story 4, CHK019)
1. Activar en el sistema operativo o en DevTools la emulación `prefers-reduced-motion: reduce`.
2. Interactuar con los marcadores y abrir fichas de colección.
3. **Verificación**:
   - Se suprimen todas las interpolaciones continuas de cámara.
   - Las transiciones entre colecciones se realizan mediante saltos directos instantáneos (duración 0ms).
   - La apertura y cierre de la ficha informativa se produce de forma inmediata sin animación gradual.

---

### Escenario 6: Resiliencia y Modo Alternativo sin WebGL (User Story 5, SC-008)
1. En DevTools > Rendering, deshabilitar WebGL o bloquear el contexto en el navegador.
2. Recargar `http://localhost:4321/`.
3. **Verificación**:
   - La sección detecta la ausencia de WebGL y no arroja excepciones en consola.
   - Se renderiza de inmediato una cuadrícula editorial bidimensional accesible de 1 columna (móvil), 2 columnas (tableta) y 3 columnas (escritorio).
   - Todas las colecciones y sus prendas representativas son visibles, interactivas y conducen a sus rutas oficiales `/colecciones/[slug]`.

---

### Escenario 7: Suspensión de Recursos y Ciclo de Vida (FR-020, SC-005)
1. Desplazarse por la página de inicio hasta dejar la Drop Gallery fuera del viewport.
2. Abrir DevTools Performance / Sensors y verificar el consumo de CPU.
3. Cambiar de pestaña en el navegador (`document.visibilityState === 'hidden'`).
4. **Verificación**:
   - El bucle `requestAnimationFrame` se suspende de inmediato (`cancelAnimationFrame`).
   - El consumo de CPU se reduce a $< 2\%$.
   - Al regresar a la pestaña o hacer scroll de reingreso a la sección, el bucle se reactiva de forma instantánea en $< 16\text{ms}$ sin parpadeos visuales ni tirones de cuadro.

---

## 4. Comandos de Verificación Automatizada

```bash
# Ejecutar verificación de tipos y contratos
npm run check

# Ejecutar las pruebas unitarias de la galería 3D y componentes
npx vitest run src/tests/drop-gallery.test.ts

# Validar que no haya regresiones en los tests existentes del proyecto
npm test
```
