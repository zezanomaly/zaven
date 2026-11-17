# UI State Contracts: Matriz de 4 Estados y Accesibilidad

Este documento detalla las directrices de interfaz, manipulación de DOM, accesibilidad y eventos por pantalla conforme a **FR-017**, **FR-018** y **FR-019**.

---

## 1. Patrón Canónico de los 4 Estados de Interfaz

Cada pantalla y módulo de datos debe soportar de forma inequívoca cuatro estados:

```
[ Estado Inicial: Carga / Skeleton ]
               |
               v
      ¿La API respondió OK?
         /           \
       (Sí)          (No)
       /               \
¿Hay datos?             [ Estado: Error / Fallo ]
  /      \                 - Mensaje asertivo en español
(Sí)     (No)              - Botón "Reintentar operación"
 /         \
[ Éxito ]   [ Estado: Vacío / Empty ]
- Tabla/Formulario   - Mensaje contextual
- Datos renderizados - CTA para crear o limpiar filtros
```

---

## 2. Detalle de los 4 Estados por Pantalla

### 1. Pantalla de Acceso (`/admin/login`)
- **Carga**: Botones de Google y acceso con token bloqueados, con indicador circular de espera.
- **Vacío**: Formulario limpio con placeholders y foco inicial accesible.
- **Error**: Banner accesible `<div role="alert" class="alert-error">` indicando error de autenticación o sesión caducada (`401`).
- **Éxito**: Redirección suave al panel principal o a la ruta solicitada en `?next=`.

### 2. Tablero de Control / Dashboard (`/admin/dashboard`)
- **Carga**: 4 tarjetas de métricas con bloques grises animados (`skeleton-pulse`).
- **Vacío**: Contadores en 0 con texto de ayuda explicativo ("Sin lanzamientos programados actualmente").
- **Error**: Banner superior con botón "Reintentar carga de métricas".
- **Éxito**: Cifras consolidadas, cuenta regresiva al drop en días, alertas de stock bajo y barras de progreso de borradores.

### 3. Colecciones (`/admin/collections`)
- **Carga**: Tabla con 4 filas esqueleto simuladas.
- **Vacío**: Tarjeta vacía: "No hay colecciones creadas todavía" y botón primario "Crear primera colección".
- **Error**: Alerta de fallo de comunicación con la API y botón de reintento.
- **Éxito**: Tabla interactiva con badges de estado (`draft`, `upcoming`, `published`, `archived`) y acciones de edición.

### 4. Piezas / Catálogo (`/admin/products`)
- **Carga**: Tabla de piezas y selectores de filtro atenuados y deshabilitados.
- **Vacío**: Mensaje: "No se encontraron piezas con los filtros seleccionados" y botón "Restablecer filtros".
- **Error**: Notificación de error y enlace de reconexión.
- **Éxito**: Listado paginado con imagen miniatura, código, colección, precio COP y badge de estado.

### 5. Publicación (`/admin/products/{code}/publish`)
- **Carga**: Checklist con animaciones de verificación circular.
- **Vacío**: Pantalla 404 si el código de pieza no existe.
- **Error**: Lista detallada de requisitos incumplidos resaltados en rojo (`error.details.missing`) con enlace directo a la pestaña de solución.
- **Éxito**: Botón de confirmación activo; tras publicar, toast accesible con `role="status"`: "Pieza publicada exitosamente".

### 6. Inventario (`/admin/inventory`)
- **Carga**: Selector de variantes y tabla de movimientos en esqueleto.
- **Vacío**: Mensaje "No hay registros de movimientos para esta variante".
- **Error**: Alerta de fallo de sincronización y desactivación del botón "Confirmar movimiento". Ante error 409, alerta: "Existencias insuficientes para realizar la merma o ajuste solicitado".
- **Éxito**: Tabla de libro contable actualizada y nuevo saldo proyectado visible de inmediato.

### 7. Interesados (`/admin/leads`)
- **Carga**: Filas de suscriptores en esqueleto; botón "Exportar CSV" inactivo.
- **Vacío**: Mensaje: "No hay suscriptores confirmados registrados en esta colección".
- **Error**: Alerta con opción de reintentar la consulta de lista de envío.
- **Éxito**: Tabla de suscriptores con correo, fecha de consentimiento y botón de exportación CSV activo. Modal nativo `<dialog>` para confirmar anonimización.

### 8. Auditoría (`/admin/audit`)
- **Carga**: Tabla cronológica en esqueleto con filtros deshabilitados.
- **Vacío**: "No se encontraron registros de auditoría para los criterios seleccionados".
- **Error**: Mensaje de indisponibilidad de la bitácora histórica.
- **Éxito**: Lista cronológica de cambios con correos, nombres y tokens enmascarados semánticamente.

---

## 3. Especificaciones de Accesibilidad (WCAG 2.1 AA)

1. **Diálogos Modales Nativos `<dialog>`**:
   - Usar `dialog.showModal()` para forzar el foco y el aislamiento del árbol de accesibilidad del fondo (`inert`).
   - El botón de cierre o la tecla `Escape` deben ejecutar `dialog.close()`.
2. **Áreas Táctiles Mínimas**:
   - Todo botón, enlace o control de formulario debe tener dimensiones mínimas de 44 × 44 px (o padding compensatorio).
3. **Indicador de Foco**:
   - `outline: 2px solid #FF8A62` con `outline-offset: 2px` en todos los elementos interactivos bajo pseudo-clase `:focus-visible`.
4. **Anuncios para Lectores de Pantalla**:
   - Alertas dinámicas y toasts usan `aria-live="polite"` y `role="status"` (o `role="alert"` en errores críticos).
