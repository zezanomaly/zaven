# Reporte de Implementación - Tarea 4: Clonación Profunda y Manejo de QuotaExceededError en demo-storage.ts (ACT-004 & ACT-005)

## 1. Resumen Ejecutivo
Se implementaron de manera exhaustiva las garantías de inmutabilidad y resiliencia en el almacenamiento del modo demostración (`DemoStorage`), satisfaciendo los requerimientos ACT-004 y ACT-005:
- **ACT-004 (Inmutabilidad y Clonación Profunda):** `getItem` y `setItem` garantizan aislamiento de memoria mediante clonación profunda con `structuredClone` (con fallback transparente). Adicionalmente, se erradicaron todas las mutaciones *in-place* sobre colecciones y registros (como `push`, `unshift`, `splice` y asignaciones de índice `arr[i] = ...`), sustituyéndolas por operaciones funcionales inmutables (`spread operator`, `map` y `filter`).
- **ACT-005 (Manejo Resiliente de QuotaExceededError):** `setItem` encapsula `sessionStorage.setItem` en un bloque `try/catch` que intercepta `QuotaExceededError` (o código 22 de `DOMException`) degradando graciosamente con un aviso preventivo en consola (`console.warn`) sin abortar la ejecución ni lanzar excepciones descontroladas.

---

## 2. Archivos Modificados y Creados

| Archivo | Tipo de Acción | Propósito |
|---|---|---|
| `frontend/src/lib/demo-storage.ts` | Modificación | Implementación de `structuredClone`, captura de `QuotaExceededError` y reemplazo de 13 puntos de mutación in-place. |
| `frontend/tests/demo-storage-immutability.test.ts` | Creación | Suite de pruebas unitarias que valida inmutabilidad, no afectación de referencias compartidas y resiliencia ante `QuotaExceededError`. |

---

## 3. Detalle de Cambios Técnicos en `frontend/src/lib/demo-storage.ts`

### 3.1 `getItem<T>(key: string, fallback: T): T`
Se asegura que cualquier entidad deserializada del `sessionStorage` sea clonada profundamente antes de ser expuesta a las capas consumidoras:
```typescript
private static getItem<T>(key: string, fallback: T): T {
  if (!this.isBrowser()) return fallback;
  const raw = sessionStorage.getItem(key);
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return typeof structuredClone === 'function' ? (structuredClone(parsed) as T) : (parsed as T);
  } catch {
    return fallback;
  }
}
```

### 3.2 `setItem<T>(key: string, value: T): void`
Se realiza clonación profunda previa a la serialización y se intercepta el error de cuota excedida:
```typescript
private static setItem<T>(key: string, value: T): void {
  if (!this.isBrowser()) return;
  try {
    const cloned = typeof structuredClone === 'function' ? (structuredClone(value) as T) : value;
    sessionStorage.setItem(key, JSON.stringify(cloned));
  } catch (e: unknown) {
    const isQuotaError =
      (typeof DOMException !== 'undefined' && e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22)) ||
      (typeof e === 'object' && e !== null && 'name' in e && (e as { name: string }).name === 'QuotaExceededError');
    if (isQuotaError) {
      console.warn(`[DemoStorage] QuotaExceededError al guardar '${key}'. Degradando graciosamente sin persistir.`);
    } else {
      throw e;
    }
  }
}
```

### 3.3 Reemplazo de Mutaciones In-Place por Operaciones Inmutables
1. **Auditoría (`recordAudit`)**: Se sustituyó `logs.unshift(entry)` por `this.setItem(KEYS.AUDIT, [entry, ...logs])`.
2. **Creación de Colecciones (`createCollection`)**: Se sustituyó `collections.push(newCol)` por `this.setItem(KEYS.COLLECTIONS, [...collections, newCol])`.
3. **Actualización de Colecciones (`updateCollection`)**: Se sustituyó `collections[idx] = updated` por `this.setItem(KEYS.COLLECTIONS, collections.map((c, i) => i === idx ? updated : c))`.
4. **Creación de Prendas (`createProduct`)**: Se sustituyó `prods.unshift(newProd)` por `this.setItem(KEYS.PRODUCTS, [newProd, ...prods])`.
5. **Actualización de Prendas (`updateProduct`)**: Se sustituyó `prods[idx] = updated` por `this.setItem(KEYS.PRODUCTS, prods.map((p, i) => i === idx ? updated : p))`.
6. **Creación de Variantes e Inventario Inicial (`addVariant`)**:
   - Se sustituyó `variants.push(newVar)` por `this.setItem(KEYS.VARIANTS, [...variants, newVar])`.
   - Se sustituyó `levels.push(...)` por `this.setItem(KEYS.INVENTORY_LEVELS, [...levels, newLevel])`.
7. **Multimedia (`addMedia`)**: Se sustituyó `allMedia.push(newMedia)` por `this.setItem(KEYS.MEDIA, [...allMedia, newMedia])`.
8. **Portada Multimedia (`setCoverImage`)**: Se reemplazó el bucle mutante por un mapeo funcional inmutable `allMedia.map(...)`.
9. **Kardex de Inventario (`addMovement`)**:
   - Se sustituyó `movements.unshift(newMovement)` por `this.setItem(KEYS.MOVEMENTS, [newMovement, ...movements])`.
   - Se sustituyó `levels[levelIdx] = currentLevel` por `this.setItem(KEYS.INVENTORY_LEVELS, levels.map((l, i) => i === levelIdx ? updatedLevel : l))`.
10. **Anonimización Habeas Data (`anonymizeLead`)**: Se sustituyó `leads[idx] = ...` por `this.setItem(KEYS.LEADS, leads.map((l, i) => i === idx ? updatedLead : l))`.
11. **Creación de Color (`createColor`)**: Se sustituyó `colors.push(newColor)` por `this.setItem(KEYS.COLORS, [...colors, newColor])`.
12. **Actualización de Color (`updateColor`)**: Se sustituyó `colors[idx] = current` por `this.setItem(KEYS.COLORS, colors.map((c, i) => i === idx ? current : c))`.
13. **Eliminación de Color (`deleteColor`)**: Se sustituyó `colors.splice(idx, 1)[0]` por `const removed = colors[idx]; this.setItem(KEYS.COLORS, colors.filter((_, i) => i !== idx))`.

---

## 4. Resultados de las Pruebas

### 4.1 Ciclo TDD
1. **Fase RED:** Ejecución inicial de `frontend/tests/demo-storage-immutability.test.ts`. El test de `QuotaExceededError` falló según lo previsto (`expected [Function] to not throw an error but 'QuotaExceededError: Storage quota exceeded' was thrown`).
2. **Fase GREEN:** Tras implementar la captura y clonación en `demo-storage.ts`, los 3 tests pasaron exitosamente.

### 4.2 Verificación de la Suite Completa
Comando: `npm test --prefix frontend -- --run`
```text
 Test Files  19 passed (19)
      Tests  119 passed (119)
   Duration  3.24s
```
Todos los 19 archivos de prueba (119 casos) pasaron satisfactoriamente sin regresiones.
