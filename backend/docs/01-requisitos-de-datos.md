# 01 · Documento de requisitos de datos (entregable 1)

Alcance: arquitectura de datos y backend de la landing de lanzamiento de ZAVEN (marca de moda urbana ilustrada, colección de camisetas). Esta fase excluye frontend y diseño visual. Principio rector: diseñar el modelo antes de implementarlo, e implementarlo solo cuando se pueda validar.

## 1. Contexto y objetivos del negocio

| Objetivo | Qué exige a los datos |
|---|---|
| Mostrar la colección en la landing | Catálogo publicable: colecciones, piezas, variantes (color x talla), imágenes, guía de tallas |
| Generar expectativa antes del lanzamiento | Captura de interesados con consentimiento verificable y aviso por colección |
| No vender sin existencias | Control de inventario por variante con trazabilidad de cada cambio |
| Operar con poco equipo | Operaciones administrativas guiadas por vistas ("qué falta para publicar", "qué se agota") |
| Cumplir la ley colombiana | Ley 1581 de 2012 (habeas data): finalidad, autorización previa, revocación, supresión |

## 2. Actores y lo que necesitan de los datos

| Actor | Necesita | Rol de base de datos |
|---|---|---|
| Visitante anónimo | Leer catálogo publicado; dejar su correo | `zaven_web` (solo vistas `v_public_*` y funciones de registro) |
| Administrador de marca | Crear y publicar piezas, mover inventario, ver interesados | `zaven_admin` |
| Analista | Métricas agregadas sin datos personales directos | `zaven_analyst` |
| Dueño del esquema | Migraciones | `zaven_owner` (nunca lo usa la aplicación) |

## 3. Requisitos funcionales de datos (RD)

| ID | Requisito | Fase | Dónde se resuelve |
|---|---|---|---|
| RD-01 | Una colección agrupa piezas y tiene estado y fecha de lanzamiento | 1 | `collections` |
| RD-02 | Una pieza se ofrece en variantes color x talla con SKU único legible | 1 | `products`, `product_variants`, `build_sku` |
| RD-03 | El precio se guarda en pesos enteros (COP) | 1 | `products.price_cop` |
| RD-04 | Una pieza solo puede publicarse con ficha completa (imagen de portada, guía de tallas, precio, variantes) | 1 | CHECK + triggers diferidos (0007) |
| RD-05 | Las imágenes se referencian, nunca se guardan en la base | 1 | `media_assets.storage_key` |
| RD-06 | Guía de tallas con medidas por talla | 1 | `size_charts`, `size_chart_measurements` |
| RD-07 | Stock por variante, nunca negativo, con historial inmutable | 1 | `inventory_levels`, `inventory_movements` |
| RD-08 | Captura de interesados con doble confirmación y evidencia de consentimiento | 1 | `leads`, `subscriptions`, `register_lead`, `confirm_subscription` |
| RD-09 | Baja inmediata y supresión por anonimización | 1 | `unsubscribe_lead`, `anonymize_lead` |
| RD-10 | Bitácora de cambios de las tablas críticas, sin datos personales en claro | 1 | `audit.change_log` |
| RD-11 | La web pública solo ve lo publicado | 1 | vistas `v_public_*` con `security_barrier` |
| RD-12 | Clientes, pedidos, pagos | 2 | Fuera de v1, ver `docs/14` |

## 4. Requisitos no funcionales

- Integridad antes que comodidad: toda regla expresable como restricción vive en la base, no solo en la aplicación.
- Mínimo privilegio: la aplicación web nunca toca tablas; solo vistas y funciones.
- Reproducibilidad: el esquema se construye desde cero con migraciones numeradas; no hay cambios manuales.
- Verificabilidad: cada regla tiene al menos una prueba que falla si se rompe (`docs/12`).
- Volumen esperado (supuesto): decenas de miles de interesados y cientos de variantes en el primer año. Con ese volumen no se justifican particiones ni réplicas; el diseño no las impide.

## 5. Supuestos (no confirmados por el negocio)

Estos supuestos se tomaron para poder avanzar. Ninguno es una regla de negocio dada por el cliente; cada uno debe confirmarse.

| ID | Supuesto | Si es falso |
|---|---|---|
| S-01 | Una pieza pertenece a una sola colección (relación 1:N) | Tabla puente `collection_products`; migración de expansión sencilla |
| S-02 | Moneda única: COP, sin decimales | Añadir `currency` y pasar a unidades menores |
| S-03 | Un solo catálogo de tallas XS a XXL | Los datos de referencia son filas, no código; se añaden sin migrar estructura |
| S-04 | Precio vigente único por pieza; el historial de precios se obtiene de la bitácora (Q31) | Tabla `price_history` si se requieren precios por vigencia |
| S-05 | El inventario se mueve a mano (entrada, ajuste, merma) en fase 1; no hay ventas en línea | Fase 2 añade movimientos de venta y devolución |
| S-06 | Un correo corresponde a un interesado; puede suscribirse a varias colecciones | Ya soportado |
| S-07 | Política de privacidad versionada; se guarda la versión aceptada | Ya soportado |
| S-08 | Imágenes en almacenamiento de objetos con CDN; la base guarda la clave | Cambiar proveedor no altera el esquema |
| S-09 | El correo transaccional lo envía un proveedor externo; la base solo guarda el estado | Ver ADR-06 |
| S-10 | Los datos de muestra son ficticios; no existen colores, colecciones ni precios reales cargados | Los define el negocio |

## 6. Decisiones abiertas para el negocio

1. ¿Una pieza puede estar en más de una colección? (S-01)
2. ¿Qué umbral define "stock bajo"? Hoy es un parámetro de la consulta Q12, no una regla del esquema.
3. ¿Cuánto tiempo se conservan los interesados sin confirmar? Hoy el token vence a las 48 h; la purga de pendientes vencidos no está automatizada.
4. ¿Se venderá desde la landing o solo se capta interés? Determina si la fase 2 es inmediata.
5. ¿Se necesitan idiomas adicionales para nombres y descripciones? Hoy es solo español.

## 7. Qué entra en v1 y qué queda para después

| Entidad | v1 | Justificación |
|---|---|---|
| Colecciones, piezas, variantes, colores, tallas, cortes, técnicas | Sí | Núcleo del catálogo |
| Guías de tallas y medidas | Sí | Reduce devoluciones y es dato de producto, no de venta |
| Imágenes (metadatos) | Sí | Requisito para publicar |
| Inventario y movimientos | Sí | Evita publicar o vender lo que no existe; el historial no se puede reconstruir después |
| Interesados y suscripciones | Sí | Objetivo principal de la landing |
| Bitácora de cambios | Sí | Costoso de añadir tarde; no se puede auditar el pasado |
| Clientes, direcciones, pedidos, pagos, envíos | No | Sin definición de negocio y con datos financieros que elevan el riesgo; ver `docs/14` |
| Cupones, reseñas, favoritos, usuarios con login | No | Sin requisito |
| Usuarios administradores en base de datos | No | La identidad vive en el proveedor de autenticación; la base recibe el actor por sesión (`zaven.actor`) |
