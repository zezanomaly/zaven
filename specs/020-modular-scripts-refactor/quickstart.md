# Quickstart Guide: Modular Frontend Scripts Refactoring

**Feature**: `020-modular-scripts-refactor`  
**Date**: 2026-10-31  
**Status**: Ready for Validation

Esta guía permite validar empíricamente la estabilidad, rendimiento y no regresión de la refactorización modular de scripts en el panel administrativo de ZAVEN.

---

## 1. Prerrequisitos

- Node.js 20+ y npm instalados en el entorno.
- Repositorio ubicado en `D:\PROYECTOS PYTHON\ZAVEN`.
- Rama de trabajo activa: `020-modular-scripts-refactor`.

---

## 2. Escenarios de Validación Rápida

### Escenario 1: Verificación de No Regresión en la Suite Completa de Pruebas
Valida que la totalidad de los 187 tests unitarios y de integración de frontend continúen aprobándose sin modificaciones en los archivos `*.test.ts`.

```bash
npm --prefix frontend test -- --run
```

**Resultado esperado**:
- `Test Files: 27 passed (27)`
- `Tests: 187 passed (187)`
- Duración total de ejecución: `≤ 11.0s`.
- Cero advertencias de módulos no encontrados o errores de importación.

---

### Escenario 2: Verificación de Pureza y Rendimiento en Utilidades (`lib/html.ts`)
Valida la velocidad de sanitización anti-XSS y el manejo correcto de valores nulos, números y caracteres especiales.

```bash
npx --prefix frontend vitest run src/tests/html-sanitizer.test.ts
```

**Resultado esperado**:
- Pasa al 100% de aserciones.
- La función neutraliza `&`, `<`, `>`, `"`, `'` retornando entidades HTML deterministas.
- Los valores `null` y `undefined` se transforman en cadena vacía `""`.
- Benchmark de procesamiento superior a 500,000 ops/seg.

---

### Escenario 3: Verificación de Toasts Centralizados (`lib/toast.ts`)
Valida la creación bajo demanda de `#toast-container`, la asignación de roles semánticos de accesibilidad y la degradación grácil en entornos headless.

```bash
npx --prefix frontend vitest run src/tests/toast-service.test.ts
```

**Resultado esperado**:
- Los toasts se montan con clases semánticas (`success`, `error`, `warning`, `info`).
- Incorporan atributos `role="status"` y `aria-live="polite"`.
- Los nodos se eliminan del DOM en `≤ 5ms` tras completar el tiempo de descarte.
- En ausencia de DOM (`typeof document === 'undefined'`), emite advertencia sin lanzar error no controlado.

---

### Escenario 4: Verificación de Estado Encapsulado e Inmutabilidad (`IModuleStateStore`)
Valida que las actualizaciones de estado mediante `setState()` deriven nuevas instancias sin mutar el estado previo, y que `resetState()` restaure los valores iniciales.

```bash
npx --prefix frontend vitest run src/tests/state-store.test.ts
```

**Resultado esperado**:
- `getState()` retorna un objeto congelado (`Readonly<T>`).
- Los observadores registrados mediante `subscribe()` son notificados tras cada transición.
- `resetState()` garantiza el aislamiento total entre ejecuciones de prueba sucesivas.

---

### Escenario 5: Validación de Límites de Tamaño y Complejidad en Submódulos
Verifica que ningún archivo generado en `src/scripts/<modulo>/` exceda las 350 líneas de código ni los 15KB.

```powershell
pwsh -Command "Get-ChildItem -Path frontend/src/scripts -Recurse -Filter '*.ts' | Where-Object { (Get-Content $_.FullName).Count -gt 350 } | Select-Object FullName"
```

**Resultado esperado**:
- Salida vacía (0 archivos superan el límite de 350 líneas).

---

### Escenario 6: Verificación de Empaquetado y Tree-Shaking en Astro/Vite
Valida que la compilación de producción no incremente el bundle JS en más del 2% en gzip.

```bash
npm --prefix frontend build
```

**Resultado esperado**:
- Compilación finalizada exitosamente sin errores de dependencias circulares.
- Los shims de re-exportación permiten empaquetar únicamente los módulos efectivamente referenciados.
