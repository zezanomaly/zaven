# Quickstart & Verification Guide: Stacking Cards Scroll Animation

**Feature Branch**: `030-stacking-cards-animation`  
**Date**: 2026-11-15  
**Spec**: [spec.md](./spec.md)  
**Status**: Approved (Phase 1 Output)

---

## 1. Prerrequisitos del Entorno

- **Node.js**: v20+ o v22+
- **Gestor de Paquetes**: `npm`
- **Navegador**: Chromium 115+ (Chrome/Edge), Safari 16+, Firefox 115+
- **Directorio de Trabajo**: `frontend/`

---

## 2. Comandos de Verificación Automatizada

### 2.1. Ejecución de la Suite de Pruebas Unitarias e Integración (Vitest)
Verifica que las pruebas del storefront y los componentes de scroll pasen al 100%:

```bash
cd frontend
npm test
```

*Resultado Esperado:*
- Todas las suites de pruebas en `src/tests/` pasan sin fallos ni regresiones.
- Pruebas de accesibilidad (`scroll-motion-accessibility.test.ts`), interacción de leads (`lead-capture-grounding.test.ts`) y sincronización de anclas (`anchor-sync.test.ts`) aprobadas al 100%.

### 2.2. Verificación Estática de Tipos (Astro Check & TypeScript)
```bash
cd frontend
npx astro check
```

*Resultado Esperado:* `Result (X files): 0 errors, 0 warnings`.

### 2.3. Verificación de Compilación de Producción
```bash
cd frontend
npm run build
```

*Resultado Esperado:* Compilación exitosa generando el directorio `dist/` con 0 errores y 0 kB de dependencias externas añadidas.

---

## 3. Escenarios de Validación Manual en Navegador

Inicia el servidor de desarrollo local:
```bash
cd frontend
npm run dev
```
Accede a `http://localhost:4321/` y ejecuta los siguientes 5 escenarios de prueba:

### Escenario 1: Apilamiento Progresivo en Prueba Social
1. Realiza desplazamiento descendente hacia `#social-proof-showcase`.
2. Observa la tarjeta de presentación y métricas institucionales anclarse en la parte superior.
3. Continúa el scroll: verifica que la segunda tarjeta (Mateo Cifuentes) se superpone en una capa superior, mientras la primera reduce su escala a `0.95` con sombra difusa y atenuación lumínica del 10%, dejando visible su borde superior de ~24px.
4. Repite el avance hasta apilar las 4 tarjetas y comprueba que la sección se libera limpiamente hacia FAQ.
5. Haz scroll ascendente (inverso) y valida que las tarjetas se desapilan en orden simétrico retornando a su escala original.

### Escenario 2: Exploración por Capas en FAQ
1. Desciende a `#faq-showcase`.
2. Observa cómo las 4 tarjetas temáticas se apilan progresivamente con su cabecera expuesta.
3. Despliega una pregunta de la tarjeta activa mediante clic o pulsando `Enter`/`Espacio`.
4. Verifica que la respuesta se despliega suavemente sin alterar la posición relativa de las tarjetas previas.
5. Si la respuesta es extensa, valida que la tarjeta permite desplazamiento interno vertical (`overflow-y: auto`) sin recortar texto.

### Escenario 3: Secuencia de Conversión en CTA y CTA Final
1. Desplázate hacia el cierre de la página (`#final-cta-showcase`).
2. Verifica el anclaje de la tarjeta del CTA Primario ("El arte gráfico no espera a nadie").
3. Al avanzar el scroll, comprueba que la tarjeta de captación VIP (`LeadCaptureForm`) emerge y se superpone sobre la anterior.
4. Haz clic en el campo de entrada de correo electrónico: comprueba que la tarjeta activa se estabiliza inmediatamente (`:focus-within { transform: none !important; }`).
5. Inspecciona el DOM y valida que el campo señuelo honeypot conserva sus atributos inmutables (`name="website"`, `aria-hidden="true"`, `tabindex="-1"`, `autocomplete="off"`).

### Escenario 4: Modo Accesible (`prefers-reduced-motion: reduce`)
1. En las DevTools del navegador, abre el panel de emulación y activa la preferencia `prefers-reduced-motion: reduce` (o configúralo en las preferencias del sistema operativo).
2. Recarga la página y navega por las cuatro secciones.
3. Valida que todas las tarjetas se presentan en un flujo vertical estático tradicional sin anclajes sticky acumulados, sin animaciones de escala y con 100% de legibilidad inmediata.

### Escenario 5: Navegación por Enlace Ancla Directo (Deep-Linking)
1. En una nueva pestaña, navega directamente a `http://localhost:4321/#faq` o `http://localhost:4321/#final-cta-showcase`.
2. Valida que la página aterriza en el ancla exacta en menos de 100ms mediante sincronización determinista a 0ms, sin parpadeos ni deformaciones visuales.
