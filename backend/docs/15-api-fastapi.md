# 15 · API FastAPI (capa de aplicación)

Implementación en `api/`. Es una capa delgada sobre el contrato de la base de datos (`docs/06` §5, `docs/08` §3): no reimplementa reglas de negocio, las **traduce** a HTTP. Para ejecutarla ver `api/README.md`.

## 1. Arquitectura

```
Navegador (landing) --> /v1  ----> pool zaven_web   (vistas v_public_* + 3 funciones)
Backoffice          --> /admin/v1 -> pool zaven_admin (DML de catálogo, movimientos, vistas admin)
                                       |
                                       +--> SET LOCAL zaven.actor = 'api:<operador>'  -> audit.change_log
```

| Decisión | Elección | Motivo |
|---|---|---|
| Framework | FastAPI + Pydantic v2 | Contrato OpenAPI automático para el frontend; validación de entradas |
| Acceso a datos | psycopg 3 asíncrono con SQL explícito, sin ORM | Las consultas ya están catalogadas (`docs/08`); un ORM no controla triggers, restricciones diferidas ni privilegios |
| Pools | Dos, con usuarios de base de datos distintos | El código público no puede ejecutar nada que el rol `zaven_web` no tenga concedido, aunque tenga un error |
| Transacciones | `async with` dentro de cada ruta, no dependencias con `yield` | Las reglas de publicación se validan al COMMIT; con `yield` el cierre ocurre después de enviar la respuesta y el error no llegaría al cliente |
| Lecturas públicas | `REPEATABLE READ, READ ONLY` | La ficha de pieza reúne cuatro consultas y debe ser una sola instantánea |
| Errores | Un formato único `{"error": {code, message, details}, "request_id"}` | El frontend actúa por `code`; el texto de la base nunca se devuelve |
| Correo | Interfaz `Mailer` con backends `console` y `smtp`, en segundo plano | El proveedor concreto es una decisión abierta (ADR-06); `console` está prohibido en producción |

## 2. Seguridad de la capa HTTP

| Riesgo | Mecanismo |
|---|---|
| Enumeración de correos | `POST /v1/leads` devuelve 202 con el mismo cuerpo para correo nuevo, pendiente o ya activo; el correo solo se envía cuando hay confirmación pendiente (probado en `test_register_response_is_uniform`). Queda una diferencia de tiempo mínima, no eliminada |
| Alta directa sin confirmar | La API siempre pasa el hash del token a `register_lead`; sin hash la función activaría de inmediato (camino administrativo) |
| Token de confirmación | 32 bytes aleatorios (`secrets.token_urlsafe`), solo el SHA-256 llega a la base, vence a las 48 h y se invalida al usarse |
| Escáneres de correo | La confirmación es `POST`, no `GET`: un antivirus que abre el enlace no confirma por el titular. La página del frontend debe hacer el POST al cargar |
| Bots | Campo señuelo `website` (se responde 202 sin guardar) y límite de tasa por IP (5 por minuto por defecto) |
| Fuerza bruta de claves | 401 uniforme, comparación en tiempo constante contra todas las claves, y 429 tras 10 fallos por minuto por IP (solo cuentan los fallos) |
| Fuga de datos en errores | Los 422 no repiten el valor recibido; los nombres de restricciones solo se devuelven en `/admin` |
| Cabeceras | `X-Content-Type-Options`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store` en `/admin` y en las operaciones de interesados, `X-Request-ID` propagado |
| Caché | El catálogo público lleva `Cache-Control: public, max-age=30`; la disponibilidad puede tardar hasta ese tiempo en reflejarse |
| CORS | Lista explícita de orígenes; solo `GET` y `POST` |
| Secretos | Solo variables de entorno; las claves de administración se guardan como SHA-256; el modo `prod` exige claves y rechaza el correo `console` |
| Documentación interactiva | `/docs` y `/openapi.json` desactivados con `ZAVEN_ENV=prod` |

## 3. Traducción de errores de la base de datos

| Origen en PostgreSQL | HTTP | `code` |
|---|---|---|
| `zaven:consent_required`, `zaven:invalid_purpose` | 422 | igual al sufijo |
| `zaven:collection_not_available` | 404 | `collection_not_available` |
| Violación diferida de publicación (mensaje "violates publication rules: ...") | 422 | `publication_requirements_not_met` con `details.issues` (la lista de faltantes) |
| `ck_inventory_levels_on_hand_non_negative` | 409 | `insufficient_stock` |
| Signo o cantidad de movimiento inválidos | 422 | `invalid_movement` |
| `ck_media_assets_alt_text_or_decorative` | 422 | `alt_text_required` |
| `UNIQUE` (slug, código, variante, portada...) | 409 | `slug_taken`, `code_taken`, `variant_exists`, `cover_exists`, o `duplicate` |
| FK al insertar | 422 | `unknown_reference` |
| FK al borrar o actualizar | 409 | `in_use` |
| Otros CHECK | 422 | `constraint_violation` |
| Columna inmutable | 409 | `immutable` |
| Timeout de consulta, bloqueo, interbloqueo, pool agotado | 503 con `Retry-After` | `busy` |
| Cualquier otro | 500 | `internal_error` (se registra el código SQLSTATE, no los datos) |

## 4. Contrato de endpoints

Lista completa y esquemas en `api/openapi.json` (generado; la prueba `test_committed_openapi_is_current` falla si se desactualiza). Resumen en `api/README.md`. Reglas que no están en el esquema:

- **Público**: no devuelve ids internos, cantidades de stock ni datos personales (verificado por `test_public_models_do_not_expose_internal_identifiers`).
- **Publicar una pieza**: `PATCH /admin/v1/products/{code}` con `{"status": "published"}`; si falta algo responde 422 con la lista. `{"specs_verified": true}` registra que una persona revisó la ficha técnica (la base la exige para publicar).
- **Imágenes**: se suben al almacenamiento de objetos fuera de la API; aquí se registran los metadatos (`/media-assets`) y luego se asocian a la pieza.
- **Inventario**: solo se crean movimientos; el saldo lo calcula la base. Un saldo negativo se rechaza con 409, incluso con peticiones simultáneas (probado con seis peticiones a la última unidad: una gana).
- **Actor de auditoría**: cada petición de administración fija `zaven.actor = 'api:<operador>'` solo en su transacción; `created_by` de los movimientos y la bitácora lo muestran.

## 5. Pruebas

Pruebas de la API (30 pruebas en total, con pruebas de integración contra PostgreSQL real con el esquema migrado desde cero y pruebas de contrato OpenAPI). Las pruebas de rutas se nombran bajo el patrón `*.test.py` y se ubican junto a sus respectivos módulos para facilitar su mantenimiento:

| Archivo | Cubre |
|---|---|
| `app/main.test.py` | Liveness/readiness (`/healthz`, `/readyz`) y aislamiento de superficie pública frente a admin |
| `app/routers/public/catalog.test.py` | Colecciones, piezas, ficha de producto, disponibilidad según stock y búsqueda con tildes/inyecciones |
| `app/routers/public/leads.test.py` | Flujo de doble opt-in, respuesta uniforme, señuelo antispam, validaciones sin eco, baja y límite de tasa |
| `app/routers/admin/common.test.py` | Autenticación administrativa requerida, protección anti fuerza bruta y cabeceras sin caché |
| `app/routers/admin/catalog.test.py` | Requisitos de publicación diferidos, conflictos y referencias, guía de tallas, colores y assets multimedia |
| `app/routers/admin/inventory.test.py` | Libro contable de movimientos, stock negativo, concurrencia por la última unidad y umbrales de stock bajo |
| `app/routers/admin/people.test.py` | Listado de interesados por colección y anonimización/supresión |
| `app/routers/admin/ops.test.py` | Auditoría de precios con actor, actividad e integridad |
| `tests/contract.test.py` | OpenAPI vigente, toda operación `/admin` exige credenciales y ninguna pública las pide, los modelos públicos no exponen identificadores internos |

El catálogo de prueba se construye únicamente con la API de administración, por lo que el flujo completo de alta y publicación queda verificado de extremo a extremo.

## 6. Hallazgo durante la construcción

La búsqueda de la consulta Q06 usaba `lower()` antes de quitar tildes. Con una base creada con colación `C` (frecuente en contenedores), `lower('Ó')` no cambia la letra y "DISTORSIÓN" no encontraba "Distorsión". Se corrigió en la API y en `db/queries/public.sql` normalizando las tildes **antes** de pasar a minúsculas, y en la API el texto se compara como literal (sin comodines `LIKE`). Para producción: crear la base con una colación UTF-8 explícita (`es_CO.UTF-8` o `C.UTF-8`) y fijarla en la configuración del servicio.

## 7. Límites y decisiones abiertas

| Tema | Estado |
|---|---|
| Identidad del backoffice | Claves de API con hash; adecuado para uno o pocos operadores. Con un equipo, validar JWT/OIDC en `require_admin` |
| Límite de tasa | En memoria por proceso; con varias instancias debe repetirse en el gateway |
| Proveedor de correo | Sin elegir; la interfaz `Mailer` aísla la decisión. El backend `smtp` no se probó contra un servidor real |
| Purga de pendientes vencidos | Sin implementar (decisión de negocio abierta, `docs/01` §6.3) |
| Imagen Docker | `api/Dockerfile` escrita pero no construida en este entorno |
| Carga | No se midió capacidad; recomendable una prueba de carga con el pooler real antes del lanzamiento |
| Versionado | `/v1` público y `/admin/v1`; los cambios incompatibles requieren una versión nueva |
