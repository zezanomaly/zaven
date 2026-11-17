# Quickstart & Verification Guide: Auditoría Funcional y Mejoras del Sitio Administrador

**Feature Branch**: `010-admin-portal-fixes` | **Date**: 2026-10-29

Esta guía describe los procedimientos y comandos ejecutables para verificar las soluciones funcionales y mejoras implementadas en el Sitio Administrador.

---

## 1. Prerrequisitos y Puesta en Marcha

### 1.1. Iniciar Entorno de Pruebas
1. **Frontend (Astro 5)**:
   ```bash
   npm --prefix frontend install
   npm --prefix frontend run dev
   ```
   El panel administrativo estará accesible en: `http://localhost:4321/admin/`

2. **Backend (FastAPI)**:
   ```bash
   # Asegurar contenedor PostgreSQL activo o variables de entorno ZAVEN_
   python -m uvicorn backend.api.app.main:app --port 8000 --reload
   ```

---

## 2. Escenarios de Validación Funcional End-to-End

### Escenario 1: Consulta de Ficha Técnica sin Error 404 (Código `DIST`)
1. Abrir `http://localhost:4321/admin/products` en el navegador.
2. Localizar cualquier prenda en la tabla (o crear una prenda rápida con código `DIST`).
3. Hacer clic en el botón **"Ficha Técnica"**.
4. **Resultado Esperado**:
   - La pantalla navega a `/admin/products/detail?code=DIST` (o `/admin/products/DIST` redirige sin 404).
   - Se despliegan de inmediato el título, código, precio, colección y las 4 pestañas de la ficha técnica.
   - Cero errores HTTP 404 en la consola y cero pantallas rotas de servidor.

### Escenario 2: Registro de Movimientos de Inventario (Cabecera y Fila)
1. Navegar a `http://localhost:4321/admin/inventory`.
2. **Validación desde Cabecera**:
   - Presionar el botón **"+ Movimiento"** ubicado en la cabecera superior derecha.
   - Verificar que se abre el modal interactivo con el selector desplegable de variantes habilitado.
   - Seleccionar un SKU del listado.
3. **Validación de Bloqueo de Saldo Negativo**:
   - En el campo "Variación de Unidades (Delta)", ingresar un número negativo que supere el saldo actual (ej. si hay 5 unidades, ingresar `-10`).
   - Verificar que la proyección visual destaca en rojo `"¡Stock insuficiente!"` y el formulario impide el envío.
4. **Asentamiento Exitoso**:
   - Ingresar un delta válido (ej. `+15`), seleccionar el motivo `restock` y notas explicativas.
   - Presionar **"Registrar en Libro Mayor"**.
   - Verificar que el modal se cierra, se emite un toast de confirmación y el nuevo saldo se refleja en la tabla de existencias y en el libro mayor.

### Escenario 3: Inspección de Diferencias (Diff) en Bitácora de Auditoría
1. Navegar a `http://localhost:4321/admin/audit`.
2. Verificar que la tabla lista los eventos con fecha, tabla, ID de registro, operación y actor.
3. Hacer clic en el botón **"Ver Diff"** en una fila con operación `UPDATE`.
4. **Resultado Esperado**:
   - Se abre el modal interactivo `#modal-audit-detail`.
   - Se presenta la tabla comparativa con las columnas mutadas, contrastando el valor anterior vs. el valor nuevo.
   - En filas asociadas a interesados (leads), los correos electrónicos se presentan enmascarados (ej. `j***@zaven.co`).

### Escenario 4: Carga y Visualización de Miniaturas Multimedia
1. En `http://localhost:4321/admin/products`, presionar **"+ Nueva Prenda"**.
2. Observar los controles de carga de imagen en el formulario modal (selector de archivo, color y texto alternativo).
3. Seleccionar una imagen válida menor a 10 MB e ingresar la descripción.
4. Completar los datos y presionar "Guardar Prenda".
5. **Resultado Esperado**:
   - La prenda se crea y la imagen se asocia como portada.
   - En la tabla principal de productos, la columna "Foto" muestra la miniatura representativa de 44x44px.

### Escenario 5: Paginación, Scroll Horizontal, Ordenamiento y Tooltips
1. En cualquiera de las tablas administrativas con más de 10 registros:
   - Cambiar el selector de tamaño de página a `25` o `50` y verificar la actualización fluida.
   - Hacer clic en la flecha de página siguiente y comprobar el indicador "Mostrando 11-20 de X".
2. **Ordenamiento**:
   - Hacer clic en el encabezado "Código" o "Precio".
   - Verificar el indicador visual de orden ▲ (ascendente), un segundo clic ▼ (descendente) y la reordenación inmediata en menos de 200 ms.
3. **Scroll Responsivo**:
   - Redimensionar la ventana del navegador a un ancho estrecho (< 800px).
   - Verificar que la tabla permite desplazamiento horizontal fluido manteniendo los encabezados fijos en la parte superior.
4. **Tooltips y Badges**:
   - Pasar el cursor y hacer foco de teclado sobre los botones de acción y campos de entrada.
   - Comprobar que los tooltips emergen sin salirse del viewport y sin tapar elementos adyacentes.
   - Confirmar que los badges de estado emplean verde (éxito), naranja (alerta) y rojo (peligro) con alto contraste.

---

## 3. Pruebas Automatizadas de Regresión

### Ejecución de Pruebas Frontend (Vitest)
```bash
npm --prefix frontend test
```
Verifica:
- `table-controller.test.ts`: Algoritmos de paginación, ordenamiento, filtrado debounce y sincronización con URL.
- `inventory.test.ts`: Proyecciones de saldo no negativo, validaciones de motivo y discriminación de errores.
- `audit.test.ts`: Renderizado de diffs, cálculo de columnas modificadas y enmascaramiento de datos personales.

### Ejecución de Pruebas Backend (Pytest)
```bash
pytest backend/api/app/routers/admin/test_ops.py -v
```
Verifica:
- Endpoint `GET /admin/v1/audit/events` con parámetros de filtrado y paginación.
- Formato de esquema `ChangeLogEntryOut` con `old_values` y `new_values`.
