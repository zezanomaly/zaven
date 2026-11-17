# Feature Specification: Corrección Integral del Proceso de Auditoría y Ficha Técnica de Piezas

**Feature Branch**: `022-piece-audit-remediation`

**Created**: 2026-11-01

**Status**: Draft

**Input**: User description: "Ingeniería inversa y corrección del proceso de auditoría de piezas Sitio administrador ZAVEN. El objetivo es identificar las causas raíz, corregir los campos faltantes y ajustar las reglas de validación para que el proceso de auditoría refleje fielmente el estado real de cada pieza y permita determinar si está preparada para publicarse."

## Clarifications

### Session 2026-11-01

- Q: ¿Cuál debe ser la regla de evaluación exacta para el gramaje textil (`fabric_weight_gsm`) en el Criterio 4 de la pantalla de auditoría? (FR-010) → A: Rango textil reglamentario cerrado de 1 a 1000 g/m² (`typeof fabric_weight_gsm === 'number' && fabric_weight_gsm >= 1 && fabric_weight_gsm <= 1000`), manteniendo simetría total con la restricción `CHECK` de base de datos y la regla FR-003.
- Q: ¿Cómo debe validar y presentar la plataforma el precio comercial en el Criterio 1 y en el formulario de Datos Generales? (FR-007) → A: Número entero en COP mayor o igual a $1.000 COP (`Number.isInteger(price_cop) && price_cop >= 1000`), rechazando fracciones o decimales en cliente y servidor, con incremento reglamentario de $1.000 COP.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Captura y Edición de Especificaciones Técnicas en Datos Generales (Priority: P1)

Como catalogador o administrador de productos, quiero disponer en la sección de Datos Generales de la Ficha Técnica de todos los campos técnicos requeridos de la prenda (Corte/Fit, Técnica de Impresión Gráfica, Composición Textil, Gramaje e Instrucciones de Lavado y Cuidado), para poder registrar, modificar y conservar la anatomía técnica completa de cada pieza sin tener que recurrir a notas informales o campos genéricos.

**Why this priority**: Sin estos campos en la interfaz, los datos técnicos obligatorios para comercialización y auditoría no pueden ser introducidos por los operadores, bloqueando la publicación legítima de cualquier prenda en el catálogo.

**Independent Test**: Puede probarse de forma independiente accediendo a la Ficha Técnica de cualquier pieza, diligenciando cada uno de los cinco campos en la pestaña Datos Generales, guardando el formulario y recargando la página para confirmar que todos los valores ingresados se recuperan intactos.

**Acceptance Scenarios**:

1. **Given** un operador editando los Datos Generales de una pieza, **When** selecciona un Corte/Fit válido (ej. "Oversize"), una Técnica de Impresión (ej. "Serigrafía"), ingresa la Composición Textil (ej. "100% Algodón Peinado"), el Gramaje (ej. 240 g/m²) y las Instrucciones de Cuidado, y pulsa "Guardar Datos Generales", **Then** el sistema confirma el guardado exitoso y mantiene los datos visibles.
2. **Given** una pieza con especificaciones técnicas previamente guardadas, **When** el operador o auditor recarga la página o vuelve a ingresar a su Ficha Técnica, **Then** todos los campos técnicos reflejan con exactitud los valores previamente almacenados.
3. **Given** un operador que intenta ingresar un gramaje negativo, cero o valores fuera del rango textil permitido (1 a 1000 g/m²), **When** intenta guardar los datos, **Then** el sistema rechaza el valor con un mensaje de validación claro sin corromper el registro.

---

### User Story 2 - Verificación y Certificación Humana de la Ficha Técnica (Priority: P1)

Como responsable técnico de control de calidad o patronaje, quiero contar con un mecanismo explícito en la Ficha Técnica para certificar formalmente que la prenda ha sido revisada y validada por una persona autorizada, para que el sistema diferencie entre la mera presencia de datos y la aprobación humana calificada.

**Why this priority**: La certificación técnica humana es un requisito de gobernanza imprescindible para evitar que prendas con datos provisionales o generados automáticamente se publiquen sin supervisión humana directa.

**Independent Test**: Puede probarse de forma independiente activando el indicador de verificación técnica en la Ficha Técnica, guardando los cambios y comprobando que en la pantalla de auditoría el criterio "Verificación Técnica Humana" pasa inmediatamente al estado de aprobado (✓). Posteriormente, desmarcando la verificación debe volver a estado pendiente (✗).

**Acceptance Scenarios**:

1. **Given** una pieza cuya ficha técnica ha sido revisada, **When** el operador responsable marca la casilla o control de verificación técnica humana y guarda la ficha, **Then** el sistema registra el estado de verificación y estampa la fecha/hora de la certificación.
2. **Given** una pieza con verificación técnica humana aprobada, **When** se consulta la pantalla de Auditoría de Publicación, **Then** el criterio 6 ("Verificación Técnica Humana") muestra un check de aprobado (✓).
3. **Given** una pieza donde se revoca o desmarca la verificación técnica humana, **When** se evalúa la auditoría, **Then** el criterio 6 muestra un indicador de pendiente (✗).

---

### User Story 3 - Auditoría Confiable de Variantes Activas con Identificador SKU (Priority: P1)

Como operador comercial y auditor, cuando accedo a la pantalla de Auditoría de una pieza que ya cuenta con una o más variantes activas debidamente identificadas con su código SKU formal, quiero que el criterio "Al menos una Variante Activa con SKU" se evalúe positivamente con un check (✓), erradicando las falsas marcas de rechazo (✗).

**Why this priority**: Actualmente el criterio muestra falsamente una '✗' a pesar de existir variantes activas, desorientando al usuario e impidiendo determinar si la pieza está realmente lista para comercializarse.

**Independent Test**: Puede probarse de forma independiente asociando al menos una variante activa con SKU válido a una prenda, abriendo la pantalla de auditoría y verificando que el requisito 7 se marca aprobado (✓). Si todas las variantes se desactivan o se eliminan, el criterio debe reflejar pendiente (✗).

**Acceptance Scenarios**:

1. **Given** una pieza con al menos una variante en estado activo y dotada de un SKU válido, **When** el auditor visualiza la pantalla de auditoría de la prenda, **Then** el criterio 7 ("Al menos una Variante Activa con SKU") se muestra aprobado con check (✓).
2. **Given** una pieza que no tiene variantes asignadas, o cuyas variantes existentes están todas marcadas como inactivas, **When** se consulta la auditoría, **Then** el criterio 7 se marca como pendiente con '✗'.
3. **Given** una variante activa con SKU malformado o incompleto, **When** se ejecuta la evaluación de auditoría, **Then** el criterio se mantiene como pendiente (✗) exigiendo la corrección del identificador.

---

### User Story 4 - Auditoría Integral de Imagen de Portada por Cada Color Activo (Priority: P1)

Como director de arte y auditor del catálogo, quiero que la auditoría verifique que cada uno de los colores representados en las variantes activas de la pieza cuente con una fotografía principal de portada asignada y válida, para garantizar que los clientes de la tienda siempre tengan una referencia visual clara del color seleccionado.

**Why this priority**: La vitrina digital no puede exhibir prendas donde un color carezca de imagen principal. Actualmente el criterio falla sistemáticamente (✗) aún teniendo imágenes, debido a una desconexión en la consulta y a una lógica que no evalúa color por color.

**Independent Test**: Puede probarse creando una prenda con dos colores activos (ej. Negro y Blanco). Asignar portada solo al color Negro debe arrojar pendiente (✗). Al asignar portada válida a ambos colores requeridos, el criterio 8 debe cambiar automáticamente a aprobado (✓).

**Acceptance Scenarios**:

1. **Given** una prenda cuyas variantes activas comprenden dos o más colores distintos, **When** todos y cada uno de dichos colores tienen asignada al menos una imagen con rol de portada, **Then** el criterio 8 ("Imagen de Portada por Cada Color") se muestra aprobado con check (✓).
2. **Given** una prenda donde al menos uno de los colores requeridos carece de imagen de portada o solo cuenta con imágenes de galería secundaria, **When** se audita la pieza, **Then** el criterio 8 se marca como pendiente con '✗', indicando cuál color requiere atención.
3. **Given** una prenda sin variantes activas o sin colores definidos, **When** se audita, **Then** el criterio 8 permanece como pendiente (✗) hasta que se completen los requisitos base.

---

### User Story 5 - Verificación Rigurosa de Guía de Tallas y Cobertura de Medidas (Priority: P1)

Como responsable de patronaje y experiencia de compra, quiero que la auditoría compruebe no solo la vinculación de una guía de tallas a la pieza, sino también que dicha guía contenga las medidas obligatorias (ancho y largo) para todas las tallas presentes en las variantes activas de la prenda, para evitar que los clientes compren a ciegas sin medidas disponibles.

**Why this priority**: Una guía incompleta genera devoluciones y fricción comercial. El criterio fallaba siempre con '✗' por no consultar las variantes activas de la pieza.

**Independent Test**: Puede probarse asignando una plantilla de guía de tallas que incluya medidas completas para las tallas S, M y L de una prenda con variantes S y M activas, verificando que el criterio 9 se aprueba (✓). Si se añade una variante en talla XL sin medidas en la guía, el criterio debe pasar de inmediato a pendiente (✗).

**Acceptance Scenarios**:

1. **Given** una prenda con guía de tallas asignada cuyas medidas obligatorias cubren el 100% de las tallas de sus variantes activas, **When** se ingresa a la auditoría, **Then** el criterio 9 ("Guía de Tallas con Medidas Completas") se marca aprobado con check (✓).
2. **Given** una prenda sin guía de tallas vinculada, **When** se audita, **Then** el criterio 9 se marca como pendiente con '✗'.
3. **Given** una prenda con guía de tallas vinculada pero donde falta la medida de una talla requerida por sus variantes activas, **When** se evalúa la auditoría, **Then** el criterio 9 permanece pendiente con '✗'.

---

### User Story 6 - Sincronización Inmediata y Transparencia de Estados en la Auditoría (Priority: P2)

Como usuario administrativo, tras guardar modificaciones en cualquier pestaña de la Ficha Técnica y pulsar "Auditar Publicación", quiero que la pantalla de auditoría refleje de inmediato el estado fiel y actualizado de los nueve criterios sin requerir manipulaciones manuales ni recargas forzadas del navegador.

**Why this priority**: La desincronización de estado entre formularios y auditoría causa frustración y desconfianza operativa, provocando que los catalogadores repitan tareas ya efectuadas.

**Independent Test**: Puede probarse modificando un campo faltante en Datos Generales (ej. precio o técnica), guardando y navegando hacia la auditoría, comprobando que el contador de progreso (ej. "8 / 9 Cumplidos") y el ítem correspondiente reflejan el nuevo valor de inmediato.

**Acceptance Scenarios**:

1. **Given** un catalogador que subsana un requisito pendiente en la Ficha Técnica, **When** hace clic en "Auditar Publicación", **Then** la pantalla de auditoría consulta el estado persistido más reciente y actualiza el checklist en tiempo real.
2. **Given** una pieza donde se satisfacen los 9 criterios, **When** el checklist alcanza 9 / 9 Cumplidos, **Then** el botón de publicación definitiva se habilita y el intento de publicación se procesa exitosamente sin rechazos por requisitos faltantes.

---

### Edge Cases

- ¿Qué sucede si una pieza tiene variantes creadas pero todas están marcadas como inactivas? El criterio 7 debe marcarse pendiente (✗), pues la tienda requiere al menos una opción disponible para la venta.
- ¿Qué sucede si se ingresa texto en la composición textil pero se omite el valor numérico del gramaje? El criterio 4 debe permanecer pendiente (✗), puesto que el requerimiento exige tanto composición como gramaje válidos.
- ¿Qué ocurre si una pieza tiene asignada una imagen de portada genérica sin vinculación a un color específico, pero tiene múltiples variantes de color? Cada color activo debe contar con una portada asociada; una portada neutra no sustituye la cobertura por color cuando la prenda posee colores específicos.
- ¿Qué sucede si la guía de tallas asignada contiene valores de medida con formato nulo, cero o negativos? La evaluación debe considerarla incompleta y mantener el criterio 9 como pendiente (✗).
- ¿Qué sucede si el servicio de consulta experimenta una desconexión temporal de red? La pantalla de auditoría debe exhibir un estado explícito de error técnico con opción de reintentar, sin clasificar falsamente los criterios como pendientes por culpa del usuario.
- ¿Qué sucede si se accede a la pantalla de auditoría sin especificar el parámetro identificador de la pieza (`?code=`) en la URL? La interfaz DEBE exhibir un estado vacío orientativo claro con el mensaje explicativo correspondiente y un enlace conducente de retorno al catálogo de prendas (`/admin/products`), ocultando el checklist y las acciones de publicación.
- ¿Qué sucede si se ingresa un código de pieza que no existe en el catálogo o no es encontrado? El sistema DEBE mostrar un mensaje explícito de error (recurso 404 no encontrado) con opción de retorno al catálogo general, sin arrojar estados inconsistentes ni alertas bloqueantes.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema DEBE proveer en la sección Datos Generales de la Ficha Técnica campos dedicados y editables para: (1) Corte / Fit, (2) Técnica de Impresión Gráfica, (3) Composición Textil, (4) Gramaje (g/m²), (5) Instrucciones de Lavado y Cuidado, y (6) Verificación Técnica Humana.
- **FR-002**: El sistema DEBE poblar las opciones disponibles para Corte / Fit y Técnica de Impresión a partir del catálogo oficial de referencias de la plataforma consumiendo el endpoint unificado `GET /admin/v1/reference` (que entrega colecciones de objetos con atributos `code` y `name`). Los códigos DEBEN seguir el patrón alfanumérico en minúsculas `^[a-z][a-z0-9_]*$` con longitud máxima de 40 caracteres. Si se envía un código inexistente, la API DEBE rechazar la petición con código HTTP 422 `unknown_reference`.
- **FR-003**: El sistema DEBE validar que el Gramaje sea un valor numérico entero positivo dentro del rango textil reglamentario cerrado de 1 a 1000 g/m² (`fabric_weight_gsm BETWEEN 1 AND 1000`), manteniendo simetría estricta entre la restricción `CHECK` en base de datos y la validación en la capa de esquemas.
- **FR-004**: El sistema DEBE persistir de forma atómica y consistente en la base de datos toda la información técnica ingresada en Datos Generales. Los esquemas de entrada administrativa DEBEN aplicar validación estricta con prohibición de campos desconocidos (`extra='forbid'`) y saneamiento automático de espacios en blanco (`str_strip_whitespace=True`). Las piezas en estado `archived` son de solo lectura y cualquier intento de mutación DEBE ser rechazado con error HTTP 404/409.
- **FR-005**: El sistema DEBE recuperar y rehidratar con total fidelidad todos los valores técnicos guardados cada vez que se consulte o recargue la Ficha Técnica de la prenda.
- **FR-006**: La pantalla de Auditoría de Publicación DEBE consultar de manera exhaustiva todos los recursos vinculados a la prenda auditada: ficha técnica principal, variantes y existencias, galería de imágenes y guía de tallas con sus medidas.
- **FR-007**: El Criterio 1 (Precio Comercial Definido) DEBE evaluarse como APROBADO (✓) únicamente cuando la pieza posea un precio de venta registrado como número entero en COP mayor o igual a $1.000 COP (`Number.isInteger(price_cop) && price_cop >= 1000`, simétrico con la restricción de base de datos `ck_products_price_cop_positive` y la columna `bigint`). Cualquier valor nulo, menor a 1.000 COP o con decimales fraccionarios DEBE evaluarse como PENDIENTE (✗).
- **FR-008**: El Criterio 2 (Corte / Fit Asignado) DEBE evaluarse como APROBADO (✓) cuando exista un corte válido asociado a la pieza; en caso contrario, DEBE mostrar PENDIENTE (✗).
- **FR-009**: El Criterio 3 (Técnica de Impresión Gráfica) DEBE evaluarse como APROBADO (✓) cuando exista una técnica válida asociada; en caso contrario, DEBE mostrar PENDIENTE (✗).
- **FR-010**: El Criterio 4 (Composición Textil y Gramaje) DEBE evaluarse como APROBADO (✓) única y exclusivamente cuando AMBOS datos estén completamente diligenciados y sean válidos (composición textil no vacía y gramaje numérico entero dentro del rango textil reglamentario cerrado de 1 a 1000 g/m²: `typeof fabric_weight_gsm === 'number' && fabric_weight_gsm >= 1 && fabric_weight_gsm <= 1000`). Si falta cualquiera de los dos o el gramaje se encuentra fuera del rango reglamentario, DEBE mostrar PENDIENTE (✗).
- **FR-011**: El Criterio 5 (Instrucciones de Lavado y Cuidado) DEBE evaluarse como APROBADO (✓) cuando contenga texto instructivo válido no vacío de hasta 1.000 caracteres de longitud máxima; en caso contrario, DEBE mostrar PENDIENTE (✗).
- **FR-012**: El Criterio 6 (Verificación Técnica Humana) DEBE evaluarse como APROBADO (✓) únicamente cuando la pieza posea la certificación humana explícita y su respectiva marca temporal. El contrato de actualización acepta la bandera booleana `specs_verified`: al recibir `true` asigna la estampa temporal del servidor (`now()`), y al recibir `false` asigna valor nulo (`null`), persistiendo en la columna `specs_verified_at`. Si la verificación no ha sido otorgada o fue revocada, DEBE mostrar PENDIENTE (✗).
- **FR-013**: El Criterio 7 (Al menos una Variante Activa con SKU) DEBE evaluarse como APROBADO (✓) si existe al menos una variante con bandera activa (`is_active = true`) y dotada de un código SKU canónico válido que cumpla estrictamente la estructura oficial `ZVN-{PIEZA}-{COLOR}-{TALLA}` bajo el patrón regular `^ZVN-[A-Z0-9]{2,8}-[A-Z0-9]{2,4}-[A-Z0-9]{1,4}$`. Si no hay variantes, están inactivas o carecen de SKU canónico válido, DEBE mostrar PENDIENTE (✗).
- **FR-014**: El Criterio 8 (Imagen de Portada por Cada Color) DEBE evaluarse como APROBADO (✓) cuando el 100% de los colores representados en las variantes activas de la prenda cuenten con una fotografía asignada con rol de portada (`role = 'cover'`). Si falta portada para al menos un color activo, DEBE mostrar PENDIENTE (✗).
- **FR-015**: El Criterio 9 (Guía de Tallas con Medidas Completas) DEBE evaluarse como APROBADO (✓) cuando la pieza tenga una guía de tallas asociada y dicha guía contenga registros de medidas obligatorias (ancho y largo válidos) para todas las tallas de las variantes activas. Si no hay guía vinculada o faltan medidas para alguna talla activa, DEBE mostrar PENDIENTE (✗).
- **FR-016**: El sistema DEBE unificar la fuente de verdad de las condiciones de auditoría, garantizando que el checklist interactivo de la interfaz y las restricciones de publicación del servidor evalúen exactamente las mismas reglas de negocio sin contradicciones. El array de incidencias `issues` devuelto por la API y calculado por `v_admin_product_readiness` DEBE emplear el catálogo cerrado de códigos canónicos: `price_missing`, `fit_type_missing`, `print_technique_missing`, `fabric_composition_missing`, `care_instructions_missing`, `size_chart_missing`, `specs_not_verified`, `no_active_variants`, `cover_image_missing`, `size_chart_missing_sizes`. Ante fallos en la confirmación de publicación (`COMMIT`) por restricciones diferidas, el backend DEBE ejecutar rollback atómico integral y responder con HTTP 422 (`publication_requirements_not_met`) incluyendo el array `details.issues` sin estados parciales.
- **FR-017**: El sistema DEBE calcular y actualizar de manera reactiva en la interfaz el contador general de progreso en formato `X / 9 Cumplidos`, donde `X` corresponde al número de criterios aprobados en tiempo real. El botón de acción de publicación DEBE permanecer deshabilitado (`disabled`) con indicador visual accesible mientras `X < 9`, y habilitarse automáticamente al alcanzar 9 / 9 Cumplidos.
- **FR-018**: Los enlaces de acción correctiva en el checklist de auditoría DEBEN direccionar a la Ficha Técnica utilizando los identificadores canónicos de ancla hash `#datos` (para Datos Generales), `#variantes` (para Variantes & SKU), `#imagenes` (para Galería Multimedia) y `#guia-tallas` (para Guía de Medidas).
- **FR-019**: Los contratos de API para el catálogo administrativo DEBEN estructurarse mediante esquemas Pydantic v2 inmutables (`ProductPatch` para mutación y `ProductOut` para serialización completa de ficha, variantes e incidencias) y responder con formatos de error estandarizados `ApiError` (`code`, `message`, `details`) para excepciones HTTP 404 (`not_found`), HTTP 409 (`slug_taken`, `sku_conflict`) y HTTP 422 (`publication_requirements_not_met`, `unknown_reference`, `validation_error`).

### Key Entities

- **Pieza / Prenda (Product)**: Entidad central del catálogo que agrupa la información editorial, comercial y técnica. Atributos clave: código único (`code`), nombre comercial (`name`), precio de venta en COP (`price_cop`), colección (`collection_slug`), corte/fit (`fit_type_code`), técnica de impresión (`print_technique_code`), composición textil (`fabric_composition`), gramaje (`fabric_weight_gsm`), instrucciones de cuidado (`care_instructions`), guía de tallas asociada (`size_chart_id`) y estado de verificación humana (`specs_verified_at`).
  - *Mapeo de Persistencia*: `fit_type_code` -> `fit_type_id`, `print_technique_code` -> `print_technique_id`, `specs_verified` -> `specs_verified_at`.
  - *Aislamiento de Identificadores*: Los contratos de API y rutas administrativas DEBEN exponer exclusivamente identificadores de negocio alfanuméricos canónicos (`code`, `slug`, `sku`), garantizando el aislamiento total de claves numéricas subrogadas internas (`id`, `product_id`, `variant_id`).
- **Corte / Fit (Fit Type)**: Clasificación de silueta textil (ej. Regular, Oversize, Boxy Fit). Atributos clave: identificador, código normalizado (`^[a-z][a-z0-9_]*$`) y nombre descriptivo.
- **Técnica de Impresión (Print Technique)**: Proceso gráfico aplicado a la prenda (ej. Serigrafía, DTF, Bordado). Atributos clave: identificador, código normalizado (`^[a-z][a-z0-9_]*$`) y nombre descriptivo.
- **Variante de Prenda (Product Variant)**: Instancia física combinatoria de una pieza en una talla y color determinados. Atributos clave: código SKU canónico inmutable (`ZVN-{PIEZA}-{COLOR}-{TALLA}`), color, talla y estado de actividad comercial (`is_active`).
- **Recurso Multimedia de Prenda (Product Media)**: Imagen fotográfica vinculada a la pieza. Atributos clave: activo multimedia, rol funcional (`cover` o `gallery`), color asociado (`color_code`) y texto alternativo accesible.
- **Guía de Tallas y Medidas (Size Chart & Measurements)**: Plantilla dimensional de patronaje. Atributos clave: identificador, nombre de plantilla, tolerancia en confección y matriz de medidas por talla (ancho y largo en centímetros).
- **Resultado de Auditoría de Publicación (Publication Readiness)**: Estado evaluado de los 9 criterios obligatorios de integridad comercial y editorial, determinando si una pieza puede transicionar de borrador a publicada.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100% de los cinco campos técnicos faltantes en Datos Generales se pueden diligenciar, guardar y recuperar con exactitud tras recargas completas de página.
- **SC-002**: El 100% de las piezas con variantes activas y SKU válidos son reconocidas con check de aprobado (✓) en el Criterio 7, erradicando los falsos rechazos en la auditoría.
- **SC-003**: El 100% de las evaluaciones del Criterio 8 verifican exhaustivamente la presencia de imagen de portada para cada color activo de la prenda.
- **SC-004**: El 100% de las piezas con guía de tallas asociada y medidas completas obtienen check de aprobado (✓) en el Criterio 9, manteniendo la marca pendiente (✗) si falta alguna medida requerida.
- **SC-005**: Cero discrepancias entre los resultados visualizados en el checklist de la interfaz y la respuesta de validación del servidor al momento de publicar la prenda.
- **SC-006**: La pantalla de auditoría calcula y actualiza los nueve criterios en menos de 1 segundo tras la carga de los datos de la prenda. Las consultas de auditoría y transacciones administrativas se ejecutan de forma 100% asíncrona sobre el pool de conexiones `psycopg 3` sin bloqueos de trabajadores.
- **SC-007**: El 100% de los casos de prueba de regresión existentes en la plataforma continúan ejecutándose y aprobando satisfactoriamente.
- **SC-008**: El script de verificación de esquema de base de datos `scripts/check_drift.sh` reporta cero derivas (0 drift) respecto a las migraciones y tablas canónicas.
- **SC-009**: El 100% de los esquemas de entrada Pydantic v2 imponen rechazo estricto de campos adicionales (`extra='forbid'`) y los Value Objects aplican inmutabilidad en memoria (`frozen=True`).

## Assumptions

- Las tablas de catálogo en base de datos (`fit_types`, `print_techniques`, `size_charts`, `product_variants`, `product_media`) y las columnas correspondientes en `products` ya existen estructuralmente y solo requieren integración en los formularios y armonización en las consultas.
- Toda pieza requiere al menos una variante activa con SKU para considerarse comercialmente viable en la vitrina pública.
- Si una prenda no tiene variantes activas aún, los criterios dependientes de variantes (colores de portada y tallas de guía) deben mantenerse en estado pendiente de forma natural hasta que se configuren las variantes.
- La identidad del operador responsable de la verificación técnica se deriva de la sesión autenticada que ejecuta el guardado de la ficha.
- Todas las transacciones de lectura y modificación administrativa se ejecutan bajo el rol de base de datos `zaven_admin` inyectando la identidad del actor autenticado (`SELECT set_config('zaven.actor', %s, true)`).
- El catálogo de referencias técnicas se consume estrictamente mediante el endpoint unificado existente `GET /admin/v1/reference` sin crear enrutadores ni dependencias redundantes.
- Las piezas en estado `archived` son de solo lectura y cualquier mutación sobre ellas es rechazada por el servidor con error HTTP 404/409.
