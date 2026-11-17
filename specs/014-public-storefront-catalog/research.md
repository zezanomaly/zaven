# Technical Research: Storefront Público y Catálogo Asistido (Fase 1)

**Feature**: `014-public-storefront-catalog`  
**Date**: 2026-10-30  
**Status**: Completed  

---

## 1. Estrategia de Renderizado y Arquitectura Frontend

### Decision
Implementar un modelo híbrido basado en **Astro 5 con Pre-renderizado Estático (SSG)** para las 8 rutas públicas (`/`, `/colecciones`, `/productos/[slug]`, `/nosotros`, `/contacto`, `/preguntas-frecuentes`, `/politica-de-privacidad`, `/terminos-y-condiciones`), acoplado a **Islas de Cliente (Astro Islands)** hidratadas bajo demanda (`client:visible`, `client:load` o `client:idle`) exclusivamente para elementos interactivos:
- Selector y carrusel de variantes de producto (`VariantSelector`).
- Visor modal interactivo de zoom de arte (`ArtZoomModal`).
- Barra de filtrado dinámico de colecciones y catálogo (`CatalogFilter`).
- Formularios de captación de interesados (`LeadCaptureForm`).

### Rationale
- **Rendimiento Extremo en Móvil (LCP < 1.5s)**: Al generar HTML puro en tiempo de compilación y servirlo desde CDN de borde (Edge), el navegador móvil recibe y pinta el documento inmediatamente sin esperar tiempos de arranque de servidores ni descargas masivas de bundles JavaScript.
- **Cero Salto de Diseño (CLS < 0.1)**: La estructura de la página, los contenedores multimedia con relaciones de aspecto reservadas y los textos se pintan antes de la hidratación.
- **Indexabilidad SEO Superior**: Motores de búsqueda y rastreadores de redes sociales (WhatsApp, Instagram, Twitter) leen el contenido completo y los metadatos OpenGraph/Schema.org directamente en el HTML inicial sin depender de la ejecución de JavaScript.

### Alternatives Considered
- **Pure SSR (Server-Side Rendering dinámico por petición en Node/Bun)**: Descartado porque añade latencia de cómputo (TTFB > 300ms) en cada petición móvil, eleva los costos de computación y es innecesario dado que el catálogo de autor cambia con baja frecuencia (drops planificados).
- **Single Page Application (SPA con React/Vite)**: Descartado por requerir la descarga, análisis y ejecución de un bundle monolítico antes de mostrar contenido, degradando severamente el LCP en redes 4G y perjudicando la indexabilidad SEO.

---

## 2. Sincronización Reactiva de Variantes y Estado de URL

### Decision
Gestionar la selección activa de color y talla mediante sincronización bidireccional con parámetros de búsqueda en la URL (`?color=[slug_color]&talla=[talla]`) utilizando la API nativa `window.history.replaceState` y `URLSearchParams` dentro del componente insular de la ficha de producto.

### Rationale
- **Enlaces Compartibles y Conversión**: Permite que un comprador comparta en WhatsApp o Instagram una prenda con su color y talla exactos preseleccionados. Al abrir el enlace, la página lee los parámetros en la carga inicial y activa inmediatamente la variante correcta y sus fotografías.
- **Navegación Fluida sin Recarga**: `history.replaceState` actualiza la URL en la barra del navegador sin desencadenar una navegación de página ni perder la posición del scroll del usuario.

### Alternatives Considered
- **Rutas Anidadas Dinámicas (`/productos/[slug]/[color]/[talla]`)**: Descartado por explosión combinatoria de rutas estáticas en SSG, duplicación de URLs canónicas y posible dilución de autoridad de posicionamiento SEO.
- **Estado Volátil en Memoria Exclusivo**: Descartado porque al recargar la página o compartir el enlace se perdía la personalización seleccionada, obligando al usuario a reconfigurar la prenda.

---

## 3. Despacho Asíncrono de Correos de Doble Opt-in

### Decision
Utilizar el mecanismo nativo `BackgroundTasks` de FastAPI en el endpoint `POST /v1/leads` para desacoplar el envío de correos de confirmación vía SMTP transaccional (Resend o SendGrid mediante `ZAVEN_SMTP_*`), respondiendo al cliente con `HTTP 202 Accepted` en una latencia garantizada inferior a 200 ms.

### Rationale
- **Cumplimiento de Latencia y UX**: El visitante en el storefront recibe la confirmación en pantalla casi de inmediato sin percibir pausas ni bloqueos.
- **Aislamiento de Fallos y Tiempos de Red Externos**: La latencia o indisponibilidad temporal del proveedor SMTP no retrasa ni bloquea la respuesta HTTP al cliente.
- **Simplicidad Arquitectural (KISS - Principio III)**: `BackgroundTasks` se ejecuta dentro del ciclo de vida del proceso de FastAPI sin requerir infraestructura adicional como Redis o trabajadores distribuidos de Celery en esta fase.

### Alternatives Considered
- **Cola Distribuida con Celery / ARQ + Redis**: Descartado por sobreingeniería y complejidad operativa innecesaria para el volumen de la Fase 1.
- **Envío Síncrono Bloqueante**: Descartado porque introduce latencias superiores a 1000-2000 ms y expone la solicitud del cliente a errores de conexión con el proveedor SMTP.

---

## 4. Mitigación Anti-Spam y Protección de Formularios Públicos

### Decision
Implementar una defensa multicapa que combina:
1. **Campo señuelo (*honeypot*) transparente** en los formularios de Astro (`name="website"`, `tabindex="-1"`, `aria-hidden="true"`, oculto visualmente con estilos CSS).
2. **Limitador de tasa (*rate limit*) por IP** en FastAPI a nivel de enrutador público (`request.app.state.lead_limiter`) con umbral estricto de máximo 5 peticiones por minuto.
3. **Respuesta neutral simulada**: Si el campo señuelo contiene datos o si el correo ya existe, la API retorna silenciosamente `HTTP 202 Accepted` idéntico, sin almacenar registros ni encolar correos electrónicos.

### Rationale
- **Cero Fricción para Compradores Humanos**: No se presentan imágenes distorsionadas, retos ni puzzles molestos en pantallas táctiles móviles.
- **Neutralización de Bots y Ataques de Amplificación**: Los bots automatizados que completan todos los campos quedan neutralizados sin consumir la cuota de correos de Resend/SendGrid.
- **Privacidad Estricta (Ley 1581)**: Imposibilita la enumeración de correos existentes.

### Alternatives Considered
- **Google reCAPTCHA v2 / v3**: Descartado por inyectar scripts pesados de rastreo de Google, afectar la privacidad del usuario y añadir fricción visual.
- **Cloudflare Turnstile**: Descartado para la Fase 1 para evitar dependencias de widgets externos de terceros que puedan fallar en conexiones móviles degradadas.

---

## 5. Visor Interactivo de Zoom para Obras Gráficas (`print_detail`)

### Decision
Diseñar un componente modal interactivo ligero (`ArtZoomModal`) con:
- Factor de ampliación calibrado en un mínimo de **2.0x (200%)**.
- Carga bajo demanda del activo en alta definición ($\ge 1600\times 1600\text{px}$ en WebP o AVIF con parámetros CDN `f_auto,q_auto` de Cloudinary) solo al abrir el visor.
- Desplazamiento libre (*pan*) mediante arrastre con ratón en escritorio o gestos táctiles en móvil.
- Mecanismos de cierre unívocos y accesibles: botón flotante dedicado $\ge 44\times 44\text{px}$, clic fuera del área (backdrop), tecla `Escape` y segundo toque.

### Rationale
- **Valorización de la Obra de Autor**: Permite certificar la calidad de las tintas, la trama de la serigrafía o el detalle de impresión DTF, satisfaciendo el perfil del comprador de arte.
- **Conservación de Ancho de Banda**: La imagen pesada de alta resolución se descarga únicamente si el usuario decide inspeccionar el arte, preservando datos en redes móviles.
- **Accesibilidad WCAG 2.2 AA**: El foco del teclado se atrapa dentro del modal y se restaura al botón de activación al cerrar.

### Alternatives Considered
- **Lupa Flotante Estática (*Inline Loupe*)**: Descartada porque en pantallas de smartphones el dedo del usuario tapa el área magnificada.
- **Librerías de Terceros Monolíticas (OpenSeadragon, Viewer.js)**: Descartadas por incorporar decenas de kilobytes de código superfluo cuando la funcionalidad se cubre limpiamente con TypeScript moderno.

---

## 6. Analítica de Terceros y Cumplimiento de Privacidad

### Decision
Inicializar las bibliotecas de Google Analytics 4 (GA4) y Meta Pixel mediante **carga diferida tras la primera interacción del usuario** (primer scroll, clic o evento `requestIdleCallback`), configurando la anonimización de direcciones IP (`anonymize_ip: true`) e informando su presencia en `/politica-de-privacidad` sin desplegar modales ni banners bloqueantes invasivos.

### Rationale
- **Preservación del Rendimiento LCP**: Evita que los scripts de terceros bloqueen el hilo principal durante el primer renderizado crítico de la página.
- **Eficacia de Campañas en Redes Sociales**: Captura la atribución y analítica del 80%-90% del tráfico proveniente de Instagram y TikTok.
- **Alineación con Ley 1581 de 2012 (Colombia)**: La regulación colombiana de Habeas Data permite el tratamiento de datos estadísticos y analíticos agregados/disociados siempre que se informe en la política de privacidad accesible.

### Alternatives Considered
- **Banner Modal de Consentimiento Bloqueante (Estilo RGPD Europeo)**: Descartado porque no es exigido por la ley colombiana para analítica agregada y eleva la tasa de rebote en más de un 25% en tráfico móvil de redes sociales.
- **Inserción Directa Bloqueante en `<head>`**: Descartada por penalizar el Total Blocking Time (TBT) y retrasar el LCP en conexiones 4G.

---

## 7. Construcción Canónica de Enlaces a WhatsApp

### Decision
Generar el enlace mediante una función utilitaria pura en TypeScript que construye la URI con formato estándar:
```text
https://wa.me/57[NUMERO_10_DIGITOS]?text=[MENSAJE_URL_ENCODED]
```
- Código de país Colombia `57` + número comercial sin espacios ni signos `+`.
- Texto codificado en UTF-8 con `encodeURIComponent()` (espacios representados como `%20`).
- Parámetros dinámicos: Nombre de la prenda, SKU, color seleccionado y talla seleccionada.
- Apertura en nueva pestaña (`target="_blank"`, `rel="noopener noreferrer"`).

### Rationale
- **Universalidad**: Opera de forma idéntica en Android (abre la app de WhatsApp), iOS (abre la app de WhatsApp) y escritorio (abre WhatsApp Web o la aplicación nativa).
- **Preservación de Estado**: El usuario puede volver a la pestaña de ZAVEN manteniendo intacta la selección de variantes y el punto de navegación.

### Alternatives Considered
- **Esquema de Protocolo `whatsapp://send`**: Descartado porque falla en navegadores de escritorio que no tienen la aplicación de WhatsApp instalada.
- **Integración con API Oficial de WhatsApp Business Cloud**: Descartada para Fase 1 por costos de conversación y complejidad técnica, dado que la atención es personalizada y manual.
