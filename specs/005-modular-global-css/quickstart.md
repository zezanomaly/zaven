# Quickstart & Verification Guide: Arquitectura CSS Modular por Capas

**Feature**: `specs/005-modular-global-css/spec.md`  
**Date**: 2026-10-28  
**Target**: Validación integral pre y post implementación de la modularización de `global.css`

---

## 1. Prerrequisitos

- Node.js 18+ instalado.
- Entorno de trabajo situado en la raíz del repositorio (`D:\PROYECTOS PYTHON\ZAVEN`).
- Dependencias del frontend instaladas (`npm --prefix frontend install`).

---

## 2. Validación Automatizada de Compilación (Quality Gate 1)

Ejecutar las compuertas estáticas del frontend de Astro:

```powershell
# 1. Comprobación de tipado y componentes Astro
npm --prefix frontend run check

# 2. Compilación y empaquetado de producción
npm --prefix frontend run build
```

**Resultado Esperado**:
- `astro check`: 0 errores y 0 advertencias reportadas.
- `astro build`: Compilación exitosa con salida generada en `frontend/dist/`.
- Cero advertencias relacionadas con `@layer` o directivas `@import`.

---

## 3. Validación Estática del Orquestador y Reglas CSS (Quality Gate 2)

Ejecutar las siguientes aserciones rápidas en PowerShell:

```powershell
# A. Verificar que global.css tiene menos de 80 líneas
$lines = (Get-Content frontend/src/styles/global.css | Measure-Object -Line).Lines
Write-Output "Líneas en global.css: $lines (Límite: < 80)"
if ($lines -ge 80) { throw "global.css excede las 80 líneas máximas permitidas." }

# B. Verificar que global.css NO contiene selectores directos
$directSelectors = Get-Content frontend/src/styles/global.css | Select-String -Pattern "^\s*(\.|\#|\[|[a-z]).*\{"
if ($directSelectors) { throw "global.css contiene reglas de selectores directas: $directSelectors" }

# C. Verificar existencia de los 12 submódulos requeridos
$requiredFiles = @(
  "frontend/src/styles/base/reset.css",
  "frontend/src/styles/base/focus.css",
  "frontend/src/styles/base/a11y.css",
  "frontend/src/styles/typography/typography.css",
  "frontend/src/styles/components/buttons.css",
  "frontend/src/styles/components/forms.css",
  "frontend/src/styles/components/cards.css",
  "frontend/src/styles/components/tables.css",
  "frontend/src/styles/components/badges.css",
  "frontend/src/styles/components/alerts.css",
  "frontend/src/styles/components/dialog.css",
  "frontend/src/styles/utilities/loaders.css"
)
foreach ($file in $requiredFiles) {
  if (-not (Test-Path $file)) { throw "Falta el módulo requerido: $file" }
}
Write-Output "Todos los 12 módulos requeridos existen."

# D. Verificar que no se hayan introducido nuevos valores hexadecimales en los módulos migrados
$hexMatches = Get-ChildItem -Path "frontend/src/styles" -Recurse -Include "*.css" -Exclude "tokens.css" |
  Select-String -Pattern "#[0-9a-fA-F]{3,8}\b"
if ($hexMatches) {
  Write-Warning "Se detectaron valores hexadecimales en módulos CSS:"
  $hexMatches | ForEach-Object { Write-Output "$($_.Filename):$($_.LineNumber) -> $($_.Line)" }
} else {
  Write-Output "Cero valores hexadecimales nuevos detectados."
}
```

---

## 4. Validación Visual en Navegador (Quality Gate 3)

Iniciar el servidor de desarrollo local:

```powershell
npm --prefix frontend run dev
```

Navegar a las pantallas clave y verificar en **Dark Mode** y **Light Mode**:

1. **Pantalla de Acceso (`/admin/login`)**:
   - Tarjeta central de login, campos de entrada (`.form-input`), botón de acceso (`.btn-primary`) y botón de modo demo (`.btn-secondary`).
   - Conmutar tema y comprobar paridad visual absoluta.
2. **Tablero Principal (`/admin/dashboard`)**:
   - Tarjetas métricas (`.admin-card`), títulos y tipografías (`h1`-`h6`), botones de acción superior.
3. **Catálogo de Productos (`/admin/products`)**:
   - Tabla de datos responsiva (`.table-responsive`, `.data-table`), cabeceras, bordes divisorios, filas con resaltado `:hover`.
   - Insignias de estado (`.badge`, `.code-badge`).
   - Diálogo modal de confirmación o edición (`dialog`, `dialog::backdrop`).

---

## 5. Validación de Accesibilidad WCAG 2.1 AA

1. **Enfoque Visible (`:focus-visible`)**:
   - Navegar exclusivamente mediante la tecla `Tab` en `/admin/login` y `/admin/dashboard`.
   - Confirmar visualmente el anillo de enfoque de 2px de grosor con separación de 2px en color `--color-focus`.
2. **Reducción de Movimiento (`prefers-reduced-motion`)**:
   - En las herramientas de desarrollador del navegador (DevTools > Rendering > Emulate CSS media feature prefers-reduced-motion: reduce), verificar que las animaciones de esqueletos (`.skeleton`) y transiciones de botones son inmediatas (0.01ms).
3. **Área Táctil Mínima**:
   - Inspeccionar los botones `.btn` y campos `.form-control` para confirmar que `min-height` y `min-width` evalúan a `var(--min-touch-target)` (al menos 44px).
