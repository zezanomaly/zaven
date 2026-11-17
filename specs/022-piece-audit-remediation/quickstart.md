# Quickstart & Verification Guide: Auditoría y Ficha Técnica de Piezas

**Feature**: `022-piece-audit-remediation`
**Target**: Validación manual y automatizada del flujo corregido

Esta guía detalla los pasos de verificación empírica para validar la captura de especificaciones técnicas, la orquestación de datos y la evaluación de los 9 criterios de auditoría.

---

## 1. Prerrequisitos del Entorno

1. Contenedores de base de datos operativos:
   ```bash
   docker compose up -d db
   ```
2. Dependencias de backend y frontend instaladas:
   - Backend: entorno virtual activo con `pytest` y dependencias de FastAPI.
   - Frontend: `npm install --prefix frontend`.

---

## 2. Escenarios de Validación Funcional Manual

### Escenario 1: Captura, Persistencia y Rehidratación de Datos Generales
1. Acceder al administrador en `http://localhost:4321/admin/products`.
2. Seleccionar cualquier prenda en borrador (o crear una nueva con código `AUD01`).
3. En la pestaña **1. Datos Generales**:
   - Asignar Precio: `120000` (COP).
   - Seleccionar Corte / Fit: `Oversize`.
   - Seleccionar Técnica de Impresión: `Serigrafía`.
   - Ingresar Composición Textil: `100% Algodón Peinado`.
   - Ingresar Gramaje Textil: `240` (g/m²).
   - Ingresar Instrucciones de Cuidado: `Lavar con agua fría, no planchar estampado`.
   - Activar la casilla de **Verificación Técnica Humana**.
4. Hacer clic en **Guardar Datos Generales**.
   - *Resultado esperado*: Toast de éxito "Datos generales guardados correctamente".
5. Recargar la página con `F5` o navegador.
   - *Resultado esperado*: Todos los 6 campos recuperan sus valores exactos intactos.

---

### Escenario 2: Auditoría del Criterio 7 (Variantes Activas con SKU)
1. Con la prenda `AUD01`, acceder a la pestaña **2. Variantes & SKU**.
2. Crear al menos una variante (ej. Color: `NE` Negro, Talla: `M`).
3. Hacer clic en el botón superior **Auditar Publicación**.
4. En la pantalla `/admin/products/publish?code=AUD01`:
   - *Resultado esperado*: El requisito **7. Al menos una Variante Activa con SKU** se muestra aprobado con check verde (✓).
5. Regresar a Variantes, desactivar la variante (`is_active = false`) y volver a auditar.
   - *Resultado esperado*: El criterio 7 cambia inmediatamente a pendiente con '✗'.

---

### Escenario 3: Auditoría del Criterio 8 (Imagen de Portada por Color)
1. Crear dos variantes activas en colores distintos: `NE` (Negro) y `BL` (Blanco).
2. En la pestaña **3. Galería y Multimedia**, subir una imagen y asignarla como portada (`role = 'cover'`) únicamente para el color `NE`.
3. Navegar a **Auditar Publicación**:
   - *Resultado esperado*: El criterio **8. Imagen de Portada por Cada Color** permanece pendiente con '✗' (porque el color `BL` carece de portada).
4. Subir una imagen asignada como portada para `BL`.
5. Volver a auditar:
   - *Resultado esperado*: El criterio 8 pasa inmediatamente a aprobado con check verde (✓).

---

### Escenario 4: Auditoría del Criterio 9 (Guía de Tallas Completa)
1. Con variantes activas en tallas `M` y `L`.
2. En la pestaña **4. Guía de Tallas**, vincular una plantilla que solo tenga medidas registradas para la talla `M`.
3. Auditar la prenda:
   - *Resultado esperado*: El criterio **9. Guía de Tallas con Medidas Completas** muestra '✗' indicando medidas faltantes.
4. Completar las medidas para la talla `L` en la plantilla o crear una guía completa.
5. Volver a auditar:
   - *Resultado esperado*: El criterio 9 pasa a aprobado con check (✓).

---

### Escenario 5: Criterio 6 (Verificación Humana) y Publicación Exitosa (9/9)
1. Con los 8 criterios previos aprobados, desmarcar en Datos Generales la verificación humana y guardar.
2. Auditar prenda:
   - *Resultado esperado*: Contador refleja `8 / 9 Cumplidos` y el botón "Publicar Prenda" permanece deshabilitado.
3. Volver a marcar la verificación humana en Datos Generales y guardar.
4. Auditar prenda:
   - *Resultado esperado*: Contador refleja `9 / 9 Cumplidos`, todos los 9 checks en verde (✓), y el botón "Publicar Prenda" se habilita.
5. Pulsar **Publicar Prenda**:
   - *Resultado esperado*: La pieza transiciona a estado `published` con HTTP 200 sin violaciones diferidas al commit.

---

## 3. Comandos de Verificación Automatizada

### Pruebas Unitarias Frontend (Vitest)
```bash
npm test --prefix frontend src/scripts/publish.test.ts src/scripts/product-detail.test.ts
```

### Pruebas de Integración y Contrato Backend (Pytest)
```bash
pytest backend/api/app/routers/admin/catalog.test.py -v
```

### Chequeo de Tipado Estático y Sintaxis
```bash
npx --prefix frontend astro check
```

### Verificación de Deriva en Base de Datos (Zero Drift)
```bash
bash scripts/check_drift.sh
```
