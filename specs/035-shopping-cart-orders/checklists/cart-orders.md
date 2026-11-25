# Exhaustive Requirements Quality Checklist: Carrito de Compras Integrado, Checkout por WhatsApp y Gestión Administrativa de Pedidos

**Purpose**: Auditar exhaustivamente la completitud, claridad, consistencia, cobertura de escenarios, recuperación, concurrencia, medibilidad y alineación constitucional de los requisitos antes de avanzar al diseño técnico (`/speckit-plan`).
**Created**: 2026-11-24
**Feature**: [spec.md](../spec.md)

**Note**: Esta checklist personalizada fue generada mediante `/speckit-checklist` con enfoque integral (`cart-orders`), profundidad exhaustiva de auditoría (38 ítems alineados con la Constitución `v1.3.0`) e inclusión de integraciones transversales y flujos de recuperación.
**Review Ownership**: Esta checklist es un artefacto de revisión de calidad de requisitos propiedad del revisor. Marque un ítem como `[x]` únicamente cuando el revisor determine que el criterio de calidad del requisito queda satisfecho.
**Marker Semantics**: `[x]` significa que el criterio de calidad de requisitos ha sido revisado y aprobado. No significa que la implementación técnica esté completa.

## Completitud y Claridad del Carrito en Storefront

- [x] CHK001 ¿Están especificados sin omisiones todos los atributos obligatorios visibles por línea de carrito y en el resumen consolidado (prenda, color, talla, imagen de referencia, precio unitario, cantidad, subtotal y total en COP)? [Completeness, Spec §US1, §FR-001] [Ref: Spec US1 Escenario 1, FR-001 y Key Entities - Especifican prenda, color, talla, imagen de referencia, precio unitario, cantidad, subtotal y total consolidado en COP]
- [x] CHK002 ¿Define la especificación límites cuantitativos máximos para las unidades permitidas por línea y el número máximo de líneas distintas en un mismo carrito para prevenir abusos o desbordamientos operativos? [Gap, Clarity, Spec §FR-001, §Edge Cases] [Ref: Spec Clarifications, Edge Cases, FR-001 y FR-003 - Fijan entre 1 y 10 unidades enteras por línea y hasta 20 variantes distintas por carrito/pedido]
- [x] CHK003 ¿Está especificado sin ambigüedad qué ocurre cuando el visitante intenta incrementar la cantidad de una variante en el carrito por encima de las unidades públicas disponibles en ese instante (tope inmediato en el carrito frente a validación diferida únicamente al checkout)? [Ambiguity, Clarity, Spec §US1, §FR-001, §FR-003] [Ref: Spec US1 Escenario 2, FR-001 y FR-003 - Aplican solo el tope comercial de 10 unidades en el carrito sin consultar stock exacto y ejecutan validación diferida en checkout exigiendo existencias mayores o iguales a la cantidad solicitada]
- [x] CHK004 ¿Queda documentada la relación funcional en las fichas de producto entre la nueva acción de agregar al carrito y el botón preexistente de compra asistida directa por WhatsApp del catálogo actual (reemplazo, coexistencia jerárquica o unificación)? [Gap, Dependency, Spec §FR-001, Constitución §Arquitectura] [Ref: Spec Clarifications, US1 Escenario 1 y FR-001 - Establecen coexistencia jerárquica con "Agregar al carrito" como acción principal y enlace secundario informativo por WhatsApp sin crear pedido]
- [x] CHK005 ¿Están definidos los requisitos de sincronización del carrito entre múltiples pestañas abiertas simultáneamente en el mismo navegador del visitante para evitar sobrescrituras silenciosas de selección? [Gap, Coverage, Spec §FR-002] [Ref: Spec US1 Escenario 3, FR-002 y SC-002 - Exigen sincronización automática en tiempo real de cualquier cambio del carrito entre todas las pestañas abiertas del mismo navegador]
- [x] CHK006 ¿Delimita con claridad la especificación si la compatibilidad con un perfil de comprador autenticado se circunscribe en esta fase a reservar el vínculo opcional en el pedido o si exige especificar reglas de fusión de carritos al iniciar sesión? [Clarity, Boundary, Spec §FR-002, §A-001] [Ref: Spec Alcance y Exclusiones Iniciales, FR-002 y A-001 - Circunscriben esta entrega al vínculo opcional nulo en Order y excluyen explícitamente cuentas de cliente y fusión de carritos]

## Checkout por WhatsApp, Precios Autoritativos y Enlace Codificado

- [x] CHK007 ¿Están especificados la composición exacta, el orden de campos, el formato monetario en COP y la longitud máxima admisible del mensaje prellenado de WhatsApp para evitar truncamientos en navegadores y dispositivos móviles? [Clarity, Edge Case, Spec §US2, §FR-004, §SC-003] [Ref: Spec Edge Cases, FR-004 y SC-003 - Definen orden invariante de bloques, formato entero en COP con separador de miles sin decimales y longitud máxima codificada de 2.000 caracteres]
- [x] CHK008 ¿Aclara la especificación si, cuando el precio oficial recalculado al checkout difiere del importe informativo que veía el visitante en su carrito, el pedido pendiente se registra de inmediato con el nuevo valor o requiere confirmación previa del comprador? [Ambiguity, Exception Flow, Spec §US2 Escenario 3, §FR-003] [Ref: Spec Clarifications, US2 Escenario 3 y FR-003 - Ordenan detener el registro automático, actualizar importes visibles, informar el ajuste y exigir confirmación explícita del comprador]
- [x] CHK009 ¿Están definidos los criterios de formato, longitud, legibilidad para lectura humana en chat y no predictibilidad de la referencia pública única del pedido? [Clarity, Security, Spec §FR-004, §A-004, Constitución §IV] [Ref: Spec FR-004, Key Entities (Order) y A-004 - Fijan formato ZVN-XXXXXXXX de 12 caracteres sin caracteres ambiguos 0/O/1/I y generación criptográficamente no predecible]
- [x] CHK010 ¿Está completamente documentada la dependencia con el número oficial de WhatsApp administrado en la página Contacto, incluyendo el comportamiento de respaldo institucional ante indisponibilidad temporal de dicha configuración? [Dependency, Recovery, Spec §FR-004, §A-002] [Ref: Spec US2, FR-004 y A-002 - Documentan el uso del número oficial publicado en Contacto y la conmutación automática al número institucional de respaldo ante indisponibilidad temporal]
- [x] CHK011 ¿Están especificados los criterios para impedir el registro de pedidos pendientes duplicados cuando el comprador pulsa repetidamente la acción de finalizar compra en un intervalo breve? [Clarity, Edge Case, Spec §Edge Cases, §FR-004] [Ref: Spec Edge Cases y FR-004 - Exigen bloqueo del control en envío y clave única de intento que devuelve el mismo pedido Pendiente dentro de una ventana de 60 segundos]
- [x] CHK012 ¿Define la especificación cómo puede el comprador consultar nuevamente la referencia de su pedido recién creado y reabrir el enlace de WhatsApp si recarga accidentalmente la página después de vaciarse el carrito activo? [Recovery, Gap, Spec §US2 Escenario 2, §FR-004] [Ref: Spec US2 Escenario 2 y FR-004 - Conservan en la sesión actual del navegador el resumen del último pedido creado para recuperar la referencia ZVN-XXXXXXXX y reabrir el enlace tras recarga]

## Ciclo de Vida del Pedido y Consistencia de Estados

- [x] CHK013 ¿Están definidas de forma exhaustiva y libre de contradicciones todas las transiciones válidas e inválidas entre los cinco estados del pedido (**Pendiente**, **Confirmado**, **Pagado**, **Completado**, **Cancelado**), incluyendo las transiciones permitidas desde el estado **Pagado**? [Completeness, Consistency, Spec §FR-007, §Key Entities] [Ref: Spec Clarifications, US4 y FR-007 - Definen todas las transiciones válidas e inválidas entre los cinco estados, permitiendo desde Pagado pasar solo a Completado o Cancelado y prohibiendo regresiones]
- [x] CHK014 ¿Está clarificada la relación y las reglas de consistencia entre el estado operativo **Pagado** del pedido y el atributo desacoplado de estado del pago (**Pendiente**, **Pagado**, **Fallido**) para impedir combinaciones contradictorias? [Conflict, Consistency, Spec §US5, §FR-007, §FR-013] [Ref: Spec Clarifications, US5 Escenario 2, FR-013 y Key Entities - Exigen que el estado operativo Pagado coincida con estado del pago Pagado y fecha/hora acreditada, rechazando combinarlo con Pendiente o Fallido]
- [x] CHK015 ¿Especifica el documento si los pedidos abandonados en estado **Pendiente** poseen una política de vigencia/expiración orientativa o si permanecen en dicho estado indefinidamente hasta acción explícita del operador? [Gap, Clarity, Spec §US3, §FR-005, §FR-007] [Ref: Spec Clarifications, Edge Cases y FR-007 - Establecen que los pedidos Pendiente no expiran automáticamente y permanecen activos hasta confirmación o cancelación manual]
- [x] CHK016 ¿Están documentados los requisitos de inmutabilidad histórica de las líneas de pedido registradas (`OrderItem`: denominación, variante, cantidad y precio unitario aplicado) frente a modificaciones posteriores en el catálogo público? [Completeness, Consistency, Spec §Key Entities, Constitución §I] [Ref: Spec FR-004 y Key Entities (OrderItem) - Congelan como instantánea histórica inmutable prenda, color, talla, cantidad, precio unitario y subtotal frente a cambios o bajas posteriores en el catálogo]
- [x] CHK017 ¿Están definidos los requisitos de longitud máxima, opcionalidad u obligatoriedad (por ejemplo, al cancelar un pedido) y reglas de actualización para las notas operativas del pedido? [Gap, Clarity, Spec §FR-006, §Key Entities] [Ref: Spec Clarifications, FR-006 y Key Entities (Order) - Fijan notas opcionales en toda transición incluida la cancelación, límite de 1.000 caracteres en texto plano y edición auditada incluso en pedidos cerrados]

## Integridad de Inventario, Concurrencia e Idempotencia

- [x] CHK018 ¿Son plenamente consistentes los requisitos de descuento al confirmar (`FR-008`) y reintegro condicional al cancelar (`FR-009`, `FR-010`) con el principio constitucional de inventario gobernado exclusivamente mediante libro mayor de movimientos de solo adición? [Consistency, Spec §FR-008..FR-010, §A-006, Constitución §I] [Ref: Spec FR-008, FR-009, FR-010 y A-006 - Exigen descuento y reintegro condicional exclusivamente vía asientos de salida/entrada en el libro inmutable de solo adición sin edición directa de saldos]
- [x] CHK019 ¿Define la especificación el comportamiento sobre el inventario cuando se cancela un pedido que ya había avanzado de **Confirmado** a **Pagado** antes de entregarse (confirmando si también restituye las unidades descontadas)? [Gap, Exception Flow, Spec §FR-007, §FR-009] [Ref: Spec Clarifications, US4 Escenario 3, FR-009 y FR-010 - Ordenan restituir atómicamente las unidades descontadas mediante asiento inverso de entrada al cancelar desde Confirmado o desde Pagado]
- [x] CHK020 ¿Está especificada con precisión la información que debe entregar el rechazo por existencias insuficientes en el Panel Administrativo cuando fallan una o varias líneas de un pedido multilínea? [Clarity, Exception Flow, Spec §US3 Escenario 2, §FR-008] [Ref: Spec US3 Escenario 2 y FR-008 - Exigen listar simultáneamente todas las variantes deficitarias junto con la cantidad solicitada y las unidades disponibles actuales]
- [x] CHK021 ¿Diferencia sin ambigüedad la especificación entre el resultado esperado ante un reintento idempotente de la misma transición ya aplicada y el rechazo por conflicto real de concurrencia cuando otro operador cambió el pedido a un estado incompatible? [Clarity, Consistency, Spec §US3 Escenario 3, §FR-011] [Ref: Spec US3 Escenario 3, FR-007 y FR-011 - Diferencian entre reintento idempotente exitoso hacia el mismo estado sin duplicar efectos y rechazo por versión desactualizada o estado incompatible]
- [x] CHK022 ¿Están definidos los requisitos de atomicidad integral ante fallos de confirmación o cancelación en pedidos con múltiples variantes (cero descuentos parciales, cero movimientos huérfanos y preservación de versión)? [Completeness, Recovery, Spec §US3 Escenario 2, §FR-008, Constitución §I] [Ref: Spec US3 Escenario 2, US4 Escenario 3, FR-008 y FR-009 - Exigen reversión atómica integral en confirmación y cancelación multilínea con cero cambios parciales, cero asientos huérfanos y preservación de versión]
- [x] CHK023 ¿Son compatibles las denominaciones de motivo, longitud de referencia del pedido y formato de nota requeridos para los asientos de confirmación y cancelación con las restricciones vigentes del historial de movimientos de inventario? [Consistency, Dependency, Spec §FR-010, Constitución §I, §V] [Ref: Spec FR-010, Key Entities (OrderInventoryMovement) y A-006 - Especifican motivos catalogados compatibles con signo negativo/positivo, referencia de 1 a 120 caracteres y nota contextual de 1 a 500 caracteres]

## Seguridad, Privacidad, Caché y Gobernanza Constitucional

- [x] CHK024 ¿Están especificados requisitos de limitación de frecuencia y protección anti-abuso sobre el registro público de pedidos pendientes para prevenir inundación artificial de órdenes en la bandeja administrativa? [Gap, Security, Spec §FR-004, Constitución §IV] [Ref: Spec Edge Cases, FR-015 y SC-005 - Definen límite de 5 creaciones por minuto por origen real verificado (ignorando cabeceras no confiables) y campo señuelo accesible anti-automatización]
- [x] CHK025 ¿Queda establecido de forma taxativa que ningún identificador numérico interno (de producto, variante, pedido o movimiento) ni conteo exacto de inventario interno se expone al público en el carrito, confirmación o enlace de WhatsApp? [Completeness, Security, Spec §FR-004, Constitución §IV] [Ref: Spec US1, FR-015 y SC-002 - Prohíben taxativamente exponer identificadores numéricos internos (producto, variante, pedido o movimiento) y conteos exactos de stock en vistas públicas, carrito, checkout y WhatsApp]
- [x] CHK026 ¿Están contempladas las directrices de privacidad y protección de datos personales (Ley 1581 de 2012) respecto a la información de contacto o entrega que el operador pueda consignar en las notas operativas de un pedido? [Gap, Security, Spec §FR-006, §A-004, Constitución §IV] [Ref: Spec Clarifications, US4 Escenario 5, FR-016, SC-006 y A-004 - Regulan las notas bajo Ley 1581 de 2012 con acceso administrativo exclusivo, exclusión de trazas/vistas públicas y anonimización irreversible en pedido y auditoría]
- [x] CHK027 ¿Están especificados los requisitos de validación estricta y neutralización contra inyección de marcado malicioso o contaminación de datos tanto al recuperar el carrito almacenado localmente como al mostrar notas y referencias en el Panel Administrativo? [Completeness, Security, Spec §Edge Cases, Constitución §IV] [Ref: Spec Edge Cases, FR-016 y SC-005 - Exigen validación contra esquema cerrado (rechazando propiedades desconocidas o reservadas) y escape determinista como texto plano en carrito local y notas/referencias del panel]
- [x] CHK028 ¿Están formulados sin conflicto los requisitos que exigen conservar la entrega pública optimizada del catálogo mientras garantizan privacidad estricta y no almacenamiento compartido para el carrito y las confirmaciones de pedidos? [Clarity, Consistency, Spec §Edge Cases, §FR-002, §SC-002] [Ref: Spec Edge Cases, FR-002 y SC-002 - Preservan la entrega optimizada del catálogo público y prohíben almacenar carritos o confirmaciones de pedidos en cachés compartidos]
- [x] CHK029 ¿Especifican los requisitos todos los campos obligatorios de trazabilidad inmutable en auditoría (actor autenticado en operaciones administrativas, origen en creación pública, fecha/hora y valores previos/nuevos) para cada mutación sobre pedidos? [Completeness, Consistency, Spec §FR-012, §SC-006, Constitución §I, §V] [Ref: Spec FR-012, Key Entities (OrderAuditEntry) y SC-006 - Exigen registrar origen explícito en creación pública, identidad verificada del operador en panel, fecha/hora exacta y valores previos/nuevos en toda mutación]

## Experiencia Administrativa, Accesibilidad, Multitema y Resiliencia

- [x] CHK030 ¿Están definidos los criterios funcionales de ordenamiento predeterminado, paginación o límite por vista, filtrado por estado y búsqueda por referencia para el listado administrativo de pedidos? [Completeness, Clarity, Spec §FR-006] [Ref: Spec FR-006 - Fija orden predeterminado por fecha de creación descendente, paginación de 20 pedidos por página, filtrado por los cinco estados y búsqueda exacta o parcial por referencia ZVN-XXXXXXXX]
- [x] CHK031 ¿Están especificados para cada superficie (carrito en tienda online, checkout, listado administrativo y detalle de pedido) los comportamientos concretos de los cuatro estados obligatorios de interfaz (carga, éxito, vacío y error) sin pérdida de datos? [Completeness, Consistency, Spec §FR-014, Constitución §Arquitectura] [Ref: Spec FR-014 y SC-008 - Detallan para las cuatro superficies los estados de carga, éxito, vacío contextual y error preservando selección, filtros y notas sin pérdida de datos]
- [x] CHK032 ¿Están cuantificados los criterios de accesibilidad e interacción (contraste WCAG 2.1 AA 4.5:1 / 3:1, áreas táctiles mínimas de 44×44 px, retorno y atrapamiento de foco por teclado en paneles desplegables del carrito, respeto a reducción de movimiento y soporte en 360 px, 768 px y 1280 px+)? [Measurability, Completeness, Spec §FR-014, §SC-008, Constitución §Arquitectura] [Ref: Spec FR-014 y SC-008 - Cuantifican contraste 4.5:1/3:1, área táctil 44×44 px, atrapamiento y retorno de foco con cierre por Escape, reducción de movimiento y soporte en 360 px, 768 px y 1280 px+]
- [x] CHK033 ¿Están definidos los flujos de recuperación cuando los datos persistidos localmente del carrito están dañados o desactualizados, así como cuando ocurre un error de comunicación durante el checkout (preservando íntegra la selección del comprador)? [Recovery, Exception Flow, Spec §US2 Escenario 4, §Edge Cases] [Ref: Spec US2 Escenarios 3-4, Edge Cases y FR-002..FR-004 - Definen reinicio limpio ante corrupción local, manejo de precios/variantes desactualizadas y preservación íntegra del carrito sin vaciarlo ante fallos de comunicación]
- [x] CHK034 ¿Especifica la documentación el alcance exacto del Modo Demostración aislado en el Panel Administrativo para pedidos (existencia de pedidos de muestra, simulación local de confirmaciones/cancelaciones con efecto visual en inventario de demostración y cero mutación real)? [Completeness, Consistency, Spec §Edge Cases, §FR-014, Constitución §Arquitectura] [Ref: Spec Edge Cases y FR-014 - Especifican pedidos semilla en todos los estados, simulación local coherente sobre el inventario de demostración y cero mutación o escritura real]

## Extensibilidad de Pagos, Medibilidad y Validación de Supuestos

- [x] CHK035 ¿Están acotados los atributos de pago desacoplados (`OrderPaymentInfo`) de modo que preparen la evolución hacia pasarelas futuras sin introducir flujos, pantallas o abstracciones especulativas excluidas del alcance actual? [Clarity, Boundary, Spec §Alcance y Exclusiones, §FR-013, Constitución §III] [Ref: Spec Alcance y Exclusiones Iniciales, US5, FR-013 y Key Entities - Acotan los cuatro atributos de pago desacoplados excluyendo flujos o cobros en línea reales en esta fase]
- [x] CHK036 ¿Son objetivamente verificables y agnósticos de implementación todos los criterios de éxito (`SC-001` a `SC-008`), e incluyen condiciones base claras para evaluar los tiempos objetivo (`< 60 segundos` en checkout y `< 30 segundos` en gestión administrativa)? [Measurability, Acceptance Criteria, Spec §SC-001..SC-008] [Ref: Spec SC-001..SC-008 - Definen métricas agnósticas verificables con condiciones base explícitas de hasta 3 variantes en SC-001 y al menos 500 órdenes registradas en SC-007]
- [x] CHK037 ¿Expresan los requisitos con precisión matemática los invariantes de dominio que deberán sostenerse ante entradas extremas y concurrencia hostil (no negatividad de existencias, conservación exacta de unidades entre confirmación y cancelación, y aritmética entera exacta en COP)? [Coverage, Non-Functional, Spec §SC-003..SC-005, Constitución §II, §QG-7] [Ref: Spec FR-003, FR-010, FR-011, SC-003 y SC-005 - Expresan aritmética entera exacta en COP, existencias >= 0 y conservación neta confirmación + cancelación = 0 bajo entradas extremas y concurrencia]
- [x] CHK038 ¿Guardan total coherencia los supuestos `A-001` a `A-006` con la sección de exclusiones iniciales (envíos, cuentas de clientes, mensajería bidireccional automatizada y sincronización multidispositivo en tiempo real)? [Assumption, Consistency, Spec §Alcance y Exclusiones, §Assumptions] [Ref: Spec Alcance y Exclusiones Iniciales y Assumptions A-001..A-006 - Los seis supuestos son plenamente consistentes con las cuatro exclusiones iniciales declaradas]

## Notes

- Mark items `[x]` only after review confirms the requirement-quality criterion is satisfied
- Leave items unchecked when they still require clarification, correction, or reviewer evaluation
- `/speckit-implement` reads checklist checkbox state as a gate and must not modify markers
- `checklists/requirements.md` has a separate built-in lifecycle maintained by `/speckit-specify` and `/speckit-clarify`
- Add comments or findings inline
- Link to relevant resources or documentation
- Items are numbered sequentially for easy reference

## Hallazgos de Auditoría - 2026-11-24T22:12:31

### Bloqueantes

- **CHK013** (`Bloqueante`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Requirements > Functional Requirements (FR-007)` y `Key Entities (Order)`.
  - **Razón**: `FR-007` habilita la transición `Confirmado → Pagado` y declara únicamente a `Completado` y `Cancelado` como estados finales, pero omite definir qué transiciones son válidas o inválidas desde `Pagado`, dejando un estado colgado en la máquina de estados.
  - **Acción correctiva**: Reformular `FR-007` añadiendo: *"desde **Pagado** el pedido puede transicionar únicamente a **Completado** (entregado) o a **Cancelado**; cualquier transición regresiva hacia **Pendiente** o **Confirmado** DEBE rechazarse"*.

- **CHK019** (`Bloqueante`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Requirements > Functional Requirements (FR-009, FR-010)` y `User Story 4 (Escenario 3)`.
  - **Razón**: `FR-009` define la cancelación solo desde `Pendiente` y desde `Confirmado`, omitiendo el efecto sobre el inventario cuando se cancela un pedido en estado `Pagado` (cuyas unidades ya fueron descontadas al confirmarse), lo que causaría pérdida contable de stock o bloqueo operativo.
  - **Acción correctiva**: Reformular `FR-009` y `FR-010`: *"Al cancelar un pedido que se encontraba en estado **Confirmado** o **Pagado**, el sistema DEBE transicionar de forma atómica a **Cancelado**, restituir exactamente las unidades descontadas de cada variante y registrar el asiento inverso de entrada por cancelación de carrito"*.

- **CHK024** (`Bloqueante`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Requirements > Functional Requirements (FR-004)` y `Success Criteria`.
  - **Razón**: El checkout público no exige autenticación y `spec.md` guarda silencio absoluto sobre limitación de frecuencia y controles anti-abuso, permitiendo inundar la bandeja administrativa con pedidos `Pendiente` automatizados.
  - **Acción correctiva**: Añadir un nuevo requisito `FR-015`: *"El registro público de pedidos pendientes DEBE aplicar limitación de frecuencia por dirección de origen verificada (máximo 5 pedidos por minuto por origen real, ignorando encabezados de reenvío no confiables) y protección anti-automatización transparente, rechazando excesos sin persistir órdenes"*.

- **CHK002** (`Bloqueante`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Requirements > Functional Requirements (FR-001, FR-003)` y `Edge Cases`.
  - **Razón**: Solo se especifica el mínimo de `1 unidad por línea`, sin tope máximo de unidades por línea ni cantidad máxima de líneas distintas por carrito/pedido, exponiendo a desbordamientos numéricos, mensajes de WhatsApp truncados y cargas abusivas.
  - **Acción correctiva**: Reformular `FR-001` y `FR-003` fijando cotas explícitas: *"cada línea del carrito admite únicamente cantidades enteras entre 1 y 20 unidades y un máximo de 30 variantes distintas por carrito/pedido, rechazando excesos tanto en la interfaz como en la validación del checkout"*.

- **CHK003** (`Bloqueante`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `User Story 1`, `Functional Requirements (FR-001, FR-003)`.
  - **Razón**: `FR-001` no aclara si el incremento de cantidad en el carrito aplica tope inmediato o validación diferida, y `FR-003` solo valida *"al menos 1 unidad disponible"* en vez de validar que las existencias cubran la cantidad solicitada por línea (`disponibles >= cantidad_solicitada`).
  - **Acción correctiva**: Reformular `FR-001` y `FR-003`: *"El incremento en el carrito se acota únicamente al límite máximo por línea sin consultar ni revelar existencias exactas; al ejecutar el checkout (`FR-003`), el servidor DEBE verificar que cada variante publicada posea existencias disponibles mayores o iguales a la cantidad solicitada en la línea (sin reservarlas), bloqueando el registro e identificando las líneas que excedan la disponibilidad actual"*.

- **CHK004** (`Bloqueante`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Requirements > Alcance y Exclusiones Iniciales` y `Functional Requirements (FR-001)`.
  - **Razón**: No se define cómo interactúa la acción "Agregar al carrito" en las fichas de producto con el botón preexistente de compra asistida directa por WhatsApp, impidiendo diseñar la ficha de prenda sin adivinar si se reemplaza, unifica o coexiste.
  - **Acción correctiva**: Añadir en `FR-001`: *"En las fichas de producto del catálogo, la acción principal pasa a ser 'Agregar al carrito' para la variante seleccionada, conservando opcionalmente un enlace secundario de consulta asistida directa por WhatsApp sin crear pedido pendiente"*.

- **CHK008** (`Bloqueante`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `User Story 2 (Escenario 3)` y `Functional Requirements (FR-003, FR-004)`.
  - **Razón**: `US2 Escenario 3` ordena registrar el pedido con el nuevo precio oficial inmediatamente sin distinguir entre manipulación del cliente y un cambio legítimo de precio en el catálogo ocurrido durante la navegación, omitiendo si debe informarse y requerir confirmación del comprador antes de crear el pedido.
  - **Acción correctiva**: Reformular `US2 Escenario 3` y `FR-003`: *"El servidor ignora siempre los precios enviados por el cliente; si el precio oficial vigente difiere del importe mostrado en el carrito del visitante, el sistema detiene la creación automática, actualiza los precios visibles en el carrito, informa el cambio de importe y exige confirmación explícita del comprador antes de registrar el pedido pendiente"*.

- **CHK009** (`Bloqueante`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Functional Requirements (FR-004)` y `Key Entities (Order)`.
  - **Razón**: `FR-004` solo exige una referencia *"única no secuencial"*, sin especificar formato, longitud, legibilidad en chat ni entropía/no predictibilidad para impedir enumeración o suplantación de pedidos en WhatsApp.
  - **Acción correctiva**: Precisar en `FR-004`: *"identificado públicamente mediante un identificador opaco no predecible y un código corto legible para chat con formato `ZVN-XXXXXXXX` (alfanumérico en mayúsculas sin caracteres ambiguos `0/O/1/I`, generado con entropía criptográfica, longitud total 12 caracteres)"*.

- **CHK014** (`Bloqueante`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `User Story 5` y `Functional Requirements (FR-007, FR-013)`.
  - **Razón**: No existen reglas de consistencia entre el estado operativo `Pagado` del pedido (`FR-007`) y el estado del pago (`Pendiente`, `Pagado`, `Fallido`) en `OrderPaymentInfo` (`FR-013`), permitiendo estados contradictorios en almacenamiento y panel.
  - **Acción correctiva**: Añadir en `FR-013`: *"El pedido solo puede adoptar estado operativo **Pagado** cuando `estado del pago` sea **Pagado** y exista fecha/hora de pago acreditado (`paid_at`); si `estado del pago` es **Pendiente** o **Fallido**, se rechaza transicionar el pedido a **Pagado**"*.

- **CHK021** (`Bloqueante`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `User Story 3 (Escenario 3)`, `User Story 4 (Escenario 4)` y `Functional Requirements (FR-007, FR-011)`.
  - **Razón**: Contradicción directa entre `FR-011` (exige cambios de estado idempotentes) y `FR-007` / `US4 Escenario 4` (exigen rechazar cualquier transición repetida sobre estados finales), además de mezclar reintentos idempotentes con conflictos reales de versión/estado incompatible.
  - **Acción correctiva**: Reformular `FR-007` y `FR-011`: *"Una solicitud repetida hacia el mismo estado ya vigente con versión coincidente o clave idempotente retorna éxito sin duplicar movimientos ni auditoría; en cambio, si la versión esperada no coincide o el pedido se encuentra en un estado incompatible con la transición solicitada (p. ej., confirmar un pedido **Cancelado**), la operación DEBE rechazarse por conflicto"*.

- **CHK022** (`Bloqueante`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Functional Requirements (FR-008, FR-009, FR-011)`.
  - **Razón**: No se especifica la preservación inalterada del número de `versión` tras un fallo en confirmación, ni se exige reversión atómica integral (cero reintegros parciales y cero movimientos huérfanos) ante fallos durante la cancelación de pedidos multilínea.
  - **Acción correctiva**: Ampliar `FR-008`, `FR-009` y `FR-011`: *"Cualquier fallo al confirmar o cancelar un pedido multilínea DEBE revertir atómicamente toda la transacción, garantizando cero cambios parciales de existencias, cero asientos de inventario o auditoría huérfanos y conservación exacta del estado y número de versión previos del pedido"*.

- **CHK023** (`Bloqueante`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Functional Requirements (FR-010)` y `Key Entities (OrderInventoryMovement)`.
  - **Razón**: `spec.md` depende implícitamente del libro de movimientos existente sin explicitar los motivos exactos, la longitud máxima de referencia ni la longitud de nota requeridos para compatibilidad de integridad.
  - **Acción correctiva**: Reformular `FR-010`: *"Los asientos de inventario DEBEN registrar motivo explícito de salida por confirmación (`cart_confirm`, delta negativo) y de entrada por cancelación (`cart_cancel`, delta positivo), referencia del pedido de 1 a 120 caracteres y nota descriptiva de 1 a 500 caracteres"*.

- **CHK025** (`Bloqueante`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Functional Requirements (FR-001, FR-002, FR-004)`.
  - **Razón**: `FR-004` solo prohíbe exponer IDs numéricos internos del pedido, dejando sin explicitar en `spec.md` (sin depender de la Constitución) la prohibición de exponer IDs numéricos internos de producto, variante o movimiento y los conteos exactos de inventario en el carrito, confirmación y enlace de WhatsApp.
  - **Acción correctiva**: Incorporar en `FR-001` y `FR-004`: *"Queda prohibido exponer en el carrito, almacenamiento local, respuestas públicas o enlace de WhatsApp cualquier identificador numérico interno (de producto, variante, pedido o movimiento) así como el número exacto de unidades disponibles en inventario"*.

- **CHK026** (`Bloqueante`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Functional Requirements (FR-006)` y `Assumptions (A-004)`.
  - **Razón**: `A-004` contempla registrar datos personales de contacto y entrega del comprador en las notas del pedido, pero `spec.md` omite por completo los requisitos de privacidad, acceso, retención y derecho de supresión/anonimización conforme a la Ley 1581 de 2012.
  - **Acción correctiva**: Añadir un nuevo requisito `FR-016`: *"Cualquier dato personal consignado en las notas operativas de un pedido se rige por la Ley 1581 de 2012: su lectura se restringe a operadores autenticados, queda excluido de vistas públicas y logs, y DEBE soportar redacción/anonimización ante solicitudes de Habeas Data preservando los totales e historial contable del pedido"*.

- **CHK027** (`Bloqueante`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Functional Requirements (FR-002, FR-006)` y `Edge Cases`.
  - **Razón**: `spec.md` no define requisitos de validación estricta de estructura, rechazo de propiedades reservadas/contaminación de datos ni escape determinista contra inyección de código/marcado malicioso al leer el carrito local ni al mostrar notas y referencias en el Panel Administrativo.
  - **Acción correctiva**: Añadir en `FR-002` y `FR-006`: *"Al hidratar el carrito local y al procesar o presentar referencias y notas operativas en el Panel Administrativo, el sistema DEBE validar un esquema estricto de campos permitidos (rechazando claves desconocidas o reservadas) y renderizar todo contenido textual como texto literal escapado, neutralizando cualquier inyección de marcado o scripts"* .

- **CHK029** (`Bloqueante`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Functional Requirements (FR-012)` y `Key Entities (OrderAuditEntry)`.
  - **Razón**: `FR-012` exige auditar la creación del pedido pero solo especifica el actor para acciones administrativas, dejando indefinido el identificador de origen/actor en creaciones públicas de invitados, y contradice a `OrderAuditEntry` (que omite el evento de creación).
  - **Acción correctiva**: Reformular `FR-012` y `OrderAuditEntry`: *"Toda creación pública de pedido DEBE generar un asiento inmutable de auditoría con origen explícito `public:checkout`, marca temporal y valores iniciales; toda transición de estado o edición administrativa DEBE registrar la identidad autenticada del operador, marca temporal, pedido afectado y valores previos y nuevos"*.

### Recomendados

- **CHK005** (`Recomendado`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Functional Requirements (FR-002)`.
  - **Razón**: No se especifica cómo se sincroniza el carrito cuando el visitante mantiene varias pestañas abiertas en el mismo navegador, pudiendo causar sobrescrituras silenciosas de líneas.
  - **Acción correctiva**: Ampliar `FR-002`: *"Los cambios realizados sobre el carrito en una pestaña DEBEN reflejarse automáticamente en las demás pestañas abiertas del mismo navegador sin recargar la página"*.

- **CHK006** (`Recomendado`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Alcance y Exclusiones Iniciales`, `FR-002` y `Assumptions (A-001)`.
  - **Razón**: `FR-002` menciona compatibilidad para sincronizar el carrito con cuentas futuras mientras `A-001` limita esa reserva al modelo de pedidos, sin aclarar que la fusión de carritos al iniciar sesión queda fuera de esta fase.
  - **Acción correctiva**: Precisar en `Alcance y Exclusiones Iniciales` y `FR-002`: *"En esta entrega la preparación para cuentas futuras se limita a conservar un identificador opcional de comprador nulo en el pedido; la persistencia remota de carritos por cuenta y las reglas de fusión al iniciar sesión quedan fuera de alcance"*.

- **CHK007** (`Recomendado`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Functional Requirements (FR-004)` y `SC-003`.
  - **Razón**: No se detalla el orden invariante de los bloques del mensaje de WhatsApp, el formato numérico/monetario exacto en COP ni la longitud máxima del enlace codificado para prevenir truncamiento móvil.
  - **Acción correctiva**: Añadir en `FR-004`: *"El mensaje prellenado DEBE seguir el orden: saludo institucional, referencia del pedido, lista numerada (`cantidad x prenda - color / talla — $subtotal COP`) y `Total: $total COP` con separador de miles sin decimales, garantizando una longitud total del enlace codificado no mayor a 2.000 caracteres"*.

- **CHK010** (`Recomendado`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Functional Requirements (FR-004)` y `Assumptions (A-002)`.
  - **Razón**: `A-002` menciona entre paréntesis un respaldo institucional del teléfono de WhatsApp, pero `FR-004` no especifica qué ocurre si la configuración de Contacto no está disponible temporalmente.
  - **Acción correctiva**: Explicitar en `FR-004`: *"El enlace DEBE utilizar el número oficial publicado en Contacto y, ante indisponibilidad temporal de dicha configuración, emplear automáticamente el número institucional de respaldo de la plataforma sin interrumpir el checkout"*.

- **CHK011** (`Recomendado`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Functional Requirements (FR-004)` y `Edge Cases`.
  - **Razón**: `Edge Cases` enuncia que se evitan pedidos duplicados por doble pulsación en checkout, pero `FR-004` no define criterios verificables de deduplicación.
  - **Acción correctiva**: Añadir en `FR-004`: *"Mientras una solicitud de checkout esté en curso, la acción de envío DEBE bloquearse en la interfaz e incluir una clave única de intento de checkout para que reintentos idénticos dentro de una ventana de 60 segundos retornen el mismo pedido pendiente sin duplicarlo"*.

- **CHK012** (`Recomendado`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `User Story 2 (Escenario 2)` y `Functional Requirements (FR-004)`.
  - **Razón**: Tras vaciar el carrito activo en el checkout, no se especifica cómo recupera el comprador la referencia de su último pedido y el enlace de WhatsApp si recarga accidentalmente la página.
  - **Acción correctiva**: Ampliar `FR-004`: *"El resumen del último pedido generado (referencia pública y enlace de WhatsApp) DEBE conservarse temporalmente en la sesión local del navegador del visitante para permanecer visible si recarga la vista de confirmación, hasta que inicie un nuevo carrito"*.

- **CHK015** (`Recomendado`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Functional Requirements (FR-005, FR-007)`.
  - **Razón**: No se define si los pedidos abandonados en estado `Pendiente` caducan tras cierto plazo o permanecen indefinidamente hasta cancelación manual.
  - **Acción correctiva**: Precisar en `FR-007`: *"Los pedidos en estado **Pendiente** no expiran automáticamente en esta fase; permanecen en dicho estado hasta confirmación o cancelación explícita por un operador administrativo"*.

- **CHK016** (`Recomendado`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Functional Requirements` y `Key Entities (OrderItem)`.
  - **Razón**: La inmutabilidad de `OrderItem` solo aparece descrita en `Key Entities` sin requisito funcional normativo ni aclaración explícita de que congela texto de color y talla frente a ediciones o bajas posteriores en el catálogo.
  - **Acción correctiva**: Añadir en `FR-004`: *"Al crear el pedido, cada línea (`OrderItem`) DEBE almacenar como instantánea inmutable la denominación de la prenda, nombre de color, etiqueta de talla, cantidad y precio unitario vigente, permaneciendo inalterable ante cambios posteriores de nombre, precio o estado de publicación en el catálogo"*.

- **CHK017** (`Recomendado`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Functional Requirements (FR-006)` y `Key Entities (Order)`.
  - **Razón**: No se especifican la longitud máxima de las notas operativas, si son opcionales también al cancelar un pedido ni si admiten edición en estados finales.
  - **Acción correctiva**: Precisar en `FR-006`: *"Las notas operativas del pedido son opcionales en todas las transiciones (incluida la cancelación), admiten hasta 1.000 caracteres de texto plano y pueden actualizarse de forma auditada por el operador incluso en pedidos cerrados"*.

- **CHK020** (`Recomendado`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `User Story 3 (Escenario 2)` y `Functional Requirements (FR-008)`.
  - **Razón**: `FR-008` usa el singular *"la variante afectada"* y no exige detallar todas las líneas deficitarias ni comparar cantidad solicitada contra disponible en pedidos multilínea.
  - **Acción correctiva**: Reformular `FR-008`: *"informar conflicto por existencias insuficientes listando todas las variantes deficitarias del pedido junto con su cantidad solicitada y las unidades disponibles actuales para el operador"*.

- **CHK030** (`Recomendado`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Functional Requirements (FR-006)`.
  - **Razón**: `FR-006` indica *"ordenados por fecha"* sin precisar dirección (descendente) y omite criterios de paginación o tamaño de página para volúmenes crecientes.
  - **Acción correctiva**: Reformular `FR-006`: *"listar pedidos ordenados de forma predeterminada por fecha de creación descendente (más recientes primero), con paginación configurable (p. ej., 20 pedidos por página), filtrado por estado y búsqueda exacta o parcial por referencia pública"*.

- **CHK031** (`Recomendado`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Functional Requirements (FR-014)`.
  - **Razón**: `FR-014` exige los cuatro estados visuales de forma global sin detallar su comportamiento por superficie (carrito, checkout, listado, detalle) ni la preservación de entradas ante error.
  - **Acción correctiva**: Desglosar en `FR-014`: *"Cada superficie (carrito, checkout, listado de pedidos y detalle de pedido) DEBE presentar estado de carga durante operaciones pendientes, confirmación clara de éxito, estado vacío contextual (carrito sin artículos, listado sin coincidencias o pedido inexistente) y mensajes de error accionables que preserven intactos los filtros, selección del carrito o notas ingresadas"*.

- **CHK032** (`Recomendado`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Functional Requirements (FR-014)` y `SC-008`.
  - **Razón**: `spec.md` omite explícitamente el atrapamiento y retorno del foco de teclado en paneles desplegables/modales del carrito (incluido cierre con tecla `Escape`) y el respeto a la preferencia del usuario de reducción de movimiento.
  - **Acción correctiva**: Ampliar `FR-014` y `SC-008`: *"Los paneles desplegables o modales del carrito y de confirmación administrativa DEBEN atrapar el foco de teclado mientras estén abiertos, cerrarse con `Escape` restaurando el foco al control invocador y respetar la preferencia del sistema de reducción de movimiento"*.

- **CHK033** (`Recomendado`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Edge Cases` y `Functional Requirements (FR-002, FR-004)`.
  - **Razón**: No se define la recuperación automática ante datos locales del carrito corruptos o de versión obsoleta, ni se explicita que un fallo de red o indisponibilidad durante el checkout conserva íntegro el carrito sin vaciarlo.
  - **Acción correctiva**: Añadir en `FR-002` y `FR-004`: *"Si el almacenamiento local del carrito contiene datos corruptos o incompatibles, el sistema reinicia el carrito de forma limpia notificando discretamente al visitante; si ocurre un fallo de comunicación durante el checkout, el carrito NO se vacía y conserva íntegra la selección para reintentar"*.

- **CHK034** (`Recomendado`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Edge Cases` y `Functional Requirements (FR-014)`.
  - **Razón**: `Edge Cases` menciona pedidos de ejemplo en Modo Demostración sin precisar si confirmar o cancelar pedidos simulados refleja también el descuento y reintegro sobre el inventario simulado de demostración ni la ausencia total de peticiones de red hacia servicios productivos.
  - **Acción correctiva**: Precisar en `FR-014`: *"En Modo Demostración, el módulo de pedidos precarga órdenes de muestra en distintos estados, simula localmente confirmaciones y cancelaciones actualizando en coherencia las existencias del inventario de demostración y opera con cero tráfico de escritura hacia datos reales"*.

- **CHK036** (`Recomendado`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Success Criteria (SC-001, SC-007)`.
  - **Razón**: Los umbrales `< 60 segundos` (`SC-001`) y `< 30 segundos` (`SC-007`) carecen de condiciones base de referencia (cantidad de prendas de prueba, volumen del listado y punto de partida de la medición).
  - **Acción correctiva**: Precisar en `SC-001` (*"para una selección de hasta 3 variantes desde el catálogo en condiciones normales de navegación"*) y en `SC-007` (*"partiendo de la vista de pedidos con al menos 500 órdenes registradas al buscar por referencia exacta"*).

- **CHK037** (`Recomendado`)
  - **Ubicación a corregir**: `specs/035-shopping-cart-orders/spec.md` — `Functional Requirements (FR-003, FR-008, FR-009)` y `Success Criteria (SC-003, SC-005)`.
  - **Razón**: La aritmética entera en COP aparece únicamente como supuesto (`A-003`) y no como invariante normativo junto con las igualdades exactas de subtotal/total y conservación de existencias bajo entradas extremas.
  - **Acción correctiva**: Incorporar en `FR-003` y `SC-005`: *"Todos los precios, subtotales (`cantidad * precio_unitario`) y totales (`suma exacta de subtotales`) DEBEN calcularse en enteros no negativos en COP sin punto flotante, manteniendo invariantes estrictos de `existencias >= 0` y suma nula de existencias tras confirmar y cancelar un mismo pedido bajo concurrencia y entradas límite"*.

