# Quickstart Validation Guide: Gestión Dinámica de Colores para Variantes de Prendas

**Feature**: `012-dynamic-color-management`
**Date**: 2026-10-30

Esta guía describe los escenarios de verificación ejecutables de extremo a extremo para certificar la funcionalidad del catálogo de colores dinámico y el selector visual de variantes.

---

## 1. Prerrequisitos del Entorno

1. Contenedores de desarrollo activos:
   ```pwsh
   docker compose ps
   # zaven-db-1 y zaven-api-1 deben reportar 'healthy' o 'running'
   ```
2. Dependencias de Node instaladas:
   ```pwsh
   npm --prefix frontend list vitest
   ```

---

## 2. Escenarios Automatizados

### Escenario 1: Pruebas de Contrato y Reglas de API en Backend
Valida la creación de colores, listado filtrado, actualización parcial y bloqueo por integridad referencial (HTTP 409):

```pwsh
pytest backend/api/app/routers/admin/catalog.test.py -v -k "color"
```

**Resultado esperado**:
- `test_list_colors_active_filter`: Verifica `GET /admin/v1/colors?is_active=true` y `200 OK`.
- `test_create_color_success_and_duplicate_conflict`: Verifica `POST /admin/v1/colors` con `201 Created` y `409 Conflict` ante duplicados.
- `test_delete_color_with_dependencies_returns_409`: Confirma que un color asignado a variantes rechaza el borrado con `409 Conflict` (`color_has_dependencies`).
- `test_delete_unused_color_returns_204`: Confirma que un color sin variantes se elimina con `204 No Content`.

---

### Escenario 2: Pruebas de Componentes y Controladores en Frontend
Valida la interactividad del Color Picker, la derivación reactiva de SKUs y el controlador del módulo `/admin/colors`:

```pwsh
npm test --prefix frontend
```

**Resultado esperado**:
- `src/scripts/colors.test.ts`: 100% de pruebas aprobadas en renderizado de tabla, filtrado por estado, validación de HEX y modal de creación/edición.
- `src/scripts/product-detail.test.ts`: Pruebas de integración del Color Picker, sincronización con `#media-color`, actualización reactiva del SKU inmutable y apertura del modal rápido.

---

## 3. Escenarios Manuales de Verificación Funcional

### Escenario 3: Creación Dinámica de Color en el Módulo Central (`/admin/colors`)
1. Iniciar el servidor local del frontend:
   ```pwsh
   npm run dev --prefix frontend
   ```
2. Navegar a `http://localhost:4321/admin/colors` en el navegador.
3. Hacer clic en el botón **"+ Nuevo Color"**.
4. Completar los campos del modal:
   - Código: `PET`
   - Nombre: `Azul Petróleo`
   - Muestra HEX: `#1D3557` (puede usarse el color picker nativo o teclear el valor).
5. Guardar el formulario.
6. **Verificación**: El color aparece de inmediato en la tabla con su swatch visible, estado activo y código `PET`.

---

### Escenario 4: Uso del Color Picker en Ficha Técnica y Derivación de SKU
1. Navegar a `http://localhost:4321/admin/products/detail?code=DRP01-TEE01`.
2. Seleccionar la pestaña **"2. Variantes & SKU"**.
3. **Verificación**: El selector visual de color despliega swatches para todos los colores activos, incluyendo `PET (Azul Petróleo)`. No existen opciones fijas en el HTML.
4. Hacer clic sobre el swatch de `PET`.
5. **Verificación**:
   - El swatch queda resaltado con el anillo de enfoque.
   - El campo de vista previa del SKU muestra inmediatamente: `ZVN-DRP01-TEE01-PET-S`.
6. Seleccionar talla `M` y hacer clic en **"+ Añadir Variante"**.
7. **Verificación**: La variante se añade exitosamente a la tabla con el SKU `ZVN-DRP01-TEE01-PET-M`, y la notificación toast confirma el alta.

---

### Escenario 5: Creación Rápida in situ mediante Modal Integrado
1. En la misma pestaña de variantes de la Ficha Técnica, localizar el botón **"+ Nuevo Color"** adjunto al selector de colores.
2. Hacer clic en **"+ Nuevo Color"**.
3. Completar:
   - Código: `OLV`
   - Nombre: `Verde Olivo`
   - HEX: `#556B2F`
4. Confirmar el guardado en el modal.
5. **Verificación**:
   - El modal se cierra sin recargar la página.
   - El color `OLV` queda automáticamente incorporado a la paleta de swatches y preseleccionado.
   - El SKU derivado se actualiza de inmediato a `ZVN-DRP01-TEE01-OLV-{TALLA}`.

---

### Escenario 6: Protección contra Eliminación de Colores con Dependencias
1. Regresar a `http://localhost:4321/admin/colors`.
2. Ubicar el color `PET` (que ahora tiene la variante recién creada).
3. Intentar eliminarlo haciendo clic en la acción de papelera.
4. **Verificación**: El sistema muestra un mensaje de alerta impidiendo el borrado físico, informando que el color cuenta con variantes asociadas e invitando a marcarlo como "Inactivo" en su lugar.
5. Conmutar el estado de `PET` a **Inactivo**.
6. Regresar a la Ficha Técnica de cualquier prenda:
   - **Verificación**: `PET` ya no aparece en el Color Picker para registrar nuevas variantes.
   - **Verificación**: La variante previamente registrada con `PET` en `DRP01-TEE01` se sigue visualizando de forma íntegra en la tabla con su color y existencias intactas.
