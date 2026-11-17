# Quickstart Guide: Validación del Sistema de Temas del Storefront

**Feature**: `015-storefront-theme-system`  
**Date**: 2026-10-30  
**Spec Reference**: [spec.md](./spec.md)  
**Contracts**: [contracts/theme-api.md](./contracts/theme-api.md) | [contracts/theme-tokens-map.md](./contracts/theme-tokens-map.md)

---

## 1. Prerrequisitos

- Node.js 18+ instalado.
- Dependencias de frontend instaladas en `frontend/` (`npm --prefix frontend install`).

---

## 2. Ejecución de Pruebas Automatizadas

Para validar la biblioteca de temas y certificar la ausencia de regresiones:

```bash
# Ejecutar la suite completa de pruebas unitarias y de integración del frontend
npm test --prefix frontend
```

### Comprobación de Cobertura Específica de Tematización:
- Debe ejecutar y aprobar la suite `frontend/tests/theme.test.ts` (18 pruebas base de `theme.ts`).
- Debe ejecutar las pruebas de conmutación y persistencia del Storefront en `frontend/src/tests/storefront-theme.test.ts`.

---

## 3. Escenarios de Validación Manual en Navegador

### Escenario 1: Alternancia Instantánea en Cabecera y Menú Móvil
1. Iniciar el servidor de desarrollo local:
   ```bash
   npm --prefix frontend run dev
   ```
2. Abrir `http://localhost:4321/` en el navegador.
3. Verificar que la página carga inicialmente en Dark Mode (o el tema preferido del SO).
4. Hacer clic en el botón conmutador de tema (`.theme-toggle-btn`) ubicado en la cabecera:
   - **Resultado Esperado**: La página cambia a Light Mode instantáneamente (< 50 ms) sin recargar. Los fondos se transforman a Marfil cálido/blanco, los textos a Asfalto profundo, y el logotipo refleja el isologo positivo.
5. Reducir la ventana a resolución móvil (< 768px), abrir el menú hamburguesa y verificar la presencia y funcionalidad del conmutador dentro del cajón de navegación.

### Escenario 2: Prevención de FOUC y Persistencia de Sesión
1. Con la tienda en Light Mode, recargar la página forzadamente (`Ctrl+F5` o `Cmd+Shift+R`).
   - **Resultado Esperado**: La página se renderiza directamente en Light Mode desde el primer milisegundo (0 ms FOUC), sin destellos de fondo oscuro previo.
2. Navegar a `/colecciones`, `/productos/drop-01-camiseta-oversized-asfalto`, `/nosotros` y `/contacto`.
   - **Resultado Esperado**: Todas las vistas conservan el Light Mode sin cambios inesperados.

### Escenario 3: Sincronización Multi-Pestaña en Tiempo Real
1. Abrir dos pestañas simultáneas en `http://localhost:4321/` y `http://localhost:4321/colecciones`.
2. En la primera pestaña, conmutar a Dark Mode.
   - **Resultado Esperado**: La segunda pestaña transmuta automáticamente a Dark Mode en tiempo real sin recargar la página.

### Escenario 4: Validación de Formulario y Retroalimentación Multimodal
1. Abrir `/contacto` o localizar el formulario `LeadCaptureForm` en cualquier página.
2. Enviar el formulario vacío para detonar los estados de error.
   - **Resultado Esperado**: Los mensajes de validación combinan color semántico (`--color-error`), icono de advertencia explícito y texto legible, cumpliendo con WCAG 2.2 AA (1.4.1).

### Escenario 5: No Regresión en Sitio Administrador
1. Navegar a `http://localhost:4321/admin/login` o `http://localhost:4321/admin/dashboard`.
2. Conmutar el tema en el panel administrativo.
   - **Resultado Esperado**: El backoffice opera con absoluta normalidad, sin conflictos de estilos ni regresiones visuales.
