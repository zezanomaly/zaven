# Feature Specification: Suite Integral de Pruebas Adversariales (Adversarial Testing Program)

**Feature Branch**: `025-adversarial-test-suite`

**Created**: 2026-11-10

**Status**: Draft

**Input**: User description: "# Instrucción para Agente: Implementar Programa de Test Adversarial\n## Contexto\nSe ha creado la especificación completa en `docs/adversarial/` (README.md + 7 guías por flujo). El objetivo es **implementar los tests adversariales** para los 7 flujos críticos identificados.\n## Tu Misión\nImplementar la suite adversarial en `tests/adversarial/` siguiendo las guías, **una flujo a la vez**, en este orden:\n1. **01-auth** `tests/adversarial/auth/`\n2. **02-media** `tests/adversarial/media/`\n3. **03-catalog-write** `tests/adversarial/catalog_write/`\n4. **04-inventory** `tests/adversarial/inventory/`\n5. **05-public-catalog** `tests/adversarial/public_catalog/`\n6. **06-ratelimit** `tests/adversarial/ratelimit/`\n7. **07-html-sanitizer** `tests/adversarial/html_sanitizer/`\n## Pasos por Flujo (repetir 7 veces)\n### 1. Leer la guía\n`cat docs/adversarial/01-auth-adversarial.md`\n### 2. Crear estructura de tests\n`mkdir -p tests/adversarial/auth`\n### 3. Implementar escenarios obligatorios\n- Copiar/adaptar el código de la sección '3. Escenarios Adversariales Obligatorios'\n- Un archivo por escenario (ej: test_jwt_algo_confusion.py)\n- Usar fixtures de tests/conftest.py y backend/api/tests/conftest.py\n### 4. Implementar property-based tests\n- Sección '4. Property-Based Testing'\n- Estrategias Hypothesis en tests/adversarial/conftest.py o adversarial_fixtures.py\n### 5. Configurar CI job\n- Copiar YAML de sección '7. Integración CI'\n- Crear .github/workflows/adversarial-auth.yml (y demás)\n### 6. Verificar localmente\n`pytest tests/adversarial/auth/ -v --hypothesis-verbosity=verbose`\n# Debe pasar 100% (0 falsos positivos en 3 runs)\n### 7. Registrar hallazgos\n- Si un test falla (descubre bug): crear issue SEC-XXX con label adversarial-finding\n- Documentar en ADVERSARIAL_FINDINGS.md (template en README.md)\n### 8. Marcar completado\n- Actualizar checklist en docs/adversarial/README.md (sección 'Próximos Pasos')\nRestricciones\n- NO modifiques tests existentes en backend/api/tests/ ni frontend/src/tests/\n- NO toques código de producción solo agrega tests en tests/adversarial/\n- Un flujo a la vez no pases al siguiente hasta que el actual esté verde en CI\n- Commits atómicos por flujo: feat(adversarial): add auth adversarial suite\nDependencias a instalar (si faltan)\n# Backend\npip install hypothesis pytest-hypothesis jwt-tool locust\n# Frontend\ncd frontend && npm install fast-check jsdom @types/jsdom\nDefinition of Done Global\n- 7 flujos implementados y verdes en CI (3 runs consecutivos)\n- 0 vulnerabilidades críticas abiertas\n- ADVERSARIAL_FINDINGS.md poblado\n- CI jobs configurados y documentados en README.md"

## Clarifications

### Session 2026-11-10
- Q: ¿Cuáles son las especificaciones exhaustivas de algoritmos criptográficos para mitigar confusión de algoritmos (CHK001)? → A: Rechazo obligatorio antes de cualquier cómputo de `none`, `HS256`, `HS384`, `HS512`, `RS384`, `RS512`, `ES256`, `ES384`, `ES512`, `PS256`, `PS384`, `PS512`; único algoritmo permitido: `RS256`.
- Q: ¿Cuál es el origen de confianza y política de caché para validación de claves `kid` (CHK002)? → A: Endpoint oficial `https://www.googleapis.com/oauth2/v3/certs`, TTL de caché 3600s, máximo 1 refresco bajo demanda ante `kid` ausente, rechazo inmediato de fuentes externas o cabeceras `jku`/`x5u`.
- Q: ¿Qué umbral medible y qué técnica mitigan ataques de canal lateral en autenticación (CHK005)? → A: Varianza temporal máxima de 5 ms (p95) entre identidades válidas e inexistentes bajo 100 req/s sostenidas, mediante algoritmos de tiempo constante o blinding criptográfico.
- Q: ¿Cuáles son los límites cuantitativos numéricos para neutralizar bombas de descompresión (CHK007)? → A: Ancho máx. 8192 px, alto máx. 8192 px, total ≤ 32 MP (33,554,432 px), peso máx. 25 MB, ratio de descompresión máx. 100:1, máx. 300 frames en animados y máx. 16 bits/canal, evaluados en streaming sin carga completa en memoria.
- Q: ¿Cuál es la disposición de los 6 hallazgos recomendados no bloqueantes (CHK006, CHK010, CHK015, CHK016, CHK023, CHK024)? → A: Triados en su totalidad como deuda técnica (Tech Debt #1234–#1239 con etiqueta `security-tech-debt`), asignados a Sprint 27 y Sprint 28, cerrando la compuerta de seguridad con 29/29 criterios gestionados sin bloquear el paso a planificación técnica.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Verificación Hostil de Autenticación y Autorización (Priority: P1)

Como oficial de seguridad y administrador de la plataforma, necesito que las compuertas de autenticación y control de accesos sean sometidas a ataques deliberados de falsificación criptográfica, inyección de parámetros en credenciales, escalación ilegítima de roles y reemisión abusiva de sesiones, para certificar que ningún actor malicioso pueda acceder ni operar sobre funciones administrativas protegidas.

**Why this priority**: La autenticación y autorización constituyen la primera línea de defensa del sistema. Una vulnerabilidad en este punto permite la suplantación de administradores y el compromiso absoluto de toda la información corporativa.

**Independent Test**: Se puede verificar de forma completamente autónoma enviando credenciales alteradas con algoritmos nulos o incompatibles, identificadores de clave desconocidos, solicitudes con roles inflados y tokens de sesión reutilizados contra los servicios de administración; el sistema debe denegar de forma invariable el acceso sin revelar información de depuración interna.

**Acceptance Scenarios**:

1. **Given** un actor externo que presenta una credencial firmada con un algoritmo criptográfico no permitido, alterado, nulo o perteneciente a la lista prohibida (`none`, `HS256`, `HS384`, `HS512`, `RS384`, `RS512`, `ES256`, `ES384`, `ES512`, `PS256`, `PS384`, `PS512`), **When** el servicio de autenticación evalúa la cabecera JWT antes de cualquier procesamiento criptográfico, **Then** la solicitud es rechazada de inmediato con código de denegación sin procesar ninguna acción interna, admitiendo únicamente el algoritmo `RS256` para verificación de firma.
2. **Given** una solicitud que incluye un identificador de clave pública (`kid`) malicioso, ausente o no reconocido en el conjunto oficial de claves de Google (`https://www.googleapis.com/oauth2/v3/certs` con caché TTL máximo de 3600s y máximo un refresco bajo demanda si no es encontrado), **When** se intenta validar el acceso a las funciones administrativas, **Then** el sistema bloquea inmediatamente la operación sin consultar fuentes no autorizadas ni descargar certificados externos no parametrizados (rechazando cabeceras `jku`/`x5u`).
3. **Given** un usuario autenticado con permisos estándar que intenta enviar una credencial con atribuciones elevadas de administración o superusuario, **When** solicita realizar una operación de gestión protegida, **Then** el sistema valida los privilegios reales contra el registro autorizado y bloquea la operación por falta de autorización.
4. **Given** un token de actualización de sesión legítimo que ya ha sido utilizado para obtener un nuevo pase, **When** el mismo token es presentado una segunda vez, **Then** el sistema detecta la reutilización, rechaza la solicitud e invalida preventivamente toda la cadena de sesiones vinculadas.
5. **Given** múltiples intentos de inicio de sesión con identidades registradas y no registradas bajo carga controlada sostenida de 100 req/s, **When** se mide el tiempo de respuesta del servicio aplicando algoritmos de tiempo constante o blinding criptográfico contra la lista blanca, **Then** la varianza temporal p95 se mantiene estrictamente por debajo de 5 milisegundos, imposibilitando la deducción de cuentas válidas mediante canales laterales de temporización.

---

### User Story 2 - Blindaje y Verificación de Carga Multimedia (Priority: P1)

Como equipo de plataforma e infraestructura, necesito someter el mecanismo de procesamiento de archivos multimedia a archivos maliciosos estructurados (archivos políglotas, descompresiones expansivas o bombas de memoria, metadatos ocultos y llamadas remotas no autorizadas) para asegurar que el almacenamiento en la nube y los usuarios que consumen imágenes queden totalmente protegidos.

**Why this priority**: La carga de archivos es un vector habitual de inyección de código remoto, fuga de datos y denegación de servicio que afecta la infraestructura compartida y a los clientes finales.

**Independent Test**: Se puede validar de forma independiente suministrando archivos con cabeceras híbridas (ej. binarios con scripts embebidos), dimensiones desproporcionadas y rutas manipuladas con secuencias de escape; el sistema debe rechazar o neutralizar cada activo antes de permitir su publicación o almacenamiento.

**Acceptance Scenarios**:

1. **Given** un intento de carga de un archivo gráfico legítimo en formato pero manipulado con contenido ejecutable oculto en bloques auxiliares de metadatos o excediendo el límite de 25 MB de peso o 16 bits por canal en profundidad de color, **When** el sistema recibe y analiza el archivo antes de decodificarlo, **Then** rechaza la carga o elimina completamente cualquier sección no gráfica antes de su preservación.
2. **Given** un archivo gráfico con dimensiones que exceden 8192 × 8192 px o 32 megapíxeles totales (33,554,432 px), con más de 300 frames en formatos animados, o diseñado como bomba de descompresión con ratio descomprimido/comprimido superior a 100:1, **When** el procesador evalúa la estructura en modo streaming, **Then** la operación es abortada y rechazada tempranamente sin cargar el archivo completo en memoria ni causar saturación en el servicio.
3. **Given** una solicitud de almacenamiento o consulta de un activo que incorpora caracteres de navegación de directorios o rutas absolutas en su clave, **When** el procesador evalúa la clave de almacenamiento, **Then** se bloquea la operación impidiendo cualquier salida del contenedor designado.
4. **Given** una solicitud para que el sistema descargue o procese una imagen desde una dirección de red interna o no autorizada, **When** se procesa la petición de incorporación, **Then** el sistema deniega la comunicación hacia destinos privados o no permitidos.

---

### User Story 3 - Integridad Transaccional de Catálogo e Invariantes de Inventario (Priority: P1)

Como responsable de operaciones comerciales y auditoría de inventario, necesito someter los módulos de escritura en catálogo y movimientos de stock a asaltos de concurrencia masiva y datos fuera de rango (sobreventa concurrente, alteración de costos unitarios, colisiones de códigos únicos y dependencias circulares) para certificar que el libro mayor de existencias y las reglas de negocio nunca sufran corrupción ni inconsistencias contables.

**Why this priority**: La consistencia de inventario y la inmutabilidad de catálogo protegen los ingresos, previenen quiebres de stock fraudulentos y garantizan el cumplimiento de las reglas financieras del negocio.

**Independent Test**: Se puede verificar ejecutando transacciones simultáneas que intenten consumir una cantidad mayor al stock disponible de un producto, registrar precios negativos o crear categorías cíclicas; el sistema debe garantizar que el stock consolidado refleje estrictamente las existencias físicas reales y rechazar cualquier estado inconsistente.

**Acceptance Scenarios**:

1. **Given** múltiples transacciones que intentan reservar o descontar de forma simultánea un número de unidades mayor al balance real disponible de una prenda, **When** se ejecutan todas las solicitudes concurrentemente, **Then** el sistema aprueba únicamente las operaciones hasta agotar el saldo exacto y rechaza las transacciones excedentes sin permitir saldos negativos.
2. **Given** intentos de registrar movimientos de existencias con alteraciones arbitrarias en los costos de adquisición o fechas retroactivas, **When** se procesa la inserción en el registro histórico, **Then** las reglas de consistencia rechazan la modificación directa garantizando el cálculo inmutable y fidedigno del costo promedio ponderado.
3. **Given** dos solicitudes concurrentes que intentan crear una variante de prenda utilizando el mismo código único de producto (SKU), **When** ambas transacciones se confirman en el motor de base de datos, **Then** solo una de ellas prospera y la segunda es rechazada sin duplicar registros ni corromper el índice.
4. **Given** una solicitud de actualización en la jerarquía de categorías que intenta convertir una categoría padre en subcategoría de sí misma, **When** se valida la relación jerárquica, **Then** la operación es rechazada impidiendo la formación de bucles infinitos en el catálogo.

---

### User Story 4 - Resiliencia del Catálogo Público y Protección Anti-Abuso (Priority: P2)

Como operador de infraestructura y encargado de disponibilidad del servicio, necesito someter los puntos de consulta del catálogo público y captura de prospectos a pruebas de estrés hostil (paginación abusiva masiva, consultas con expresiones complejas de búsqueda lenta, inyecciones en filtros y evasión de límites de peticiones por falsificación de direcciones de red) para asegurar que el sitio permanezca disponible y los límites de consumo se cumplan rigurosamente.

**Why this priority**: La superficie pública está expuesta a internet sin autenticación previa. Ataques de agotamiento de recursos o falsificación de identidad pueden degradar la experiencia de clientes legítimos o tumbar el servicio.

**Independent Test**: Se puede validar emitiendo ráfagas de consultas con tamaños de página no acotados, términos de búsqueda con patrones catastróficos y cabeceras de reenvío falsificadas; el sistema debe acotar automáticamente las respuestas y aplicar bloqueos por saturación basados en la conexión física real de red.

**Acceptance Scenarios**:

1. **Given** una solicitud al catálogo público que demanda un número excesivo o negativo de registros por página, **When** el servicio procesa la consulta, **Then** restringe automáticamente la respuesta a los límites seguros establecidos sin degradar el rendimiento del motor de datos.
2. **Given** una búsqueda pública que introduce patrones diseñados para sobrecargar los analizadores de expresiones regulares o motores de filtrado, **When** se ejecuta la evaluación de búsqueda, **Then** la consulta se resuelve dentro del tiempo límite estándar o es interrumpida sin consumir CPU de manera prolongada.
3. **Given** un cliente que emite una cantidad de solicitudes superior al umbral permitido por minuto alterando sucesivamente las cabeceras de origen simulado, **When** el limitador de tasa contabiliza el tráfico, **Then** identifica el canal de red auténtico y aplica el bloqueo temporal de solicitudes excedentes.
4. **Given** un intento automatizado de envío de formularios de captación mediante el diligenciamiento de campos señuelo o ráfagas continuas, **When** se reciben las solicitudes, **Then** el sistema procesa la respuesta en segundo plano sin exponer si el destinatario ya existía previamente y bloquea al emisor malicioso.

---

### User Story 5 - Inmunidad de Renderizado y Sanitización de Contenido Enriquecido (Priority: P2)

Como visitante y cliente de la tienda, necesito que cualquier descripción de producto, ficha técnica o contenido formateado suministrado sea completamente neutralizado contra técnicas de inyección en cliente (XSS por mutación de navegador, contaminación de prototipos, suplantación del árbol de elementos y estilos maliciosos) para navegar con absoluta confianza de que mi sesión y dispositivo están a salvo.

**Why this priority**: El contenido enriquecido es interpretado directamente en el navegador del usuario. Una falla de sanitización permite la ejecución de scripts arbitrarios en el contexto del dominio y el robo de credenciales o secuestro de interfaz.

**Independent Test**: Se puede verificar de forma independiente alimentando el módulo de limpieza y renderizado con secuencias complejas de HTML mutante, estructuras con propiedades del sistema sobreescritas y elementos vectoriales con directivas interactivas; la salida debe estar completamente despojada de cualquier comportamiento ejecutable o estilo desestabilizador.

**Acceptance Scenarios**:

1. **Given** un contenido enriquecido que utiliza secuencias de marcado diseñadas para alterar su estructura al ser interpretadas por el navegador (Mutation XSS), **When** pasa por el proceso de sanitización, **Then** el resultado final carece por completo de elementos ejecutables o atributos de captura de eventos.
2. **Given** una estructura de datos manipulada con propiedades internas de prototipo de objetos destinadas a alterar el comportamiento global de la aplicación, **When** se procesan los datos para su visualización, **Then** el procesador neutraliza las propiedades evitando cualquier contaminación del contexto de ejecución.
3. **Given** fragmentos de contenido que intentan declarar identificadores o elementos diseñados para sobreescribir variables globales del documento (DOM Clobbering), **When** se evalúa el contenido limpio, **Then** los identificadores son renombrados o despojados garantizando que las referencias del sistema se mantengan íntegras.

---

### User Story 6 - Registro Transparente de Hallazgos y Aseguramiento Continuo en Integración (Priority: P3)

Como líder de calidad técnica y seguridad de la información, necesito que la suite adversarial se ejecute de manera reproducible en el flujo de integración continua, reporte sistemáticamente cualquier defecto o vulnerabilidad descubierta en una bitácora centralizada con trazabilidad completa, y garantice cero falsos positivos en ejecuciones consecutivas sin tocar el código productivo ni alterar las pruebas unitarias existentes.

**Why this priority**: Un programa de pruebas hostiles pierde credibilidad y utilidad si genera alertas espurias o si los descubrimientos no se gestionan formalmente hacia su remediación y verificación.

**Independent Test**: Se puede verificar revisando la ejecución secuencial de los 7 flujos en el entorno automatizado, comprobando que completan 3 corridas consecutivas sin fallos intermitentes y que cualquier caso no conforme queda documentado con su vector de ataque, nivel de severidad y procedimiento de reproducción.

**Acceptance Scenarios**:

1. **Given** una ejecución automatizada de la suite de pruebas hostiles para un flujo específico, **When** se ejecutan 3 pasadas consecutivas en el entorno de integración continua, **Then** los resultados son idénticos y reproducibles con 0 falsos positivos.
2. **Given** una prueba hostil que descubre una desviación, vulnerabilidad o comportamiento no conforme en el sistema, **When** se confirma el resultado, **Then** se genera automáticamente un registro formal de hallazgo con su código de seguimiento, impacto de negocio, vector utilizado y prueba mínima de reproducción en la bitácora del programa.
3. **Given** la incorporación progresiva de las pruebas para cada uno de los 7 flujos, **When** se verifica el estado del repositorio, **Then** los conjuntos de pruebas preexistentes del backend y frontend permanecen intactos y el código de producción no sufre modificaciones dentro de esta iniciativa.

---

### Edge Cases

- ¿Qué ocurre si un test adversarial descubre una vulnerabilidad crítica genuina durante la ejecución inicial de un flujo? El flujo de trabajo no se detiene silenciosamente ni se altera la prueba para que apruebe de forma artificial; el hallazgo se registra en el reporte centralizado de hallazgos con clasificación de severidad y el flujo queda en estado observado hasta su remediación técnica correspondiente.
- ¿Qué ocurre si las pruebas generativas basadas en propiedades consumen un tiempo desproporcionado en el pipeline automatizado? Las pruebas se calibran con límites estrictos de ejemplos generados (mínimo 10,000 iteraciones en pruebas críticas y presupuestos acotados) manteniendo el tiempo global de backend por debajo de 30 minutos y de frontend por debajo de 15 minutos.
- ¿Qué ocurre si una prueba de concurrencia extrema satura el pool de conexiones o deja registros residuales en la base de datos de pruebas? Cada prueba debe gestionar transacciones aisladas o revertir de manera determinista sus modificaciones de modo que los escenarios subsecuentes inicien desde un estado limpio y predecible.
- ¿Qué ocurre si un payload de ataque incluye caracteres con codificaciones complejas o secuencias Unicode ambiguas? El sistema debe validar que los analizadores de entrada traten dichas secuencias mediante normalización estricta antes de la toma de decisiones de seguridad.
- ¿Qué ocurre si un servicio de infraestructura externa (como almacenamiento en la nube) no está accesible en el entorno local de pruebas? La suite adversarial debe operar contra emuladores locales o servicios de prueba contenidos sin depender de credenciales reales de producción ni conectividad externa obligatoria.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema de verificación hostil DEBE certificar que el sistema rechace categóricamente cualquier credencial cuyo header JWT contenga un algoritmo (`alg`) distinto de `RS256`. Lista de algoritmos explícitamente prohibidos: `none`, `HS256`, `HS384`, `HS512`, `RS384`, `RS512`, `ES256`, `ES384`, `ES512`, `PS256`, `PS384`, `PS512`. La validación DEBE ocurrir antes de cualquier procesamiento criptográfico.
- **FR-002**: El sistema de verificación hostil DEBE comprobar que el sistema valide el identificador de clave (`kid`) del header JWT exclusivamente contra las claves públicas obtenidas vía HTTPS desde `https://www.googleapis.com/oauth2/v3/certs`. Si el `kid` no está presente en el JWKS en caché (TTL 3600s), se permite un único refresco bajo demanda; si tras el refresco sigue ausente, la credencial DEBE ser rechazada sin intentos adicionales ni consultas a fuentes no autorizadas (rechazando cabeceras `jku`/`x5u`).
- **FR-003**: El sistema de verificación hostil DEBE validar que la asignación de permisos administrativos se verifique contra la base de datos y rechace cualquier escalación de privilegios contenida únicamente en credenciales manipuladas por el cliente.
- **FR-004**: El sistema de verificación hostil DEBE verificar que la reutilización de credenciales de actualización de sesión provoque la revocación total e inmediata de la cadena de confianza activa.
- **FR-005**: El sistema de verificación hostil DEBE comprobar que la varianza de tiempo de respuesta en los puntos de autenticación no exceda 5 ms (p95) entre identidades registradas y no registradas, medido bajo carga sostenida de 100 req/s. La comparación de correo contra la lista blanca DEBE usar algoritmos de tiempo constante o blinding criptográfico para eliminar canales laterales de temporización.
- **FR-006**: El sistema de verificación hostil DEBE comprobar que el sistema rechace categóricamente cualquier activo multimedia cuyas dimensiones excedan 8192 × 8192 px o 32 megapíxeles totales (ancho × alto > 33,554,432), o cuyo tamaño de archivo supere 25 MB, o que oculte instrucciones de script en formatos políglotas, antes de iniciar cualquier decodificación o descompresión.
- **FR-007**: El sistema de verificación hostil DEBE comprobar que el procesador aborte la descompresión si el ratio descomprimido/comprimido supera 100:1 (ej. 25 MB a > 2.5 GB descomprimido), si el número de frames en formatos animados excede 300, o si la profundidad de color supera 16 bits por canal, aplicando dichos límites en modo streaming sin cargar el archivo completo en memoria para neutralizar bombas de descompresión (pixel bombs).
- **FR-008**: El sistema de verificación hostil DEBE validar que los identificadores y rutas de almacenamiento de activos multimedia confinen estrictamente las operaciones al espacio de almacenamiento permitido, denegando secuencias de escape o accesos absolutos.
- **FR-009**: El sistema de verificación hostil DEBE certificar que las operaciones de modificación de productos en el catálogo rechacen inyecciones de código en campos de texto, mantengan límites estrictos en valores numéricos y prevengan la creación de referencias circulares en categorías.
- **FR-010**: El sistema de verificación hostil DEBE someter el módulo de inventario a ráfagas de transacciones concurrentes para comprobar que nunca se presenten saldos negativos ni discrepancias entre los movimientos registrados y el saldo consolidado.
- **FR-011**: El sistema de verificación hostil DEBE verificar la inmutabilidad de los registros históricos del libro mayor de inventario y la consistencia matemática de los costos ponderados ante operaciones paralelas.
- **FR-012**: El sistema de verificación hostil DEBE comprobar que los puntos de consulta del catálogo público rechacen o acoten de forma segura solicitudes con rangos de paginación masivos (límite máximo seguro de 50 ítems por página) y neutralicen términos de búsqueda con patrones ReDoS potencialmente infinitos garantizando resolución o aborto controlado en menos de 2000 ms sin degradación de CPU.
- **FR-013**: El sistema de verificación hostil DEBE verificar que los mecanismos de control de tasa basen su contabilidad exclusivamente en conexiones fidedignas (descartando cabeceras `X-Forwarded-For` de orígenes no autorizados) y apliquen restricciones efectivas (máximo 5 solicitudes/minuto en captación pública y límites de ráfaga normativos de ZAV-SEC-03) ante clientes que intenten evadir cuotas mediante spoofing de IP o saturación distribuida.
- **FR-014**: El sistema de verificación hostil DEBE validar que los mecanismos de captación pública de prospectos manejen adecuadamente campos trampa y procesen notificaciones asíncronas sin revelar si una identidad ya existía en el sistema.
- **FR-015**: El sistema de verificación hostil DEBE comprobar que el motor de sanitización de contenido enriquecido neutralice vulnerabilidades de mutación de marcado, manipulación de prototipos y suplantación de elementos del documento antes de su visualización en el navegador.
- **FR-016**: La suite DEBE implementar pruebas basadas en propiedades que generen sistemáticamente miles de variantes sintéticas de entrada para explorar de forma automática condiciones límite en cada uno de los flujos.
- **FR-017**: La suite DEBE estructurarse de forma modular e independiente para cada uno de los 7 flujos críticos, permitiendo su ejecución aislada y secuencial.
- **FR-018**: Todo fallo detectado que evidencie un comportamiento vulnerable o no conforme DEBE ser registrado formalmente en una bitácora centralizada de hallazgos siguiendo el estándar de documentación del programa.
- **FR-019**: La suite de pruebas hostiles DEBE integrarse en tareas automatizadas de verificación que demuestren estabilidad a lo largo de 3 corridas sucesivas con cero falsos positivos.
- **FR-020**: El desarrollo de las pruebas hostiles DEBE mantenerse estrictamente contenido dentro del directorio de pruebas adversariales, sin modificar las pruebas automatizadas preexistentes ni alterar el código productivo del sistema durante esta fase.

### Key Entities

- **Flujo Crítico de Prueba**: Dominio funcional de alto impacto (Autenticación, Medios, Escritura en Catálogo, Inventario, Catálogo Público, Límite de Tasa, Sanitización HTML) sujeto a evaluación de resistencia.
- **Escenario Hostil (Adversarial Scenario)**: Prueba individual automatizada diseñada para intentar vulnerar una regla de negocio o compuerta de seguridad mediante técnicas de ataque y datos deformados.
- **Prueba Basada en Propiedades (Property-Based Test)**: Mecanismo de prueba generativa que evalúa si los invariantes de seguridad del sistema se sostienen frente a una gama amplia y estocástica de entradas anómalas.
- **Invariante de Seguridad / Negocio**: Condición inquebrantable del sistema que debe prevalecer independientemente de la naturaleza de la solicitud (ej. no sobreventa de existencias, rechazo de credenciales alteradas, ausencia de código ejecutable en contenido presentado).
- **Hallazgo de Seguridad (Adversarial Finding)**: Registro formal que documenta una debilidad descubierta, incorporando identificador único, flujo asociado, vector de prueba, nivel de impacto, procedimiento de reproducción y estado de resolución.
- **Trabajo de Integración Continua (CI Job)**: Tarea automatizada e independiente configurada para ejecutar la suite de un flujo específico y certificar su cumplimiento en entornos de integración.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100% de los 7 flujos críticos identificados cuentan con su conjunto de escenarios adversariales obligatorios completamente implementados y operativos.
- **SC-002**: Cada prueba generativa basada en propiedades ejecuta al menos 10,000 iteraciones evaluadas sin que se presenten fallos intermitentes ni falsos positivos en el entorno de pruebas.
- **SC-003**: Cero vulnerabilidades críticas o altas descubiertas permanecen sin registrar en la bitácora centralizada de hallazgos del programa.
- **SC-004**: La suite de pruebas de cada flujo alcanza una tasa de aprobación del 100% y demuestra estabilidad completa a lo largo de 3 ejecuciones consecutivas antes de considerarse completada.
- **SC-005**: El tiempo de ejecución en el entorno automatizado de integración se mantiene por debajo de 30 minutos para suites de servicios centrales y por debajo de 15 minutos para suites de interfaz de usuario.
- **SC-006**: La cobertura de validación sobre los escenarios de seguridad descritos en las guías técnicas del programa alcanza el 100% de los requisitos estipulados.
- **SC-007**: Se mantiene una preservación del 100% del código fuente productivo y de las suites de prueba preexistentes durante el despliegue de las pruebas hostiles (cero modificaciones no autorizadas).

## Assumptions

- Se asume que el entorno de ejecución dispone de las librerías necesarias para la generación de pruebas basadas en propiedades y análisis de carga/concurrencia según lo especificado en la documentación del programa.
- Se asume que los escenarios de base de datos para pruebas operan sobre un motor PostgreSQL de prueba idéntico al de producción pero aislado, permitiendo el uso de transacciones y reinicios de estado limpios.
- Se asume que las pruebas multimedia cuentan con un mecanismo de simulación o entorno de pruebas local que replica las políticas de almacenamiento en la nube sin requerir consumo de cuotas de servicios de producción.
- Se asume que si un test adversarial falla debido a un defecto real en el código productivo existente, dicho fallo representa un hallazgo legítimo que se documenta formalmente para su remediación posterior, sin relajar las aserciones de la prueba.
- Se asume que la implementación se realiza de manera incremental y estrictamente secuencial, comenzando por el Flujo 01 (Autenticación) y culminando en el Flujo 07 (Sanitizador HTML).
