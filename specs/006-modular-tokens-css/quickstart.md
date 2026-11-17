# Quickstart & Verification Guide: Modularización de Tokens CSS

**Feature**: `specs/006-modular-tokens-css/spec.md`  
**Date**: 2026-10-28  
**Target**: Guía de verificación ejecutable pre y post implementación para HU-STYLES-002

---

## 1. Prerrequisitos

- Node.js 18+ instalado.
- Raíz del proyecto en `D:\PROYECTOS PYTHON\ZAVEN`.
- Dependencias del frontend instaladas (`npm --prefix frontend install`).

---

## 2. Validación de Compilación y Empaquetado (Quality Gate 1)

Ejecutar las herramientas de verificación estática del proyecto:

```powershell
# 1. Comprobación estática de Astro y TypeScript
npm --prefix frontend run check

# 2. Compilación de producción con Vite
npm --prefix frontend run build
```

**Criterios de Aprobación**:
- `astro check`: 0 errores y 0 advertencias reportadas.
- `npm run build`: Finalización exitosa (`exit code 0`) con artefactos generados en `frontend/dist/`.

---

## 3. Verificación Automatizada de Paridad de Variables (Quality Gate 2)

Ejecutar el siguiente script en PowerShell para constatar matemáticamente la paridad exacta de 156 custom properties:

```powershell
# Comprobar recuento exacto de custom properties por módulo
$prim = (Get-Content frontend/src/styles/tokens/_primitives.css | Select-String "^\s*--").Count
$dark = (Get-Content frontend/src/styles/tokens/_semantic-dark.css | Select-String "^\s*--").Count
$light = (Get-Content frontend/src/styles/tokens/_semantic-light.css | Select-String "^\s*--").Count
$alias = (Get-Content frontend/src/styles/tokens/_aliases.css | Select-String "^\s*--").Count
$total = $prim + $dark + $light + $alias

Write-Output "Primitivas: $prim (Esperado: 80)"
Write-Output "Dark Mode:  $dark (Esperado: 30)"
Write-Output "Light Mode: $light (Esperado: 30)"
Write-Output "Aliases:    $alias (Esperado: 16)"
Write-Output "Total:      $total (Esperado: 156)"

if ($prim -ne 80 -or $dark -ne 30 -or $light -ne 30 -or $alias -ne 16 -or $total -ne 156) {
    throw "Fallo en la paridad de custom properties: recuento discordante con el contrato."
} else {
    Write-Output "PARIDAD VERIFICADA: 156/156 custom properties exactas."
}
```

---

## 4. Validación Estática del Orquestador `tokens.css` (Quality Gate 3)

Ejecutar las siguientes aserciones sobre `frontend/src/styles/tokens.css`:

```powershell
# A. Verificar extensión (< 25 líneas)
$lines = (Get-Content frontend/src/styles/tokens.css | Measure-Object -Line).Lines
Write-Output "Líneas en tokens.css: $lines (Límite: < 25)"
if ($lines -ge 25) { throw "tokens.css excede las 25 líneas máximas permitidas." }

# B. Verificar que tokens.css NO contiene declaraciones directas de custom properties
$directVars = Get-Content frontend/src/styles/tokens.css | Select-String "^\s*--"
if ($directVars) { throw "tokens.css contiene custom properties directas: $directVars" }

# C. Verificar orden secuencial de imports dentro de layer(tokens)
$content = Get-Content frontend/src/styles/tokens.css -Raw
if ($content -notmatch "@import\s+['""]\./tokens/_primitives\.css['""]\s+layer\(tokens\)") {
    throw "Falta importación de _primitives.css en layer(tokens)"
}
if ($content -notmatch "@import\s+['""]\./tokens/_semantic-dark\.css['""]\s+layer\(tokens\)") {
    throw "Falta importación de _semantic-dark.css en layer(tokens)"
}
if ($content -notmatch "@import\s+['""]\./tokens/_semantic-light\.css['""]\s+layer\(tokens\)") {
    throw "Falta importación de _semantic-light.css en layer(tokens)"
}
if ($content -notmatch "@import\s+['""]\./tokens/_aliases\.css['""]\s+layer\(tokens\)") {
    throw "Falta importación de _aliases.css en layer(tokens)"
}
Write-Output "ORQUESTADOR VERIFICADO: Estructura y orden de capas conformes al contrato."
```

---

## 5. Verificación de Inmutabilidad de Scripts de Cliente (Quality Gate 4)

Comprobar que no existen modificaciones no autorizadas en los archivos de soporte de temas:

```powershell
# Verificar estado en git de los scripts de cliente
git diff --exit-code frontend/src/scripts/theme-init.js
git diff --exit-code frontend/src/components/ThemeToggle.astro
```

---

## 6. Validación Visual y Conmutación de Temas

1. Iniciar el servidor local de desarrollo:
   ```powershell
   npm --prefix frontend run dev
   ```
2. Navegar a `http://localhost:4321/admin/login` y `http://localhost:4321/admin/dashboard`.
3. Alternar entre el tema claro (*Light Mode*) y oscuro (*Dark Mode*) con el selector interactivo.
4. Constatar:
   - Ausencia de parpadeos (*FOUC*).
   - Fondos, tarjetas y textos adaptan sus contrastes de acuerdo con las especificaciones de `_semantic-dark.css` y `_semantic-light.css`.
   - Botones primarios, campos de formulario y badges preservan sus acentos y bordes definidos.
