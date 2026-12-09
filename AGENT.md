# Guía y Directrices Permanentes para Agentes de IA · Proyecto ZAVEN

Este documento establece las instrucciones operativas, estándares de arquitectura, criterios de calidad e ingeniería de software, y restricciones no negociables que **todo agente de inteligencia artificial debe acatar rigurosamente** al inspeccionar, intervenir, modificar, probar o documentar el código fuente de la plataforma **ZAVEN**, en estricto cumplimiento de la [Constitución del proyecto (v1.3.0)](file:///D:/PROYECTOS%20PYTHON/ZAVEN/.specify/memory/constitution.md).

---

## 1. Contexto del Proyecto y Estado Real de los Componentes

### 1.1 Naturaleza del Proyecto
**ZAVEN** es una marca colombiana de moda urbana conceptual e ilustrada centrada en lanzamientos limitados ("drops") de camisetas artísticas. La plataforma tecnológica integra un Storefront público híbrido de alto impacto visual, compra comercial asistida vía WhatsApp, suscripción con consentimiento informado verificable (Ley 1581 de 2012 de Habeas Data en Colombia) y un Backoffice administrativo integral con trazabilidad inmutable.

### 1.2 Estado Real de los Subsistemas
1. **Base de Datos (PostgreSQL 16):** Totalmente modelada e implementada en [`backend/db/`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/db). 17 migraciones versionadas (`0001`–`0017`, incluyendo `0017_leads_confirmation_cooldown` con enfriamiento atómico `15 min` y tope `3` despachos en `zaven.subscriptions`), esquemas `zaven` y `audit`, triggers diferidos de publicación al `COMMIT` (`DEFERRABLE INITIALLY DEFERRED`), libro mayor de existencias append-only (`inventory_movements`, incluyendo `cart_confirm` y `cart_cancel`), máquina de estados de pedidos (`zaven.orders`, `zaven.order_items`), módulo de Email Marketing con Brevo (`zaven.email_campaigns`, `zaven.brevo_sync_runs`, `zaven.brevo_propagation_outbox`, `zaven.marketing_audit_events`, `zaven.mark_lead_bounced(uuid)`) y vistas `security_barrier`.
2. **Backend API (FastAPI):** Totalmente implementado en [`backend/api/app/`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api/app). Capa delgada de aplicación sobre `psycopg 3` asíncrono con pools duales resilientes ([`app.db.Database`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api/app/db.py)), modelos Pydantic v2 congelados (`frozen=True`) para Value Objects, esquemas de entrada con `extra="forbid"`, captación pública de leads con taxonomía cerrada (`VALIDATION_ERROR`, `RATE_LIMITED`, `TEMPORARY_UNAVAILABLE`) sin fuga interna, auditoría estructurada sin PII ([`lead_audit.py`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api/app/lead_audit.py)) y reintentos exponenciales SMTP (`1m/5m/15m`), autenticación administrativa Google OAuth 2.0 (OIDC) + PKCE (`S256`), gestión de activos en Cloudinary y pruebas automatizadas integrales.
3. **Frontend Unificado (Astro 5 + TypeScript):** Totalmente implementado en [`frontend/`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend).
   - *Storefront Público*: Pre-renderizado estático híbrido (SSG) con islas reactivas hidratadas bajo demanda, sincronización fluida de variantes en URL (`history.replaceState`), canal de compra asistida por WhatsApp (`wa.me`) con mensaje contextual codificado, y galería inmersiva de drops (`DropGallery`).
   - *Backoffice Administrativo*: Panel en `src/pages/admin/` sin frameworks reactivos pesados, manipulación DOM tipada en TypeScript, 4 estados obligatorios de UI (loading, success, empty, error), accesibilidad WCAG 2.1 AA (área táctil mínima de 44px vía `--min-touch-target`) y Modo Demostración autónomo en `sessionStorage` (`zaven:demo:*`).
   - *Sistema Unificado de Temas*: Conmutación dinámica Dark/Light gobernada por el atributo `data-theme` en `<html>`, persistencia en `localStorage`, sincronización multi-pestaña y script bloqueante anti-FOUC en `<head>`.
4. **Almacenamiento Multimedia (Cloudinary):** Carga vía `POST /admin/v1/media/upload` (máx. 10 MB, formatos WebP/AVIF/JPEG/PNG/SVG) hacia la carpeta `zaven/` en Cloudinary con límites duros ADR-0007, deduplicación transparente por hash SHA-256 en `zaven.media_assets` y `alt_text` obligatorio.
5. **Suite Integral de Pruebas Adversariales (Adversarial Testing Program):** Implementada en [`tests/adversarial/`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/tests/adversarial). 172 pruebas hostiles distribuidas en los 7 flujos normativos (Auth, Media, Catalog Write, Inventory, Public Catalog, Rate Limiting, HTML Sanitizer) con orquestación asíncrona, Hypothesis (`adversarial-ci`, `max_examples >= 10000`), `fast-check` en frontend, 7 workflows independientes en `.github/workflows/`, verificación de estabilidad de 3 corridas consecutivas y trazabilidad formal en [`ADVERSARIAL_FINDINGS.md`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/ADVERSARIAL_FINDINGS.md) validada por JSON Schema.

### 1.3 Principio Rector: Integridad antes que comodidad (Integrity First)
> **Las reglas de negocio críticas nunca descansan en la memoria de los clientes; el motor de base de datos las impone como garantías absolutas.**  
> La API FastAPI es un orquestador ligero para validación de esquemas, mapeo de excepciones y despacho de tareas asíncronas. El frontend no contiene lógica de negocio sensible ni realiza cálculos de stock.

---

## 2. Protocolo Obligatorio Antes de Modificar Código

Todo agente debe ejecutar estrictamente la siguiente secuencia antes de alterar cualquier archivo:

1. **Inspección de contexto y código real:** Examinar los archivos involucrados y sus dependencias directas. Queda prohibido basarse en suposiciones o memorias previas sin verificar el código actual en el disco.
2. **Revisión de directrices preexistentes:** Consultar la [Constitución](file:///D:/PROYECTOS%20PYTHON/ZAVEN/.specify/memory/constitution.md) y los documentos técnicos en `backend/docs/` (especialmente `02-entidades-y-reglas.md`, `03-convenciones-de-nombres.md`, `09-migraciones.md` y `15-api-fastapi.md`).
3. **Comprensión de contratos e impacto:** Si se modifica un endpoint, verificar los esquemas Pydantic y el archivo [`openapi.json`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api/openapi.json). Si se modifica la base de datos, validar vistas, disparadores y suites de prueba asociadas.
4. **Respeto a las convenciones existentes:** Adaptarse a los patrones de diseño ya establecidos en el proyecto antes de proponer nuevas abstracciones.
5. **Alcance acotado y quirúrgico:** Intervenir exclusivamente los archivos indispensables para satisfacer el requerimiento asignado. Queda terminantemente prohibido refactorizar componentes no solicitados.

---

## 3. Estándares Obligatorios de Ingeniería de Software

### 3.1 Código Limpio, Simplicidad y Pureza Funcional
- **KISS y YAGNI:** Prohibido introducir capas artificiales, abstracciones especulativas o patrones prematuros.
- **Pureza funcional:** Las funciones de dominio y transformadores DEBEN evitar la mutación de variables globales o de módulo, prescindir de I/O no inyectado, evitar mutaciones *in-place* sobre argumentos y retornar nuevas instancias o copias profundas derivadas.
- **Inmutabilidad en capa de aplicación:** Los Value Objects, esquemas de configuración ([`Settings`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api/app/config.py)) y contextos de seguridad ([`Actor`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api/app/security.py)) en FastAPI DEBEN utilizar modelos Pydantic congelados (`frozen=True`).
- **Validación estricta de entrada:** Todos los esquemas de entrada administrativa en Pydantic DEBEN heredar de `In(BaseModel)` con `extra="forbid"` y `str_strip_whitespace=True`.
- **Manejo explícito de errores:** Capturar únicamente excepciones previsibles y traducirlas a errores tipados ([`ApiError`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api/app/errors.py)). Prohibido silenciar con `except Exception: pass`.

### 3.2 Principios SOLID
- **S (Single Responsibility):** Separación estricta de responsabilidades entre enrutadores, esquemas, servicios de dominio y adaptadores de datos.
- **O (Open/Closed):** Extensión mediante adaptadores e interfaces (ej. `Mailer`, `CloudinaryService`).
- **L (Liskov Substitution):** Cualquier implementación concreta debe sustituir a su abstracción sin alterar la correctitud del flujo.
- **I (Interface Segregation):** Esquemas pequeños y desacoplados; separación total entre esquemas de entrada y salida, y entre público y administración.
- **D (Dependency Inversion):** Desacoplamiento mediante inyección de dependencias con `Depends(...)` en FastAPI.

### 3.3 Convenciones de Nomenclatura y Lenguaje
- **Identificadores de código (inglés y `snake_case`):** Nombres de tablas, columnas, funciones de base de datos, variables, atributos y módulos se redactan en inglés.
- **Comentarios y documentación (español):** Docstrings, comentarios de código, mensajes de cara al usuario, documentación técnica y cláusulas SQL `COMMENT ON` deben redactarse en español profesional, claro y neutro.
- **Estructura relacional:** Tablas en plural sin prefijo `tbl_` (`collections`, `products`, `leads`). Claves primarias sustitutas `id` de tipo `bigint GENERATED ALWAYS AS IDENTITY`. Identificador público `public_id` de tipo `uuid` únicamente para entidades de cara al cliente (los `id` numéricos internos nunca se exponen al público).
- **Valores monetarios:** Enteros de tipo `bigint` con sufijo `_cop` (pesos colombianos sin decimales).
- **Marcas de tiempo:** Marcas temporales con zona horaria (`timestamptz`) con sufijo `_at` (`created_at`, `launch_at`).

### 3.4 Reglas Vinculantes de Migración SQL y Conectividad
> [!IMPORTANT]
> En este proyecto, ante cualquier adaptación o migración de sentencias SQL (como transiciones desde SQLite hacia PostgreSQL), se exige obligatoriamente:
> 1. Sustituir los placeholders posicionales `?` por marcadores de PostgreSQL `%s` (o parámetros nombrados `%(param)s`).
> 2. Reemplazar `cursor.lastrowid` por cláusulas `RETURNING id` en las sentencias de inserción.
> 3. Centralizar toda gestión de conexión mediante el adaptador unificado del proyecto ([`app.db.Database`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api/app/db.py) / `database_config.py`).
> 4. **Resiliencia de pools (`psycopg_pool`):**
>    - `Database.open()` debe ejecutar reintentos con retroceso exponencial (`pool_open_retries=2`, esperas de `1.0s` y `2.0s`) dentro de `pool_open_timeout_s=10.0s`, cerrando simétricamente cualquier pool hermano ante apertura parcial.
>    - En producción (`prod`), el fallo de conexión al arranque debe terminar el proceso de inmediato (*fail-fast* con salida no nula); en `dev`/`test`, debe arrancar en modo degradado respondiendo HTTP `503` con cabecera `Retry-After: 2` en `/readyz`, manteniendo `/healthz` en HTTP `200` sin dependencia de PostgreSQL.
>    - `Database.close()` debe ser idempotente y aplicar `timeout=2.0` segundos por pool para evitar trabajadores asíncronos huérfanos.
>    - Toda traza de conexión en logs debe censurar contraseñas (`postgresql://<user>:***@<host>:<port>/<db>`).

---

## 4. Desarrollo Guiado por Pruebas (TDD) y Pirámide de Testing

Todo cambio funcional o corrección de defectos DEBE regirse estrictamente por la metodología TDD y respaldarse con evidencia verificable de ejecución:

### 4.1 Ciclo Red-Green-Refactor
```mermaid
flowchart TD
    A["1. Definir criterio de aceptación"] --> B["2. RED: Escribir prueba que falle por la razón esperada"]
    B --> C["3. Ejecutar prueba y verificar fallo literal"]
    C --> D["4. GREEN: Implementar código mínimo necesario"]
    D --> E["5. Ejecutar prueba y verificar éxito literal"]
    E --> F["6. REFACTOR: Limpiar y optimizar código"]
    F --> G["7. Ejecutar suite completa para descartar regresiones"]
    G --> H["8. Aportar evidencia literal clasificada"]
```

### 4.2 Pirámide de Pruebas Obligatoria
- **Pruebas unitarias aisladas:** Ejecutadas con `pytest` en backend y `vitest` en frontend ([`frontend/package.json`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/package.json)).
- **Pruebas de integración:** Endpoints FastAPI contra base de datos PostgreSQL real levantada en el entorno de pruebas.
- **Pruebas de contrato OpenAPI:** Validación estricta con `python scripts/export_openapi.py --check` y `pytest tests/test_contract.py`.
- **Pruebas de límites y casos negativos:** Validación de inyecciones, cadenas malformadas, concurrencia de stock y desbordamientos.
- **Pruebas de mutación (`mutmut`):** Módulos críticos (inventario, publicación diferida, Habeas Data y autenticación) deben validarse contra mutaciones de código intencionales para certificar la sensibilidad de las aserciones.
- **Pruebas adversariales y fuzzing guiado por propiedades (Pináculo de Resiliencia):** Los 7 flujos críticos del sistema deben contar con suites hostiles completas en `tests/adversarial/` con generadores Hypothesis (perfil `adversarial-ci`, `max_examples >= 10000`) y `fast-check` (≥ 10,000 en CI). Exigencia obligatoria de **3 corridas consecutivas limpias al 100% (0 falsos positivos)** bajo estricto congelamiento de código productivo (*code freeze*).

---

## 5. Reglas de Backend y Base de Datos

### 5.1 Transacciones Asíncronas y Restricciones Diferidas
- **Transacciones de escritura:** NUNCA utilizar dependencias de FastAPI con `yield` para transacciones de escritura. Deben gestionarse mediante bloques `async with db.admin(...)` dentro de las rutas.
- **Atomicidad al `COMMIT`:** Las restricciones de publicación son diferidas (`DEFERRABLE INITIALLY DEFERRED`). Un fallo al confirmar la transacción debe capturarse en la ruta para ejecutar un rollback atómico integral y mapear el error a HTTP `422 Unprocessable Entity` (`publication_requirements_not_met`) con el desglose de faltantes.
- **Segregación de roles:**
  - Peticiones públicas: `async with db.web() as conn` (rol `zaven_web`, aislamiento `REPEATABLE READ, READ ONLY`).
  - Peticiones administrativas: `async with db.admin(actor.audit_name) as conn` (rol `zaven_admin`, fijando `zaven.actor` con `google:{email}` o `key:{name}`).

### 5.2 Inventario Contable Append-Only
- El stock de una variante nunca se actualiza mediante `UPDATE` sobre `inventory_levels`. Toda alteración exige un `INSERT` en `inventory_movements`.
- El trigger del motor (`trg_inventory_movements_after_insert_apply`) actualiza el saldo bajo bloqueo de fila pesimista (`FOR UPDATE`). Si el saldo resultante es negativo, la restricción `ck_inventory_levels_on_hand_non_negative` detona un error que la API mapea a HTTP `409` (`insufficient_stock`).

### 5.3 Nomenclatura y Objetos de PostgreSQL
- Prefijos obligatorios: `pk_`, `fk_`, `uq_`, `ux_`, `ix_`, `ck_`, `trg_`, `ctg_`, `tg_`.
- Máquinas de estado en columnas `text` con restricciones `CHECK` (evitando tipos `ENUM`).
- Funciones `SECURITY DEFINER` deben fijar explícitamente `search_path = zaven, pg_temp`.
- Migraciones en pares `NNNN_nombre.up.sql` y `NNNN_nombre.down.sql` de 4 dígitos, con permisos `GRANT`/`REVOKE` y comentarios `COMMENT ON`. Prohibido ejecutar `down` en producción.

---

## 6. Reglas de Frontend (Astro 5 + TypeScript)

### 6.1 Storefront Público Híbrido
- Generación estática (SSG) con islas hidratadas bajo demanda (`client:visible` / `client:load`).
- Sincronización bidireccional de variantes en URL (`?color=...&talla=...`) vía `history.replaceState` sin recarga.
- Compra asistida en WhatsApp mediante deeplinks estructurados y codificados en URI (`wa.me/<numero>?text=...`).
- Accesibilidad en componentes gráficos: la galería `DropGallery` debe ofrecer soporte para reducción de movimiento (`prefers-reduced-motion`) y alternativa textual accesible.

### 6.2 Backoffice Administrativo
- Cero frameworks reactivos adicionales: manipulación tipada en controladores Vanilla TypeScript (`src/scripts/`).
- Toda vista debe soportar los 4 estados obligatorios de interfaz: loading/skeleton, success con datos, empty state pedagógico y error tipado.
- Ergonomía táctil: área táctil mínima de 44px (`--min-touch-target`) y foco visible interactivo (`:focus-visible`).
- Modo Demostración: aislado enteramente en `sessionStorage` (`zaven:demo:*`) sin generar tráfico externo.
- CMS de Páginas Institucionales, Comerciales y Legales (`034`): gestionado en `/admin/pages` (sección lateral **"Páginas"**, independiente de `/admin/storefront`), respaldado por migración `0014_storefront_pages` (`zaven.storefront_pages`, `zaven.v_public_storefront_pages`, `zaven.has_valid_retracto_section`), rutas `/admin/v1/pages` y `/v1/pages`, parser `O(n)` anti-XSS (`frontend/src/lib/safe-rich-text.ts`) y propagación global del número oficial de WhatsApp desde Contacto (`whatsapp-sync.ts`).
- Carrito Integrado, Checkout WhatsApp y Gestión de Pedidos (`035`): carrito persistente (`zaven:cart:v1`) y drawer `<dialog>` nativo en Storefront, endpoints públicos `/v1/cart/validate` y `/v1/checkout/whatsapp` (`Cache-Control: no-store, private`, recálculo autoritativo COP, idempotencia 60s, rate limiting `5/60s`, honeypot y `wa.me` ≤ 2000 chars), y backoffice en `/admin/orders` (`/admin/v1/orders`, migración `0015_orders`) con descuento atómico `cart_confirm` (`ORDER BY variant_id ASC FOR UPDATE`), reintegro condicional `cart_cancel`, pagos desacoplados (`payment_status`) y anonimización de notas Ley 1581 (`redact-notes`). Suite adversarial en `tests/adversarial/test_orders_inventory_invariants.py`.

### 6.3 Sistema Unificado de Temas y Mitigación Anti-FOUC
- Conmutación Dark/Light gobernada exclusivamente por el atributo `data-theme` en el elemento `<html>`, con persistencia en `localStorage` y sincronización multi-pestaña mediante el evento `storage`.
- Inyección síncrona obligatoria de un script inline bloqueante anti-FOUC en el `<head>` de los layouts para evaluar el tema antes del primer render.
- **Cero duplicación de componentes:** Queda prohibido duplicar vistas o componentes para soportar temas claro y oscuro; la variación cromática se resuelve enteramente a través de tokens semánticos CSS.
- **Arquitectura CSS modular:** [`global.css`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/styles/global.css) (máximo 80 líneas) y [`tokens.css`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/styles/tokens.css) (máximo 25 líneas) actúan exclusivamente como orquestadores de `@layer` e `@import`.

### 6.4 Gestión Dinámica de Colores
- Nivel 1 (Identidad Global): Colores estructurales obligatorios Asfalto (`#171717`), Marfil Cálido (`#F1ECE4`), Naranja Señal (`#EF4B23`), Concreto (`#777770`) y escala tipográfica Montserrat.
- Nivel 2 (Paletas Semánticas): Gestión de colores administrados en catálogo con códigos hexadecimales normalizados y nombres semánticos, integrados a los selectores sin estilos arbitrarios *hardcodeados*.

---

## 7. Gestión Multimedia y Almacenamiento en Cloudinary

- **Prohibido almacenar binarios en PostgreSQL:** La base de datos solo almacena metadatos, la clave de almacenamiento (`storage_key`) y la huella `checksum_sha256`.
- **Carga de archivos:** Se realiza vía `POST /admin/v1/media/upload` (`multipart/form-data`, máx. 10 MB = 10,485,760 bytes, formatos `image/webp`, `image/avif`, `image/jpeg`, `image/png`, `image/svg+xml`) hacia la carpeta `zaven/` en Cloudinary.
- **Límites duros contra bombas de descompresión (ADR-0007):** Todo activo debe validarse antes de decodificar: dimensiones ≤ 8192×8192 px, área ≤ 32 MP (33,554,432 px), peso ≤ 25 MB y profundidad ≤ 16 bits/canal. Se debe abortar en streaming si el ratio de descompresión excede 100:1 o si formatos animados superan 300 frames. Neutralización obligatoria de binarios políglotas con scripts.
- **Deduplicación:** Transparente por hash SHA-256 en `zaven.media_assets`.
- **Accesibilidad en imágenes:** Obligatoriedad de texto alternativo (`alt_text`) o marcado explícito decorativo (`is_decorative=true`).
- **Ciclo de vida desacoplado:** La desvinculación de una foto de una prenda (`product_media`) no destruye el activo en Cloudinary ni en `media_assets`.

---

## 8. Seguridad, Privacidad y Habeas Data Estricto (Ley 1581)

- **Anti-enumeración de usuarios:** `POST /v1/leads` responde idénticamente con `202 Accepted` tanto para correos nuevos, pendientes como ya registrados.
- **Protección anti-spam y captación asíncrona:** Campo señuelo honeypot accesible (`aria-hidden="true"`, `tabindex="-1"`), limitación de tasa por IP (5 req/min) y envío de correos de confirmación en segundo plano vía `BackgroundTasks` respondiendo en menos de 200 ms.
- **Doble opt-in:** Nacimiento en estado `pending`, ventana de validez de 48 horas y confirmación obligatoria mediante `POST` (nunca `GET`).
- **Almacenamiento de tokens:** Los tokens de confirmación nunca se almacenan en texto claro en base de datos; solo se almacena su digest binario SHA-256 (`bytea`).
- **Derecho al olvido y anonimización:** Supresión ejecutada mediante la función `anonymize_lead(public_id)` conservando el registro probatorio de consentimiento, con redacción automática en `audit.change_log`.
- **Autenticación OIDC + PKCE:** Acceso administrativo mediante Google OAuth 2.0 Authorization Code Flow con PKCE (`S256` sin relleno `=`), validación de `state` firmado con HMAC-SHA256 (TTL 300s), verificación JWKS contra Google y filtrado *fail-closed* por lista blanca (`ZAVEN_ADMIN_ALLOWED_EMAILS` / `ZAVEN_ADMIN_ALLOWED_DOMAIN`). Sesión emitida en cookie `zaven_admin_session` (`HttpOnly; Secure; SameSite=Lax`). Claves Bearer legadas prohibidas en `prod`.
- **Blindaje criptográfico de algoritmos JWT:** Rechazo categórico previo a cualquier cálculo de cualquier credencial JWT con `alg != RS256` (prohibición explícita de `none`, `HS*`, `ES*`, `PS*`). El `kid` se valida exclusivamente contra el JWKS de Google en caché (TTL 3600s, máx 1 refresco bajo demanda), rechazando cabeceras `jku`/`x5u`.
- **Mitigación de ataques de canal lateral (Timing Attacks):** Varianza temporal p95 estrictamente menor a 5 ms bajo 100 req/s mediante operaciones en tiempo constante o blinding criptográfico.
- **Protección contra IP Spoofing:** El limitador de tasa debe ignorar cabeceras `X-Forwarded-For` de orígenes no autorizados, contabilizando cuotas contra la conexión real o proxies de confianza registrados (`parsed_trusted_proxies`).
- **Inmunidad en frontend y sanitización de marcado rico:** Neutralización determinista de Mutation XSS (mXSS), contaminación de prototipos (`__proto__`, `constructor`) y DOM Clobbering de variables globales (`window.config`, `window.user`).
- **Aislamiento de identificadores internos:** Prohibido exponer llaves primarias numéricas `id`, `product_id`, `variant_id` o inventario numérico al público.

---

## 9. Procedimiento de QA y Quality Gates Obligatorias

Antes de dar por concluida cualquier intervención técnica, el agente debe certificar el cumplimiento del 100% de las siguientes compuertas de calidad:

```mermaid
flowchart LR
    QG1["1. Criterios Cumplidos"] --> QG2["2. Pruebas 100% Verdes"]
    QG2 --> QG3["3. Estático 0 Errores"]
    QG3 --> QG4["4. Esquema 0 Deriva"]
    QG4 --> QG5["5. Seguridad & Privacidad"]
    QG5 --> QG6["6. Docs Sincronizadas"]
    QG6 --> QG7["7. Resiliencia Hostil"]
    QG7 --> Aprobado["Entrega Válida"]
```

| Quality Gate | Condición de Aprobación Obligatoria |
|---|---|
| **QG-1: Criterios Funcionales** | La funcionalidad satisface el 100% de los criterios de aceptación especificados en el requerimiento. |
| **QG-2: Pruebas Automatizadas** | 100% de las pruebas aplicables pasan en verde (`pytest` en backend y `npm test` con Vitest en frontend). Cero pruebas comentadas, desactivadas o silenciadas. |
| **QG-3: Análisis Estático y Build** | Cero errores de tipado reportados por `pyright` en backend y por `astro check` / `npm run build` en frontend. |
| **QG-4: Integridad de Esquema** | Si se modifica la base de datos, `scripts/check_drift.sh` reporta cero diferencias con el snapshot esperado. |
| **QG-5: Seguridad y Privacidad** | Cero credenciales en código o logs, modelos públicos libres de identificadores internos, cookies `HttpOnly` y cumplimiento estricto de Ley 1581. |
| **QG-6: Documentación Sincronizada** | Documentación técnica (`README.md`, `AGENT.md`, OpenAPI 3.1) rigurosamente actualizada y alineada con los cambios. |
| **QG-7: Resiliencia Hostil (Adversarial Gate)** | La suite de los 7 flujos críticos debe superar 3 ejecuciones consecutivas con 0 falsos positivos en CI (< 30 min backend, < 15 min frontend) y registrar anomalías en `ADVERSARIAL_FINDINGS.md` validado contra su esquema JSON formal. |

---

## 10. Restricción Fundamental: Demostración Empírica de Funcionamiento

> [!CAUTION]
> **El código no se considerará funcional por el simple hecho de haber sido escrito, compilar correctamente o parecer técnicamente razonable.**
> El agente de IA debe demostrar empíricamente el funcionamiento del código ejecutando los comandos reales y aportando la salida literal.

### Taxonomía Obligatoria de Reporte
En cada entrega o informe, el agente debe clasificar cada verificación bajo una de las siguientes cuatro categorías:
1. **Validación ejecutada y aprobada:** Comando que se ejecutó realmente en la consola y cuya salida literal confirma el éxito.
2. **Validación ejecutada y fallida:** Prueba ejecutada que resultó en error; se debe reportar la traza literal y la corrección aplicada.
3. **Validación pendiente:** Verificación planificada que aún no ha sido ejecutada en el turno actual.
4. **Validación no disponible en el entorno:** Comprobación que no pudo ejecutarse debido a restricciones del host local, indicando cómo se valida en el pipeline de CI.

**Queda terminantemente prohibido afirmar éxito sin aportar la salida de los comandos.**

---

## 11. Prohibiciones Expresas del Agente

El agente tiene **estrictamente prohibido**:
1. Inventar endpoints, modelos, librerías o dependencias que no correspondan a especificaciones aprobadas.
2. Afirmar éxito sin evidencia o desactivar pruebas para aparentar cumplimiento.
3. Almacenar binarios de imágenes en la base de datos PostgreSQL.
4. Usar dependencias con `yield` para transacciones de escritura en FastAPI.
5. Ejecutar migraciones `down` en entornos de producción.
6. Relajar restricciones de integridad (`CHECK`, `NOT NULL`, llaves foráneas o triggers) para facilitar pruebas.
7. Exponer identificadores numéricos internos o stock numérico en modelos públicos.
8. Duplicar componentes o vistas para soportar temas visuales claro y oscuro.
9. Realizar refactorizaciones no solicitadas en archivos ajenos a la tarea asignada.
10. Versionar secretos o exponer credenciales sin enmascarar en logs.
11. Modificar código de producción o relajar aserciones durante el desarrollo o ejecución de suites adversariales (*code freeze*).
