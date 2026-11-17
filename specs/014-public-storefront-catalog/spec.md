# Feature Specification: Storefront Público y Experiencia de Catálogo Asistido (Fase 1)

**Feature Branch**: `014-public-storefront-catalog`

**Created**: 2026-10-30

**Status**: Draft

**Input**: User description: "/speckit-specify @[RESPUESTAS_PREGUNTAS_ZAVEN.md]"

## Clarifications

### Session 2026-10-30

- Q: ¿Cuál será la estrategia de renderizado y arquitectura de hidratación de Astro para el Storefront público? → A: Pre-renderizado estático híbrido (SSG) con islas de cliente aisladas e hidratadas bajo demanda (`client:visible` o `client:load`) para componentes interactivos.
- Q: ¿Cómo debe reflejarse la selección de variantes (color y talla) en la URL de la ficha de producto (`/productos/[slug]`)? → A: Parámetros de consulta en URL (`?color=...&talla=...`) sincronizados reactivamente vía `history.replaceState` sin recarga, permitiendo compartir enlaces a combinaciones específicas.
- Q: ¿Cómo debe gestionarse el envío del correo transaccional de confirmación de doble opt-in (`POST /v1/leads`) en el backend? → A: Tareas en segundo plano nativas de FastAPI (`BackgroundTasks`) con proveedor transaccional (Resend/SendGrid), respondiendo `HTTP 202 Accepted` de inmediato (< 200 ms) sin bloquear la solicitud del cliente.
- Q: ¿Qué mecanismo de mitigación contra bots y abuso masivo de solicitudes (anti-spam) debe implementarse en los formularios públicos de captación (`POST /v1/leads`)? → A: Campo señuelo (*honeypot*) transparente en Astro (`aria-hidden="true"`, `tabindex="-1"`) combinado con limitación de tasa por IP en FastAPI (máximo 5 solicitudes/minuto), descartando envíos automatizados con `HTTP 202 Accepted` simulado sin despachar correos ni alterar la base de datos.
- Q: ¿Cómo debe gestionarse la inicialización de las etiquetas de analítica de terceros (Google Analytics 4 y Meta Pixel) y su relación con el consentimiento de privacidad en el storefront? → A: Carga asíncrona diferida tras la primera interacción del usuario o hidratación de cliente con anonimización de IP y divulgación en `/politica-de-privacidad` sin banner modal bloqueante, en cumplimiento de los estándares de Habeas Data para métricas disociadas.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Exploración Editorial en Landing Page y Catálogo Activo (Priority: P1)

Como visitante y comprador de identidad que llega desde redes sociales (Instagram o TikTok), quiero explorar una página de inicio visualmente impactante, conocer la filosofía de ZAVEN y examinar el drop activo de camisetas ilustradas de forma ágil desde mi teléfono móvil para descubrir piezas únicas de autor.

**Why this priority**: Es la puerta de entrada principal y el primer punto de contacto del 80%-90% de los usuarios. Si la página de inicio no comunica la identidad visual y no permite acceder de inmediato a las prendas disponibles con una experiencia fluida en móvil, se pierde la intención de compra y el tráfico de adquisición.

**Independent Test**: Puede probarse de manera independiente navegando a la raíz del sitio (`/`) en un navegador móvil o de escritorio, verificando el despliegue del hero editorial, el extracto del manifiesto, el módulo conceptual de anatomía en 3 pilares (tejido, ilustración y ajuste), la exhibición de la galería curada de prendas del drop activo con sus precios en COP y la navegación directa hacia cada prenda.

**Acceptance Scenarios**:

1. **Given** un visitante que accede a la página principal (`/`) desde un dispositivo móvil, **When** visualiza la cabecera hero, **Then** visualiza el titular de impacto ("No viniste a vestir igual"), la fotografía editorial del drop insignia y el botón de acción principal ("Explorar colección") que desplaza suavemente la vista hacia la galería del drop.
2. **Given** la sección de exhibición del drop activo, **When** el visitante observa las prendas en vivo, **Then** ve una cuadrícula o carrusel curado de 3 a 5 prendas ilustradas con su fotografía representativa, nombre comercial, variantes de color disponibles y precio formateado en pesos colombianos (COP).
3. **Given** un visitante interesado en una prenda específica de la galería del drop, **When** pulsa sobre la tarjeta de la prenda (con un área táctil mínima de 44px), **Then** es dirigido a la ficha técnica detallada en `/productos/[slug]` sin saltos de maquetación ni parpadeos.
4. **Given** la sección de captación en la página principal, **When** el visitante introduce su correo electrónico y marca la casilla de consentimiento de política de privacidad (Ley 1581 de 2012), **Then** el sistema confirma la recepción de la solicitud indicando que debe revisar su bandeja de entrada para validar el correo dentro de las siguientes 48 horas.

---

### User Story 2 - Ficha Técnica Detallada, Guía de Tallas y Compra Asistida vía WhatsApp (Priority: P1)

Como comprador interesado en una prenda específica, quiero acceder a su ficha técnica completa, examinar los detalles de la ilustración y el tejido, consultar las medidas reales en centímetros y seleccionar mi talla y color para iniciar una compra asistida directa y personalizada a través de WhatsApp.

**Why this priority**: Constituye el núcleo de conversión comercial de la Fase 1. Dado que no existe una pasarela transaccional automatizada en esta etapa, el canal de WhatsApp preestructurado y la transparencia técnica (gramaje, tela, técnica y medidas exactas) eliminan la incertidumbre y cierran la venta.

**Independent Test**: Puede probarse de forma independiente ingresando a `/productos/[slug]`, interactuando con los selectores de color y talla, consultando la tabla de medidas corporales/prenda en centímetros, activando el visor de zoom en la ilustración y pulsando el botón "Comprar por WhatsApp", confirmando que se genere el enlace estructurado con el SKU, color y talla seleccionados.

**Acceptance Scenarios**:

1. **Given** un visitante en la ficha de producto `/productos/[slug]`, **When** examina la información técnica de la prenda, **Then** visualiza la anatomía detallada: composición de tela, gramaje en g/m², técnica de estampación (serigrafía o DTF), cuidados de lavado e imágenes en alta resolución con roles de detalle de tejido (`fabric_detail`) y detalle de ilustración (`print_detail`).
2. **Given** un visitante que consulta la guía de tallas de la prenda, **When** despliega la tabla de medidas contextual (`size_chart`), **Then** visualiza las dimensiones reales en centímetros (ancho de pecho y largo de torso) correspondientes a cada talla disponible (XS a XXL).
3. **Given** una prenda con múltiples variantes, **When** el usuario selecciona un color y una talla disponible, **Then** la interfaz actualiza las imágenes correspondientes a dicho color y habilita el botón principal "Comprar por WhatsApp".
4. **Given** la selección de color y talla completada, **When** el usuario presiona el botón "Comprar por WhatsApp", **Then** se abre una nueva pestaña o ventana (`target="_blank"`, `rel="noopener noreferrer"`) invocando el deep-link canónico `https://wa.me/57XXXXXXXXXX?text=[mensaje_codificado]` (código de país Colombia `57` seguido del número comercial de 10 dígitos sin prefijos ni caracteres especiales en formato E.164), con el parámetro `text` conteniendo el mensaje predeterminado codificado en URL-encode (UTF-8):  
   `Hola ZAVEN, quiero comprar la prenda [Nombre] (SKU: [SKU]) en color [Color] y talla [Talla]. ¿Tienen disponibilidad?`  
   preservando intacto el contexto, scroll y estado de selección en la página de producto.
5. **Given** una variante que no cuenta con existencias disponibles, **When** el usuario selecciona dicha combinación, **Then** el botón de WhatsApp se sustituye por la opción "Agotado · Avísame cuando regrese", permitiendo suscribir su correo para recibir alerta de reposición mediante doble opt-in.
6. **Given** la fotografía de la obra gráfica en la ficha de producto con rol de detalle de ilustración (`print_detail`), **When** el usuario interactúa con la imagen mediante clic en escritorio, toque (`tap`) o botón de lupa en móvil, **Then** se despliega un visor modal o lienzo interactivo con un nivel de zoom mínimo de 2.0x (200%) cargando el activo a una resolución mínima de 1600x1600 píxeles (lado mayor $\ge$ 1600px en WebP/AVIF), permitiendo desplazamiento libre (*pan*) y cierre accesible mediante botón dedicado de $\ge$ 44x44px, clic fuera del área (backdrop), tecla `Escape` o segundo toque, garantizando nitidez visual sin pixelación perceptible ni alteración de la posición del scroll de la página.
7. **Given** un usuario que interactúa con los selectores de color y talla o accede mediante un enlace compartido con parámetros de consulta (`?color=[slug_color]&talla=[talla]`), **When** cambia la selección o carga la página, **Then** la URL se sincroniza en tiempo real mediante `history.replaceState` reflejando la variante activa sin recarga de página, y preseleccionando de inmediato la fotografía y disponibilidad asociadas.

---

### User Story 3 - Exploración de Colecciones y Filtrado Dinámico de Catálogo (Priority: P2)

Como usuario que busca explorar todo el universo de ZAVEN, quiero acceder a la vista general de colecciones y filtrar las prendas por corte, talla y rango de precio para encontrar rápidamente las opciones que se ajustan a mi estilo y presupuesto.

**Why this priority**: Permite la navegación autónoma para compradores que desean explorar más allá de la prenda principal del home, organizando el catálogo entre colecciones activas y próximos lanzamientos.

**Independent Test**: Puede probarse navegando a `/colecciones`, aplicando combinaciones de filtros de corte (regular, oversize), talla (XS a XXL) y colección, verificando que los resultados se actualicen inmediatamente sin recargas pesadas.

**Acceptance Scenarios**:

1. **Given** la página de colecciones `/colecciones`, **When** el usuario navega por la sección, **Then** visualiza claramente diferenciadas las colecciones "En vivo" (con prendas explorables y disponibles para compra asistida) de las colecciones "Próximas" (`upcoming`).
2. **Given** una colección clasificada como "Próxima" (`upcoming`), **When** el usuario visualiza su tarjeta teaser, **Then** observa la imagen de portada de la colección, la fecha estimada de lanzamiento y un formulario contextual "Sé el primero en tenerla · Avísame al lanzar".
3. **Given** el catálogo de prendas, **When** el usuario aplica filtros por corte (`regular` u `oversize`), talla o rango de precio, **Then** la lista de prendas se actualiza de manera reactiva mostrando únicamente las opciones coincidentes y un contador de resultados.
4. **Given** una combinación de filtros que no arroja resultados, **When** la lista queda vacía, **Then** el sistema presenta un estado vacío informativo con un botón para restablecer los filtros y volver a ver todo el catálogo.

---

### User Story 4 - Captación "Avísame" para Próximos Drops y Reposiciones con Cumplimiento Legal (Priority: P2)

Como seguidor de la marca que desea acceder a lanzamientos exclusivos o prendas agotadas, quiero registrar mi correo en formularios de notificación asegurando el respeto estricto a mis datos personales conforme a la ley colombiana de Habeas Data.

**Why this priority**: La estrategia de drops de producción limitada depende de la anticipación de demanda y la fidelización de compradores de identidad. El cumplimiento de la Ley 1581 de 2012 es un imperativo legal insoslayable.

**Independent Test**: Puede probarse enviando solicitudes de suscripción en colecciones próximas o prendas agotadas, verificando que se requiera la aceptación explícita de la política, que la confirmación opere mediante un proceso de doble opt-in con caducidad de 48 horas y que la respuesta al usuario proteja la privacidad sin revelar si un correo ya estaba registrado.

**Acceptance Scenarios**:

1. **Given** el formulario "Avísame al lanzar" en una colección próxima o "Avísame cuando regrese" en una prenda agotada, **When** el usuario ingresa su correo sin marcar la casilla de aceptación de la política de privacidad, **Then** el sistema bloquea el envío y muestra un mensaje solicitando aceptar expresamente el tratamiento de datos personales.
2. **Given** un formulario completado con correo válido y casilla de consentimiento marcada activamente, **When** el usuario presiona el botón de suscripción, **Then** la interfaz muestra un mensaje de confirmación solicitando revisar el correo en las próximas 48 horas para activar la suscripción, registrando la versión de la política vigente aceptada.
3. **Given** un correo que ya ha sido registrado previamente o se encuentra en estado pendiente, **When** se envía nuevamente desde el formulario público, **Then** la interfaz responde con el mismo mensaje genérico neutral de confirmación, previniendo la enumeración o revelación del estado de correos de usuarios.

---

### User Story 5 - Narrativa de Marca, Confección Ética y Páginas de Soporte Legal (Priority: P3)

Como comprador consciente que valora la transparencia y autenticidad, quiero consultar la historia, el proceso de confección ética en Colombia y las políticas de compra, garantías y retracto para tomar una decisión de compra con total confianza.

**Why this priority**: Comunica el valor diferencial de la marca (producción local ética, ilustraciones de autor) y garantiza el cumplimiento del Estatuto del Consumidor en Colombia (Ley 1480 de 2011).

**Independent Test**: Puede probarse de forma independiente accediendo a las rutas `/nosotros`, `/contacto`, `/preguntas-frecuentes`, `/politica-de-privacidad` y `/terminos-y-condiciones`, comprobando que los contenidos editoriales y legales estén completos, sean legibles en móvil y no exhiban símbolos marcarios no autorizados.

**Acceptance Scenarios**:

1. **Given** la página `/nosotros`, **When** el visitante recorre el contenido, **Then** encuentra el manifiesto íntegro de ZAVEN ("Tu identidad no viene en serie", "Ideas en movimiento"), la explicación del proceso gráfico desde el boceto hasta la separación de color y el compromiso con la confección textil nacional.
2. **Given** el pie de página (footer) presente en todas las vistas públicas, **When** el usuario navega a sus enlaces, **Then** puede acceder directamente a `/contacto`, `/preguntas-frecuentes`, `/politica-de-privacidad` (Habeas Data) y `/terminos-y-condiciones` (políticas de retracto y garantía según Ley 1480).
3. **Given** cualquier sección o texto público del sitio, **When** se hace referencia al nombre o logotipo de ZAVEN, **Then** se omite de forma estricta el símbolo de marca registrada (®) hasta tanto la autoridad competente (SIC) notifique la concesión oficial del registro.

---

### Edge Cases

- **Ausencia de existencias en todas las variantes**: Cuando una prenda no tiene stock en ninguna talla ni color, la ficha de producto debe mantener visible la información técnica y la guía de tallas, deshabilitando el botón de WhatsApp y activando en su lugar el formulario de captación para reposición, reflejando en los datos estructurados Schema.org el estado de disponibilidad `https://schema.org/OutOfStock`.
- **Conexiones lentas o intermitentes en redes móviles**: La plataforma debe priorizar la carga de la estructura de texto y metadatos antes que los activos multimedia pesados, aplicando imágenes responsivas optimizadas con dimensiones reservadas para evitar saltos visuales (CLS < 0.1).
- **Variante seleccionada sin fotografía específica**: Si una variante no cuenta con un activo fotográfico asignado para su color exacto, la interfaz debe mostrar la fotografía principal de portada manteniendo indicado con claridad el nombre del color seleccionado, y los metadatos de previsualización social (`og:image` y `twitter:image`) deben utilizar dicha portada (`cover_desktop` o `cover_mobile`) como imagen de respaldo (fallback).
- **Acceso a un producto inexistente o despublicado**: Si un usuario accede a una URL de producto `/productos/[slug]` que no existe o fue despublicado, el sistema debe desplegar una vista 404 personalizada con estética de la marca que invite a explorar el drop activo en `/` o `/colecciones`.
- **Intento de envío de captación con correo malformado**: La interfaz debe validar en tiempo real el formato de correo antes del envío y advertir al usuario con un mensaje claro en español.
- **Detección de envíos automatizados por bots (spam)**: Si una solicitud al endpoint de captación incluye datos en el campo señuelo (*honeypot*) o excede el límite de tasa permitido por IP (5 peticiones/minuto), el sistema neutraliza el intento respondiendo de forma silenciosa e indistinguible con `HTTP 202 Accepted` sin encolar ni despachar correos electrónicos ni alterar el almacén de datos.
- **Expiración de enlace de confirmación de suscripción (doble opt-in)**: Si un usuario intenta confirmar su suscripción pasadas las 48 horas reglamentarias, el sistema debe informarle amablemente que el enlace ha caducado y ofrecerle registrarse de nuevo.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema DEBE proveer una arquitectura web multipágina compuesta como mínimo por las siguientes 8 rutas públicas de navegación principal: Inicio (`/`), Catálogo de Colecciones (`/colecciones`), Ficha Técnica de Producto (`/productos/[slug]`), Manifiesto e Historia (`/nosotros`), Contacto (`/contacto`), Preguntas Frecuentes (`/preguntas-frecuentes`), Política de Privacidad (`/politica-de-privacidad`) y Términos y Condiciones (`/terminos-y-condiciones`), además de la ruta transaccional de aterrizaje para confirmación de suscripción (`/confirmar`). Cada una de estas rutas DEBE incorporar etiquetas `<title>` y `<meta name="description">` únicas y descriptivas conforme a los requisitos de FR-017(a) (incluyendo etiqueta `<meta name="robots" content="noindex, nofollow">` en `/confirmar` para evitar indexación de tokens transaccionales).
- **FR-002**: La página de inicio (`/`) DEBE incluir un Hero editorial con titular y llamado a la acción primario, un extracto del manifiesto de marca, una sección de exhibición del drop activo en formato de galería curada (3 a 5 prendas), un módulo conceptual de anatomía textil en 3 pilares (tejido, ilustración y ajuste) y un formulario de captación de interesados.
- **FR-003**: La ficha técnica de producto (`/productos/[slug]`) DEBE exponer la anatomía detallada de la prenda: composición de tela, gramaje expresado en g/m², técnica de estampación (serigrafía o DTF), instrucciones y cuidados de lavado, e imágenes alojadas en Cloudinary con roles tipificados y correspondencia funcional: detalle de tela (`fabric_detail`), detalle de ilustración (`print_detail`), referencia de silueta/corte (`fit_reference`), portada de escritorio (`cover_desktop`) y portada móvil (`cover_mobile`). Cada activo DEBE servirse optimizado vía CDN con transformaciones automáticas (`f_auto,q_auto` en WebP/AVIF) y contar obligatoriamente con texto alternativo accesible (`alt_text`) conforme a la restricción de base de datos `ck_media_assets_alt_text_or_decorative`.
- **FR-004**: La ficha técnica de producto DEBE incorporar una guía de tallas contextual (`size_chart`) que presente las dimensiones reales en centímetros (ancho de pecho y largo de torso) para cada talla disponible de la prenda.
- **FR-005**: La ficha técnica de producto DEBE incluir un visor interactivo de zoom para la obra gráfica (`print_detail`) que satisfaga los siguientes criterios cuantificados: (a) factor de ampliación mínimo de 2.0x (200%) sobre el tamaño renderizado, (b) carga del activo en alta resolución con un mínimo de 1600x1600 píxeles (dimensión mayor $\ge$ 1600px en WebP o AVIF) garantizando inspección de trama y trazo sin degradación ni pixelación, (c) activación por clic en escritorio o toque (`tap`) / botón de lupa en móvil, con soporte de desplazamiento libre (*pan*) sobre el detalle ampliado, y (d) mecanismos de cierre unívocos (botón de cierre con área táctil $\ge$ 44x44px, clic fuera del área en backdrop, tecla `Escape` y segundo toque) restaurando el contexto visual sin recargas ni alteraciones del desplazamiento de la página (CLS = 0).
- **FR-006**: Cada ficha de producto DEBE proporcionar un botón de acción principal "Comprar por WhatsApp", el cual generará y despachará un enlace canónico con sintaxis `https://wa.me/[código_país][número_comercial]?text=[mensaje_codificado]`:
  - (a) **Formato Numérico Internacional**: El enlace DEBE emplear el código de país de Colombia (`57`) seguido del número de atención comercial de 10 dígitos (formato estándar E.164 sin ceros iniciales, espacios, guiones ni símbolos `+`, estructurado como `https://wa.me/57XXXXXXXXXX`).
  - (b) **Parámetro Text y Codificación URL**: El parámetro `text` DEBE incluir el mensaje preestructurado codificado en UTF-8 (con espacios representados como `%20` o `+` y caracteres especiales debidamente escapados), incorporando de forma obligatoria el nombre de la prenda, su SKU, el color seleccionado y la talla seleccionada.
  - (c) **Navegación y Contexto**: El enlace DEBE abrirse en una nueva pestaña o ventana (`target="_blank"`, `rel="noopener noreferrer"`) en entornos web o transferir el control a la aplicación nativa en dispositivos móviles, preservando intacto el contexto y estado de navegación en la página de producto.
- **FR-007**: La sección de colecciones (`/colecciones`) DEBE categorizar visualmente las colecciones según su fase de lanzamiento en colecciones "En vivo" y colecciones "Próximas" (`upcoming`).
- **FR-008**: Para las colecciones clasificadas como "Próximas", el sistema DEBE desplegar una tarjeta *teaser* con imagen de portada, fecha estimada de lanzamiento y un formulario integrado de captación ("Sé el primero en tenerla · Avísame al lanzar") asociado a dicha colección.
- **FR-009**: El catálogo DEBE permitir el filtrado de prendas por corte (`regular`, `oversize`), talla (`XS` a `XXL`), colección y rango de precios, actualizando los resultados en tiempo real sin recargar la página completa.
- **FR-010**: Todos los precios de productos DEBEN presentarse de forma exclusiva en moneda legal colombiana (COP) con separadores de miles estándar.
- **FR-011**: Los formularios de captación de interesados ("Avísame al lanzar", "Avísame cuando regrese" y boletín de novedades) DEBEN exigir la aceptación explícita y desmarcada de la política de tratamiento de datos personales conforme a la Ley 1581 de 2012 de Colombia, registrando la versión de política aceptada.
- **FR-012**: El proceso de captación DEBE operar bajo un esquema de doble opt-in alineado estrictamente con el Principio IV de la Constitución de ZAVEN: (a) el token de confirmación DEBE generarse con entropía criptográfica URL-safe (mínimo 32 bytes) y transmitirse al usuario exclusivamente vía correo electrónico mediante enlace directo hacia la página transaccional `/confirmar?token=[token]`, quedando terminantemente prohibido almacenar el token en texto claro en base de datos o trazas de auditoría; (b) la base de datos DEBE almacenar únicamente el digest binario SHA-256 (`bytea`) del token; (c) la vigencia del token caduca a las 48 horas exactas desde su emisión; (d) la confirmación DEBE procesarse exclusivamente mediante solicitud HTTP `POST` a `/v1/leads/confirm` validando el hash SHA-256 contra el digest persistido; y (e) los registros no confirmados vencidos DEBEN ser depurados semanalmente de forma automatizada garantizando el principio de minimización de datos.
- **FR-013**: Los formularios públicos de captación DEBEN responder de forma idéntica y neutral ante correos nuevos, duplicados o pendientes, imposibilitando la enumeración de usuarios o la deducción del estado de un correo registrado.
- **FR-014**: Toda la interfaz pública DEBE respetar la paleta cromática oficial definida en los tokens del sistema: Asfalto (`#111110`), Marfil (`#F3EEE5`), Naranja Señal (`#F4511E`) y Concreto (`#777770`), garantizando contrastes accesibles.
- **FR-015**: Queda terminantemente prohibido el uso del símbolo de marca registrada (®) en textos, títulos, logotipos y componentes visuales del sitio hasta tanto la Superintendencia de Industria y Comercio (SIC) confirme la concesión del registro marcario.
- **FR-016**: El sitio DEBE contar con áreas táctiles mínimas de 44x44 píxeles en todos los elementos interactivos (botones, selectores de talla, enlaces y controles de navegación) garantizando ergonomía en dispositivos móviles.
- **FR-017**: La plataforma DEBE incorporar metadatos de posicionamiento SEO, compartición social y datos estructurados que satisfagan los siguientes requisitos técnicos explícitos:
  - (a) **Títulos y Descripciones Únicas**: Cada una de las 8 rutas públicas de navegación principal y la página transaccional `/confirmar` (FR-001) DEBEN incorporar etiquetas `<title>` y `<meta name="description">` contextuales y diferenciadas (evitando textos genéricos o duplicados para garantizar indexabilidad óptima en buscadores y claridad en previsualizaciones).
  - (b) **Marcado Estructurado Schema.org (JSON-LD)**: Cada ficha de producto DEBE incluir un bloque JSON-LD con tipos `Product`, `Brand` y `Offer`, fijando el precio en pesos colombianos (`priceCurrency: "COP"`), y mapeando de forma dinámica la disponibilidad de inventario mediante la enumeración `ItemAvailability`:
    - `https://schema.org/InStock`: para prendas o variantes con existencias disponibles (> 0).
    - `https://schema.org/OutOfStock`: para prendas o variantes sin existencias disponibles (= 0).
    - `https://schema.org/PreOrder`: para prendas de colecciones clasificadas como "Próximas" (`upcoming`) con captación activa de interesados previa al lanzamiento.
  - (c) **Metadatos OpenGraph y Fallback**: Metadatos `og:title`, `og:description`, `og:type` y `og:image` en todas las páginas públicas para previsualización enriquecida en mensajería instantánea (WhatsApp) y redes sociales. Ante variantes que carezcan de fotografía específica de color, `og:image` DEBE utilizar como fallback la portada principal de la prenda (`cover_desktop` o `cover_mobile`).
  - (d) **Tipificación de Twitter Cards**: Metadatos tipificados obligatorios (`twitter:card`, `twitter:title`, `twitter:description`, `twitter:image`), fijando de forma estricta el formato `summary_large_image` para fichas de producto (`/productos/[slug]`), colecciones (`/colecciones`) y portada principal (`/`), y el formato `summary` para páginas institucionales y de soporte (`/nosotros`, `/contacto`, `/preguntas-frecuentes`, `/politica-de-privacidad`, `/terminos-y-condiciones`).
- **FR-018**: Las páginas legales y de soporte (`/politica-de-privacidad` y `/terminos-y-condiciones`) DEBEN ser directamente accesibles desde el pie de página del sitio y contemplar los lineamientos de Habeas Data (Ley 1581 de 2012) y del Estatuto del Consumidor (Ley 1480 de 2011), incluyendo derecho de retracto, garantías y reversión.
- **FR-019**: La arquitectura de interfaz DEBE implementarse bajo un modelo híbrido de pre-renderizado estático (SSG) para las rutas públicas (`/`, `/colecciones`, `/productos/[slug]`, `/nosotros`, etc.), utilizando arquitectura de islas de cliente hidratadas bajo demanda (`client:visible`, `client:load`) exclusivamente para componentes interactivos (selectores de variantes, visor de zoom de arte, filtros de catálogo y formularios de captación de leads) para garantizar el cumplimiento del tiempo de carga LCP < 2.0s.
- **FR-020**: La selección de variantes en la ficha de producto (`/productos/[slug]`) DEBE sincronizarse reactivamente con los parámetros de la URL (`?color=[slug_color]&talla=[talla]`) utilizando `history.replaceState` sin provocar recarga de página; al cargar la página con dichos parámetros presentes, la interfaz DEBE preseleccionar de forma automática la combinación de color y talla correspondiente, actualizando la disponibilidad, las fotografías del carrete y el mensaje preestructurado de WhatsApp.
- **FR-021**: El despacho del correo de confirmación de doble opt-in originado en `POST /v1/leads` DEBE ejecutarse de forma asíncrona mediante tareas en segundo plano (`BackgroundTasks`) de FastAPI utilizando el servicio transaccional configurado (`ZAVEN_SMTP_*` o Resend/SendGrid), retornando la respuesta `HTTP 202 Accepted` al cliente en un tiempo inferior a 200 ms sin bloquear la interfaz ni exponer latencias de proveedores externos.
- **FR-022**: Los formularios públicos de captación de interesados DEBEN implementar un campo señuelo (*honeypot*) invisible para usuarios visuales y oculto para tecnologías de asistencia (`aria-hidden="true"`, `tabindex="-1"`, estilo CSS de ocultamiento total), y el backend en `POST /v1/leads` DEBE aplicar una restricción de tasa (*rate limit*) de máximo 5 peticiones por minuto por IP; toda solicitud que complete dicho campo señuelo DEBE ser descartada silenciosamente retornando `HTTP 202 Accepted` sin disparar el despacho transaccional en segundo plano.
- **FR-023**: Las etiquetas de analítica de terceros (Google Analytics 4 y Meta Pixel) DEBEN inicializarse de manera asíncrona y diferida tras la primera interacción del usuario o la hidratación inicial del cliente con anonimización de direcciones IP activada; su uso DEBE divulgarse de forma transparente en `/politica-de-privacidad` sin desplegar modales o banners bloqueantes que degraden la navegación móvil ni el tiempo de carga LCP.

### Key Entities *(include if feature involves data)*

- **Colección (Collection)**: Agrupación temática y temporal de prendas de autor. Atributos: nombre, slug identificador, descripción conceptual, fase de lanzamiento (`live` o `upcoming`), fecha de lanzamiento y portadas multimedia (versión escritorio y versión móvil).
- **Prenda / Producto (Product)**: Objeto central del catálogo que representa una camiseta de autor. Atributos: nombre comercial, slug, descripción editorial, corte textil (`regular`, `oversize`), composición de tela, gramaje en g/m², técnica de estampación, instrucciones de lavado, estado de publicación y precio base en pesos colombianos (COP).
- **Variante de Prenda (Product Variant)**: Combinación específica y comercializable de una prenda. Atributos: SKU único, color comercial, código hexadecimal de color, talla (`XS`, `S`, `M`, `L`, `XL`, `XXL`) y disponibilidad de existencias.
- **Guía de Tallas (Size Chart)**: Tabla de correspondencia dimensional técnica por prenda/corte. Atributos: talla nominal, ancho de pecho en centímetros y largo total de torso en centímetros.
- **Activo Multimedia (Media Asset)**: Fotografía o recurso gráfico gestionado en Cloudinary (alojado bajo la carpeta `zaven/` con entrega optimizada mediante CDN global y transformaciones automáticas `f_auto,q_auto`, cargado administrativamente vía `POST /admin/v1/media/upload` con límite de 10 MB en WebP, AVIF, JPEG, PNG o SVG) y deduplicado mediante digest `checksum_sha256`. Atributos: `storage_key`, URL segura en CDN, dimensiones en píxeles (ancho y alto), orden de despliegue, texto alternativo descriptivo obligatorio (`alt_text` no nulo salvo indicación explícita de `is_decorative = true` según restricción `ck_media_assets_alt_text_or_decorative`) y asignación unívoca a uno de los roles tipificados del sistema:
  - `cover_desktop`: Portada apaisada de alta definición para cabeceras y navegación en escritorio.
  - `cover_mobile`: Portada vertical con encuadre optimizado para pantallas móviles y tarjetas de drop.
  - `fabric_detail`: Fotografía macro del tejido que exhibe la composición, textura y calidad de confección.
  - `print_detail`: Fotografía macro de alta resolución ($\ge$ 1600px) de la obra gráfica, vinculada al visor de zoom interactivo.
  - `fit_reference`: Plano técnico de silueta o *flat lay* que ilustra el corte (`regular` u `oversize`) en relación con la guía de medidas.
  - `editorial`: Fotografía de estilo o modelo que contextualiza la prenda dentro del universo visual de la marca.
- **Interesado / Suscripción (Lead / Subscription)**: Registro de contacto voluntario para alertas de drops o reposiciones. Atributos: correo electrónico, finalidad (`launch_notification`, `restock_notification`, `newsletter`), slug de colección o SKU asociado, estado de confirmación (`pending`, `confirmed`), marca de tiempo de expiración (48h) y versión de política de datos aceptada.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100% de los visitantes que naveguen a una ficha de producto con existencias disponibles pueden generar el enlace de compra preestructurado hacia WhatsApp en un máximo de 3 clics o toques desde la pantalla de inicio.
- **SC-002**: El tiempo de carga del contenido visual principal (Largest Contentful Paint - LCP) es inferior a 2.0 segundos en conexiones móviles 4G.
- **SC-003**: La estabilidad visual de la interfaz mantiene un cambio de diseño acumulado (Cumulative Layout Shift - CLS) inferior a 0.1 en todas las páginas públicas.
- **SC-004**: El 100% de los elementos interactivos principales (botones de compra, selectores de talla/color y enlaces de menú) cumplen con el área de toque ergonómica mínima de 44x44 píxeles.
- **SC-005**: El 100% de las imágenes descriptivas de catálogo y prendas cuentan con texto alternativo accesible para lectores de pantalla, cumpliendo con la directiva WCAG 2.2 AA.
- **SC-006**: La relación de contraste de color entre el texto principal y los fondos de la interfaz supera el umbral de 4.5:1 para texto normal (alcanzando un ratio superior a 15:1 con la combinación Marfil `#F3EEE5` sobre Asfalto `#111110`).
- **SC-007**: El 100% de las fichas de producto presentan su precio en pesos colombianos (COP) y su tabla de medidas contextual con valores en centímetros verificables.
- **SC-008**: Los formularios de captación de interesados garantizan una tasa de respuesta no discriminatoria del 100% ante registros nuevos, duplicados o pendientes, protegiendo la privacidad de los usuarios.
- **SC-009**: La respuesta del endpoint público de captación de leads (`POST /v1/leads`) se emite en un tiempo de latencia inferior a 200 ms hacia el cliente, desacoplando el despacho del correo transaccional de confirmación en tareas en segundo plano.
- **SC-010**: El 100% de los envíos automatizados o maliciosos que completen el campo señuelo (*honeypot*) son descartados con respuesta neutral `HTTP 202 Accepted` sin desencadenar despachos de correo transaccional en el backend.
- **SC-011**: Los scripts de analítica externa (GA4 y Meta Pixel) se cargan de forma diferida tras la interacción inicial o hidratación, sin bloquear el hilo principal ni comprometer la meta de LCP < 2.0s en dispositivos móviles.

## Assumptions

- **A-001**: Durante la Fase 1, no se procesan pagos transaccionales en línea, carritos de compras desatendidos ni almacenamiento de direcciones físicas en la base de datos; toda liquidación comercial se realiza mediante atención asistida por WhatsApp.
- **A-002**: Para el lanzamiento inaugural, cada prenda pertenece a una única colección (Supuesto S-01 de la arquitectura), proyectando una cápsula inicial de entre 3 y 5 camisetas ilustradas.
- **A-003**: La moneda única y obligatoria para todos los precios exhibidos y operaciones comerciales es el peso colombiano (COP) (Supuesto S-02).
- **A-004**: Los usuarios disponen de la aplicación de WhatsApp instalada en su dispositivo móvil o acceso a WhatsApp Web en su navegador de escritorio para culminar el proceso de compra asistida.
- **A-005**: El catálogo inicial y las fotografías de producto con sus roles correspondientes (`fabric_detail`, `print_detail`, `cover_desktop`, `cover_mobile`) serán cargados y gestionados desde el panel administrativo antes del lanzamiento público.
- **A-006**: Los interesados que permanezcan en estado pendiente por más de 48 horas sin confirmar su suscripción serán depurados de manera programada semanalmente conforme a la política de retención de datos.
- **A-007**: Las funciones avanzadas de comercio electrónico como pasarela de pagos integrada (Wompi), carrito de compras persistente, cuentas de usuario para clientes, reseñas de producto y cupones de descuento quedan deliberadamente diferidas para las Fases 2 y 3 del proyecto.
- **A-008**: La arquitectura de entrega de Astro se basa en pre-renderizado estático híbrido (SSG) en build time servido desde CDN de borde, limitando la hidratación en cliente a islas interactivas específicas para preservar rendimiento y ligereza.
- **A-009**: La recopilación de métricas de tráfico y navegación mediante GA4 y Meta Pixel se gestiona con datos agregados y direcciones IP anonimizadas, satisfaciendo la Ley 1581 de 2012 mediante divulgación en `/politica-de-privacidad` sin requerir modales de consentimiento bloqueantes.
