# Feature Specification: Auditoría Integral de Arquitectura e Inmutabilidad

**Feature Branch**: `013-audit-immutability-architecture`

**Created**: 2026-10-30

**Status**: Draft

**Input**: User description: "/speckit-specify Quiero que realices un proceso de **ingeniería inversa integral** sobre todo el proyecto, con un nivel **Senior Experto de Élite**, enfocado en evaluar la arquitectura, la calidad del código y el cumplimiento de los principios fundamentales de diseño y desarrollo de software. El objetivo es determinar si el proyecto implementa correctamente los **principios de inmutabilidad (Immutability)** y si estos se aplican de manera consistente en los diferentes componentes de la arquitectura. 1. Auditoría del principio de inmutabilidad... 2. Evaluación por capas arquitectónicas... 3. Relación con otros principios de diseño... 4. Hallazgos y deuda técnica... 5. Recomendaciones y plan de mejora... 6. Resultado esperado..."

## Clarifications

### Session 2026-10-30

- Q: ¿Cómo se cuantifica el alcance y denominador para el 100% de cobertura de módulos auditables (CHK016)? → A: Se define un inventario formal de 30 módulos divididos en persistencia, backend núcleo/servicios/routers y frontend núcleo/controladores en Key Entities y SC-001.
- Q: ¿Cómo debe auditarse la atomicidad transaccional ante fallos diferidos y rollbacks parciales (CHK022)? → A: Se exige en FR-002 y User Story 1 verificar atomicidad estricta y mapeo a HTTP 422 sin estados parciales ante fallos de restricciones DEFERRABLE INITIALLY DEFERRED al COMMIT.
- Q: ¿Cómo se resuelve la colisión entre inmutabilidad de registros y supresión por Ley 1581 (CHK025)? → A: Se incorpora FR-013 estipulando anonimización irreversible de datos personales preservando intacto el log contable y probatorio de consentimiento.
- Q: ¿Cuándo es obligatorio el uso de modelos congelados en Pydantic frente a DTOs estándar (CHK008)? → A: Se especifica en FR-003 la obligatoriedad de `frozen=True` para Value Objects, entidades de solo lectura, configuraciones globales y contextos de seguridad.
- Q: ¿Qué criterios objetivos demuestran la pureza de funciones en backend (CHK019)? → A: Se formaliza en User Story 2 y SC-002 la certificación de no mutación de variables globales, ausencia de I/O no inyectado y no modificación in-place de parámetros.
- Q: ¿Qué salvaguardas aplican a tareas en segundo plano, pools de conexión y restricciones de persistencia (CHK003, CHK007, CHK009, CHK012)? → A: En FR-001 se referencia el Principio I de la Constitución y restricciones SQL explícitas de bloqueo/revocación; en FR-005 se define aislamiento para BackgroundTasks y umbrales numéricos de pools.
- Q: ¿Cómo se gestionan la concurrencia en UI, cuotas de almacenamiento y fronteras externas (CHK023, CHK026, CHK027, CHK028-032)? → A: En User Story 3 se añade escenario de concurrencia UI; en FR-008 y Edge Cases la gestión de cuota en sessionStorage; en FR-009/FR-012 métricas SOLID y patrón Adapter para librerías mutables; en Assumptions la ejecución de pruebas en modo lectura y aislamiento de SaaS externos.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Diagnóstico de Inmutabilidad en Persistencia y Trazabilidad Histórica (Priority: P1)

Como Arquitecto de Software y Auditor de Calidad Técnica, quiero inspeccionar el motor de base de datos, el esquema relacional, los mecanismos transaccionales y las migraciones para determinar si los registros históricos, saldos críticos y pistas de auditoría están formalmente protegidos contra mutaciones indebidas y condiciones de carrera.

**Why this priority**: La persistencia de datos es el último bastión de veracidad del sistema. Si la base de datos permite mutaciones destructivas en el libro mayor o en los datos históricos, ninguna garantía en capas superiores podrá revertir la pérdida de integridad o el fraude.

**Independent Test**: Puede validarse de manera independiente ejecutando inspección estática y dinámica de las definiciones de tablas, restricciones `CHECK`, disparadores de inmutabilidad (`tg_immutable_columns`), esquemas de auditoría y políticas de aislamiento en las transacciones, confirmando si el motor rechaza alteraciones destructivas de forma autónoma.

**Acceptance Scenarios**:

1. **Given** las tablas de inventario y trazabilidad contable, **When** se analiza el flujo de actualización de existencias, **Then** se verifica que las existencias no permitan `UPDATE` directo y dependan exclusivamente de registros de movimiento inmutables (*append-only* protegidos por triggers o revocación de privilegios `UPDATE/DELETE`).
2. **Given** registros de auditoría y columnas de identificación única (SKUs, UUIDs, marcas de tiempo, autoría), **When** se evalúan las reglas del motor, **Then** se constata la presencia de triggers o restricciones que impidan su alteración retroactiva tras la inserción inicial.
3. **Given** operaciones transaccionales concurrentes, **When** se analizan las políticas de conexión y niveles de aislamiento, **Then** se documenta la resistencia contra lecturas sucias, actualizaciones perdidas y colisiones de estado.
4. **Given** transacciones complejas de escritura con restricciones diferidas (`DEFERRABLE INITIALLY DEFERRED`), **When** se produce una violación de integridad o validación de reglas al momento del `COMMIT`, **Then** se verifica que el sistema capture la excepción, ejecute un rollback atómico completo (evitando estados o registros parciales huérfanos) y mapee el error a una respuesta HTTP 422 controlada.

---

### User Story 2 - Evaluación de Inmutabilidad, Pureza y Estado en Backend y APIs (Priority: P2)

Como Ingeniero Senior de Backend, quiero auditar los enrutadores, esquemas de transferencia, servicios de aplicación y funciones de negocio para identificar si los objetos en memoria se tratan como inmutables, si existen efectos secundarios no controlados y si los contratos de la API previenen la contaminación de datos.

**Why this priority**: La capa de servicios orquesta las reglas de negocio. Mutaciones accidentales de objetos compartidos en memoria, paso de argumentos por referencia modificados *in-place*, o diccionarios mutables compartidos entre solicitudes concurrentes producen anomalías no reproducibles y brechas de consistencia.

**Independent Test**: Puede auditarse de forma independiente revisando el flujo de datos desde la recepción del payload en los esquemas de entrada, pasando por los servicios y transformadores, hasta la serialización de salida, comprobando la inmutabilidad de los modelos y la ausencia de modificaciones en los parámetros de entrada.

**Acceptance Scenarios**:

1. **Given** esquemas de datos y entidades de dominio en el backend, **When** una función recibe un objeto o estructura para procesar una regla de negocio, **Then** se valida objetivamente su pureza funcional certificando que: (a) no muta variables globales o de módulo, (b) no ejecuta operaciones de I/O sin inyección explícita de dependencias, (c) no modifica *in-place* las referencias de colecciones, diccionarios o entidades recibidas como parámetros, y (d) retorna una nueva estructura o copia profunda derivada.
2. **Given** servicios y dependencias compartidas (como clientes de base de datos o utilidades de seguridad), **When** se atienden solicitudes concurrentes en el servidor, **Then** se verifica que ningún estado interno mutable se comparta entre hilos o corrutinas sin sincronización o inmutabilidad garantizada.
3. **Given** contratos de API públicos y administrativos, **When** se examina la serialización y validación, **Then** se comprueba que los esquemas prohíban campos no autorizados y garanticen tipos de datos estrictos e inmutables al responder al cliente.

---

### User Story 3 - Análisis de Reactividad, Estado y Flujos en Frontend (Priority: P3)

Como Desarrollador Frontend y Evaluador de Experiencia de Usuario, quiero auditar la arquitectura de cliente, los controladores de interfaz, los módulos de almacenamiento local/sesión y los componentes interactivos para evaluar cómo se actualiza el estado y asegurar que no ocurran efectos secundarios que corrompan la interfaz.

**Why this priority**: En el panel interactivo, el manejo de estados mutables sin clonación o sin funciones puras conduce a estados inconsistentes entre vistas, componentes desincronizados y comportamientos erráticos ante reintentos o navegación.

**Independent Test**: Puede evaluarse analizando los controladores de tablas, almacenamiento en memoria/sesión del modo demostración y suscripciones a eventos, verificando si las transformaciones de listas y entidades aplican principios inmutables (como mapeos no destructivos) en lugar de mutaciones directas.

**Acceptance Scenarios**:

1. **Given** colecciones de datos presentadas en tablas y formularios de la interfaz, **When** el usuario filtra, ordena o actualiza un elemento, **Then** el controlador genera una nueva copia del estado sin mutar directamente el arreglo original de datos en memoria.
2. **Given** el subsistema de almacenamiento de demostración (`demo-storage`), **When** se simulan operaciones de creación, edición o borrado, **Then** se verifica que los datos en almacenamiento no se corrompan mediante referencias cruzadas compartidas en memoria.
3. **Given** eventos de interfaz asíncronos y respuestas de red, **When** se procesan estados de carga, error o éxito, **Then** se constata que las transiciones de estado sean predecibles, atómicas y libres de mutaciones intermedias huérfanas.
4. **Given** eventos de interfaz concurrentes desencadenados por el usuario (ej. paginación rápida o cambio de filtros mientras se edita un registro en tabla o se procesa un modal), **When** se resuelven las promesas asíncronas, **Then** el controlador descarta resultados obsoletos (*race condition cancellation*), mantiene la inmutabilidad de la vista activa y previene la mezcla de estados o sobreescritura accidental de datos.

---

### User Story 4 - Síntesis Arquitectónica, Deuda Técnica y Hoja de Ruta de Remediación (Priority: P4)

Como Director de Tecnología (CTO) y Equipo de Ingeniería, quiero recibir un informe ejecutivo y técnico exhaustivo que sintetice los hallazgos categorizados por criticidad, su impacto en principios SOLID, y un plan de remediación pragmático y priorizado por capas.

**Why this priority**: Un diagnóstico sin categorización de impacto ni plan accionable no aporta valor de negocio. Es indispensable diferenciar entre inmutabilidad indispensable (registros contables, auditoría) e inmutabilidad innecesaria o costosa, proporcionando directrices claras de ingeniería.

**Independent Test**: Se evalúa revisando la matriz de riesgos, las evidencias referenciadas a archivos reales y líneas de código, la correlación con los principios SOLID y la viabilidad técnica del plan de remediación propuesto.

**Acceptance Scenarios**:

1. **Given** el inventario completo de hallazgos en persistencia, backend y frontend, **When** se compilan en el informe, **Then** cada hallazgo se clasifica formalmente por criticidad (Crítica, Alta, Media, Baja) acompañado de su evidencia y archivo fuente correspondiente.
2. **Given** los principios de diseño de software (SOLID, separación de responsabilidades, bajo acoplamiento), **When** se evalúa el código analizado, **Then** se explicita cómo la presencia o ausencia de inmutabilidad afecta la cohesión, la testeabilidad y la mantenibilidad de cada subsistema.
3. **Given** las desviaciones encontradas, **When** se formula el plan de mejora, **Then** se establece un orden de priorización técnico realista distinguiendo inmutabilidad en memoria, estado reactivo, trazabilidad histórica y consistencia transaccional.

---

### Edge Cases

- ¿Cómo se evalúan estructuras donde la inmutabilidad estricta en memoria comprometería el rendimiento o la gestión de memoria (por ejemplo, procesamiento de flujos binarios de imágenes o buffers de subida a Cloudinary)?
- ¿Cómo interactúa el principio de inmutabilidad histórica con las exigencias regulatorias de supresión de datos personales (Habeas Data / Ley 1581 de 2012) donde ciertos campos deben anonimizarse?
- ¿Cómo se audita la inmutabilidad en módulos de demostración en cliente (`demo-storage`) que deben simular persistencia mutable sobre un motor en memoria volátil (`sessionStorage`), y cómo se maneja el riesgo de desbordamiento de cuota de memoria (`QuotaExceededError`)?
- ¿Qué consideraciones aplican cuando una biblioteca o SDK de terceros exige objetos mutables para su funcionamiento interno?

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema de auditoría DEBE evaluar la capa de persistencia en PostgreSQL en estricta concordancia con el **Principio I de la Constitución de ZAVEN** (Integridad y Autoridad del Motor de Base de Datos), comprobando la presencia de tablas de tipo libro mayor (*append-only* protegidas mediante revocación explícita de privilegios `UPDATE` y `DELETE` o triggers de bloqueo `BEFORE UPDATE OR DELETE`), triggers de inmutabilidad en columnas clave (`tg_immutable_columns()`) y restricciones `CHECK` que prohíban la modificación de saldos o identificadores históricos (SKUs, UUIDs, marcas de tiempo).
- **FR-002**: El sistema de auditoría DEBE evaluar los mecanismos de control de concurrencia y transaccionalidad, verificando el aislamiento de transacciones de lectura (`REPEATABLE READ, READ ONLY`) frente a transacciones de escritura administrativas, el uso adecuado de bloqueos pesimistas de fila (`FOR UPDATE`), la atomicidad en transacciones compuestas, el manejo de excepciones y la ausencia de rollbacks parciales silenciosos ante fallos de restricciones diferidas al `COMMIT` (`DEFERRABLE INITIALLY DEFERRED`).
- **FR-003**: El sistema de auditoría DEBE verificar si los modelos y esquemas de entrada/salida en el backend (FastAPI / Pydantic v2) implementan protecciones contra mutabilidad accidental, estableciendo como regla arquitectónica obligatoria el uso de modelos congelados (`model_config = ConfigDict(frozen=True, extra="forbid")`) para: (1) entidades de dominio de solo lectura y Value Objects, (2) estructuras de configuración global, y (3) contextos de auditoría/seguridad, permitiendo modelos mutables estándar únicamente como DTOs transitorios de validación de entrada con `extra="forbid"` y `str_strip_whitespace=True`.
- **FR-004**: El sistema de auditoría DEBE inspeccionar las funciones de servicios de negocio en el backend para identificar si operan como funciones puras o si mutan colecciones, diccionarios o entidades recibidas como parámetros por referencia.
- **FR-005**: El sistema de auditoría DEBE analizar el ciclo de vida de los objetos compartidos a nivel de aplicación (pools de conexiones `psycopg_pool`, configuraciones singleton, instancias de autenticación) y tareas asíncronas en segundo plano (`BackgroundTasks` de FastAPI), comprobando que: (1) las tareas en segundo plano ejecuten en contextos desacoplados con conexiones independientes sin capturar estado mutable de la petición HTTP original, y (2) se respeten umbrales cuantitativos de aislamiento y concurrencia (cero variables mutables compartidas a nivel de módulo, timeouts de pool de `pool_open_timeout_s=10.0s`, límite de `timeout=2.0s` por cierre y hasta 2 reintentos con retroceso exponencial).
- **FR-006**: El sistema de auditoría DEBE verificar los contratos de las APIs públicas y privadas, garantizando que la serialización de respuestas no exponga referencias a estructuras internas mutables ni fugue identificadores protegidos.
- **FR-007**: El sistema de auditoría DEBE examinar el frontend comprobando que la gestión del estado en componentes y scripts aplique transformaciones inmutables (evitando mutaciones directas de arreglos/objetos) en operaciones de renderizado, filtrado y edición.
- **FR-008**: El sistema de auditoría DEBE auditar la capa de almacenamiento en modo demostración (`demo-storage`), verificando: (1) que las operaciones CRUD apliquen copias profundas (`structuredClone` o serialización JSON desacoplada) antes de persistir o devolver datos para evitar mutaciones accidentales en memoria, y (2) la gestión explícita de límites de cuota y volatilidad en `sessionStorage`, asegurando que ante una excepción de cuota excedida (`QuotaExceededError`) se aplique una política de degradación controlada o advertencia sin corromper el estado existente.
- **FR-009**: El sistema de auditoría DEBE evaluar la relación entre la inmutabilidad y los principios SOLID en toda la arquitectura:
  - **Responsabilidad Única (SRP)**: Identificar violaciones donde una clase, módulo o función mezcle la orquestación de negocio con la gestión directa y mutable de estado.
  - **Inversión de Dependencias (DIP)**: Evaluar que los servicios dependan de abstracciones inmutables o interfaces de lectura en lugar de implementaciones concretas con estado mutable compartido.
  - **Métricas de Acoplamiento y Cohesión**: Medir el acoplamiento eferente ($Ce$) y aferente ($Ca$) en módulos que muten estructuras compartidas, evaluando el factor de inestabilidad ($I = Ce / (Ca + Ce)$) para mitigar la propagación de efectos secundarios en cascada.
- **FR-010**: El sistema de auditoría DEBE generar una matriz exhaustiva de hallazgos y deuda técnica, clasificando cada punto por nivel de criticidad (Crítica, Alta, Media, Baja), impacto de negocio, evidencia concreta en el código (ruta de archivo y línea) y riesgo de regresión.
- **FR-011**: El sistema de auditoría DEBE formular un plan de mejora y remediación priorizado, estructurado en fases de implementación y distinguiendo explícitamente entre: inmutabilidad de objetos en memoria, inmutabilidad de estado en cliente, inmutabilidad de registros históricos y controles transaccionales en base de datos.
- **FR-012**: El sistema de auditoría DEBE discernir y documentar los casos donde la mutabilidad controlada sea técnica y económicamente preferible frente a la inmutabilidad dogmática (ej. buffers de streaming binario para Cloudinary, procesamiento de chunks en exportaciones CSV), estipulando que toda interacción con librerías externas o drivers que impongan estructuras mutables DEBE quedar estrictamente confinada y encapsulada mediante capas de adaptación (patrón Adapter / Anti-Corruption Layer / Boundary), evitando que dichas estructuras mutables se propaguen hacia el dominio o la lógica de negocio.
- **FR-013**: El sistema de auditoría DEBE auditar la interacción entre el principio de inmutabilidad y las exigencias de privacidad de la Ley 1581 de 2012 (Habeas Data), comprobando que los procesos de supresión de datos personales se ejecuten exclusivamente mediante rutinas autorizadas de anonimización criptográfica u ofuscación irreversible en las tablas de clientes/leads (`anonymize_lead`), preservando intacta la inmutabilidad de los registros históricos de auditoría (`audit.change_log`) y los registros probatorios de consentimiento.

---

### Key Entities *(include if feature involves data)*

- **Hallazgo de Auditoría (Audit Finding)**:
  - Identificador único y título descriptivo del hallazgo.
  - Capa arquitectónica afectada: Base de Datos, Backend, Frontend, API o Reglas de Negocio.
  - Dimensión de inmutabilidad: Objeto en memoria, Estado reactivo, Registro histórico o Transaccionalidad.
  - Severidad: Crítica (riesgo inminente de corrupción o pérdida de datos), Alta (vulnerabilidad o fallo potencial de concurrencia), Media (deuda técnica o mala práctica de mantenimiento), Baja (oportunidad de optimización estilística o defensiva).
  - Evidencia empírica: Ruta de archivo, bloque de código o consulta SQL asociada.
  - Impacto técnico y funcional: Riesgo de efectos secundarios, regresiones o corrupción de datos.

- **Evaluación de Capa Arquitectónica (Layer Evaluation)**:
  - Nombre de la capa y módulos auditados.
  - Nivel de cumplimiento de principios de inmutabilidad (Alto, Parcial, Deficiente o Nulo).
  - Fortalezas identificadas (componentes que cumplen ejemplarmente con el principio).
  - Debilidades y riesgos arquitectónicos identificados.
  - Afectación a principios SOLID y cohesión/acoplamiento.
  - **Inventario Formal de Módulos Auditables (Denominador de Cobertura - 30 módulos)**:
    - *Base de Datos y Persistencia (4 módulos/artefactos)*: Migraciones relacionales (`backend/db/migrations/`), Esquemas `zaven` y `audit`, Triggers de inmutabilidad (`tg_immutable_columns()`), y Conectores de roles PostgreSQL.
    - *Backend Núcleo y Conectividad (8 módulos)*: `backend/api/app/main.py`, `backend/api/app/config.py`, `backend/api/app/db.py`, `backend/api/app/errors.py`, `backend/api/app/oauth.py`, `backend/api/app/security.py`, `backend/api/app/sqlutil.py`, `backend/api/app/ratelimit.py`.
    - *Backend Esquemas y Servicios (6 módulos)*: `backend/api/app/schemas_admin.py`, `backend/api/app/schemas_public.py`, `backend/api/app/services/catalog.py`, `backend/api/app/services/inventory.py`, `backend/api/app/services/media.py`, `backend/api/app/services/leads.py`.
    - *Backend Enrutadores (3 módulos)*: `backend/api/app/routers/public.py`, `backend/api/app/routers/admin.py`, `backend/api/app/routers/auth.py`.
    - *Frontend Núcleo y Estado (5 módulos)*: `frontend/src/lib/api.ts`, `frontend/src/lib/demo-storage.ts`, `frontend/src/lib/table-controller.ts`, `frontend/src/lib/session.ts`, `frontend/src/lib/theme.ts`.
    - *Frontend Controladores de Pantalla (4 módulos)*: `frontend/src/scripts/inventory.ts`, `frontend/src/scripts/products.ts`, `frontend/src/scripts/product-detail.ts`, `frontend/src/scripts/audit.ts`.

- **Plan de Remediación y Mejora (Remediation Roadmap)**:
  - Fase de ejecución (Inmediata / Corto plazo / Mediano plazo).
  - Componentes y archivos a refactorizar.
  - Técnica de inmutabilidad a introducir (ej. inmutabilidad de datos en Pydantic, triggers `tg_immutable_columns`, clonación profunda en frontend, etc.).
  - Esfuerzo estimado y estrategia de pruebas para prevenir regresiones.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100% de los módulos y capas del proyecto especificados en el inventario formal de la arquitectura (denominador de 30 módulos auditables entre persistencia, backend y frontend) son inspeccionados de manera sistemática y cuentan con su correspondiente evaluación de inmutabilidad.
- **SC-002**: El 100% de los hallazgos reportados en el diagnóstico técnico están sustentados con referencias empíricas verificables al código fuente real (ruta de archivo exacta y líneas o funciones específicas), aplicando para la pureza funcional un estándar objetivo y verificable (ausencia de mutación de argumentos, sin efectos secundarios I/O no inyectados y no modificación de estado global).
- **SC-003**: Todos los hallazgos están formalmente categorizados bajo una taxonomía de criticidad estandarizada (Crítica, Alta, Media, Baja) con su correspondiente análisis de causa raíz y riesgo de regresión.
- **SC-004**: El plan de remediación entrega recomendaciones técnicas viables y priorizadas, diferenciando explícitamente entre inmutabilidad de objetos en memoria, estado, registros históricos y controles de persistencia.
- **SC-005**: Cero recomendaciones del diagnóstico descansan en generalidades teóricas o suposiciones dogmáticas; toda propuesta debe justificar su viabilidad operativa sin degradar el rendimiento del sistema ni contradecir la Constitución del proyecto.

---

## Assumptions

- La auditoría se realiza mediante un proceso riguroso de ingeniería inversa no destructivo, analizando el repositorio local en su estado actual; esto autoriza la inspección estática del código y la ejecución de suites de pruebas automatizadas existentes (`pytest`, `vitest`) exclusivamente en modo lectura y contra entornos de prueba/sandbox locales, quedando estrictamente prohibida la ejecución de pruebas destructivas o la alteración de datos de producción durante el análisis.
- Las APIs y servicios externos en la nube (Cloudinary para almacenamiento de medios, Google Identity para autenticación OIDC/OAuth) son considerados cajas negras fuera del perímetro de la auditoría arquitectónica; la evaluación se restringe exclusivamente al código interno del proyecto que interactúa con dichos proveedores (adaptadores, manejo de secretos, validación de tokens y encapsulación de respuestas).
- La coexistencia de mecanismos legales de anonimización (Ley 1581) con el principio de inmutabilidad se asume como válida y requerida siempre que se realice mediante funciones autorizadas que preserven el registro de auditoría del consentimiento y no borren el historial operativo.
- El panel administrativo actual (implementado con Astro 5 y TypeScript) y la API (FastAPI con PostgreSQL) constituyen los artefactos nucleares a evaluar, tomándose en consideración tanto el modo conectado a base de datos como el modo demostración aislado en cliente.
- Las decisiones de rendimiento justificado (como el uso de buffers mutables para streaming de archivos multimedia en memoria o en tránsito a Cloudinary) se consideran excepciones válidas a la inmutabilidad de objetos siempre que estén debidamente encapsuladas mediante adaptadores de frontera.