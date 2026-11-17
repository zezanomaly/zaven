# Quickstart: Guía de Verificación del Sistema de Temas

**Feature**: Sistema de Temas Dark Mode y Light Mode para el Sitio Administrador  
**Branch**: `004-admin-theme-system`  
**Date**: 2026-10-28  
**Status**: Ready  

---

## 1. Prerrequisitos y Configuración Inicial

Asegúrate de estar en la rama de la característica y de contar con las dependencias instaladas en `frontend`:

```bash
# Verificar rama activa
git branch --show-current
# Debe responder: 004-admin-theme-system

# Instalar o validar dependencias del frontend
cd frontend
npm install
```

---

## 2. Ejecución de Pruebas Automatizadas

Ejecutar la suite completa de pruebas unitarias de TypeScript con Vitest (incluyendo la nueva suite `theme.test.ts`):

```bash
# Desde el directorio frontend/
npm test
```

### Resultado Esperado:
- 100% de pruebas aprobadas (`✓ tests/theme.test.ts` y las 6 suites existentes).
- Cobertura de validación:
  - Inicialización jerárquica (almacenado > sistema > fallback).
  - Conmutación directa e idempotente de temas (`toggleTheme`).
  - Sincronización multi-pestaña mediante evento `storage`.
  - Resiliencia y captura de excepciones cuando `localStorage` no está disponible.

---

## 3. Verificación de Compilación y Tipado Estático

Verificar que no existan errores de tipado en Astro o TypeScript:

```bash
# Desde frontend/
npm run check
npm run build
```

### Resultado Esperado:
- `astro check` reporta 0 errores de diagnóstico.
- `astro build` genera la salida estática en `dist/` sin fallos de compilación ni referencias rotas.

---

## 4. Escenarios de Validación Manual de Interfaz de Usuario

Iniciar el servidor de desarrollo local:

```bash
npm run dev
# Acceder a http://localhost:4321/admin/login
```

### Escenario 1: Conmutación en Pantalla de Inicio de Sesión (`/admin/login`)
1. Abrir `http://localhost:4321/admin/login` en el navegador.
2. Constatar que en la esquina superior derecha se encuentra el botón conmutador con icono de Sol (si cargó en modo oscuro).
3. Presionar el botón: la tarjeta de inicio de sesión, el fondo y los textos transmutan instantáneamente a Light Mode. El icono cambia a Luna y el logotipo cambia a la variante positiva.
4. Presionar nuevamente: regresa a Dark Mode de inmediato.

### Escenario 2: Conmutación en Vistas Autenticadas (`AdminLayout`)
1. Iniciar sesión o activar el "Modo Demostración".
2. Navegar a `/admin/dashboard`.
3. Constatar la presencia del botón conmutador en la cabecera superior (`admin-header`), alineado a la derecha.
4. Activar el botón:
   - Toda la interfaz (sidebar, header, tarjetas métricas, gráficos) pasa a Light Mode instantáneamente (0 ms, sin parpadeos intermedios).
   - El isologo en el sidebar cambia de negativo a positivo.
5. Navegar sucesivamente por `/admin/products`, `/admin/collections`, `/admin/inventory`, `/admin/leads` y `/admin/audit`:
   - Todas las tablas, cabeceras, filas alternadas, insignias y modales conservan contraste nítido y armonía estética en ambos modos.

### Escenario 3: Prevención de FOUC al Recargar
1. Con la interfaz en Light Mode, presionar `Ctrl + F5` (o `Cmd + Shift + R`) para forzar una recarga completa.
2. **Criterio de Aprobación**: La página debe renderizarse inmediatamente en Light Mode desde el primer frame; no debe percibirse ningún destello o parpadeo oscuro previo.
3. Conmutar a Dark Mode y repetir la recarga: la página carga inmediatamente oscura sin destellos blancos.

### Escenario 4: Sincronización Multi-Pestaña en Tiempo Real
1. Abrir dos pestañas contiguas:
   - Pestaña A: `http://localhost:4321/admin/products`
   - Pestaña B: `http://localhost:4321/admin/inventory`
2. En la Pestaña A, pulsar el conmutador para cambiar de tema.
3. Observar la Pestaña B: debe transmutar al nuevo tema inmediatamente en tiempo real (< 50 ms) sin necesidad de recargarla.

### Escenario 5: Navegación por Teclado y Accesibilidad WCAG AA
1. Navegar por la página utilizando la tecla `Tab`.
2. Al llegar al conmutador de tema, verificar que se dibuja un contorno de enfoque visible (`:focus-visible`) de alto contraste con acento Naranja Señal.
3. Presionar `Enter` o `Espacio`: el tema conmuta inmediatamente.
4. Inspeccionar con el lector de pantalla o inspector de accesibilidad: el atributo `aria-label` comunica claramente la acción correspondiente ("Cambiar a modo claro" o "Cambiar a modo oscuro").
