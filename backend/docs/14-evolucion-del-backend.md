# 14 · Recomendaciones de evolución del backend (entregable 14)

## 1. Hoja de ruta propuesta

| Fase | Contenido | Disparador | Impacto en el esquema |
|---|---|---|---|
| 1 (hecha) | Catálogo, inventario, interesados, bitácora, vistas, roles | | |
| 1.1 | Purga de suscripciones pendientes vencidas; correo de baja con enlace; panel de preparación para publicar | Decisión del negocio sobre retención (docs/01 §6.3) | Función de purga o tarea programada; sin tablas nuevas |
| 2 | Comercio: clientes, direcciones, pedidos, líneas, pagos, envíos | El negocio decide vender desde la web | Ver sección 2 |
| 3 | Operación: devoluciones, cupones, reseñas, favoritos | Volumen de ventas y necesidad | Tablas nuevas, sin cambiar las de v1 |
| 4 | Escala: particiones de bitácora y movimientos, réplica de lectura, caché | Umbrales de la sección 4 | Particionado por rango de fecha |

Orden recomendado: no empezar la fase 2 hasta tener respondida la decisión de vender, el proveedor de pagos y los requisitos fiscales (factura electrónica en Colombia). Diseñar pagos sin esos datos obliga a rehacerlos.

## 2. Fase 2 · Comercio: propuesta conceptual

No se ejecuta ni se incluye en las migraciones. Es una orientación, a validar con el negocio.

| Entidad | Notas de diseño |
|---|---|
| `customers` | Persona que compra; distinta de `leads`. Un lead puede convertirse en cliente (FK opcional). Misma política de supresión por anonimización |
| `addresses` | Dirección de envío y facturación; datos personales; sin lectura desde la web pública |
| `sales_orders` | Estado en conjunto cerrado; totales como `bigint` en pesos; instantánea del precio por línea |
| `sales_order_items` | Referencia a `product_variants`; guarda precio y nombre al momento de la venta (el catálogo cambia, el pedido no) |
| `payments` | Solo identificadores y estados del proveedor de pagos. **Nunca números de tarjeta**: los gestiona el proveedor (alcance PCI DSS mínimo). Soporta reintentos y notificaciones duplicadas (idempotencia por referencia externa única) |
| `shipments` | Transportadora, guía de seguimiento, estados |
| Inventario | Se añaden los motivos `sale` y `return` a `ck_inventory_movements_reason_valid` y `reason_matches_sign`; la venta reserva stock dentro de la misma transacción que crea el pedido, con el bloqueo de fila ya existente |

Riesgos que la fase 2 debe cerrar antes de implementarse:

- Sobreventa: reservar al crear el pedido o al confirmar el pago es una decisión de negocio con consecuencias en la experiencia de usuario.
- Idempotencia del webhook de pagos.
- Retención de datos fiscales frente a supresión de datos personales (conflicto entre obligaciones: requiere asesoría jurídica).
- Roles nuevos (`zaven_checkout`, `zaven_fulfillment`) con privilegios propios, no ampliar `zaven_web`.

## 3. Mejoras de la fase 1 con retorno claro

| Mejora | Por qué | Esfuerzo |
|---|---|---|
| Índice `ix_audit_transaction_id` si Q33 pasa a uso operativo | 53 ms a 0,04 ms medidos (docs/07) | Una migración |
| Tabla `price_history` si se necesitan precios por vigencia | Hoy se reconstruye desde la bitácora (Q31) | Media |
| Tabla puente `collection_products` si una pieza puede pertenecer a varias colecciones | S-01 | Media; expandir y contraer |
| Traducciones (`product_translations`) | Si se necesita otro idioma | Media |
| Verificación de contenido de imágenes (huella ya almacenada) | Detectar objetos corrompidos o sustituidos en el almacenamiento | Baja |
| `pgaudit` en el proveedor | Auditar quién ejecutó qué, complementario a la bitácora de valores | Baja, si el servicio lo ofrece |
| Pruebas de carga de las funciones públicas con el pooler real | Verificar el pico del lanzamiento | Baja |
| Limitación de tasa y protección antibots en el formulario | La base no puede defenderse de abuso a nivel HTTP | Capa de aplicación |

## 4. Umbrales para escalar

| Señal | Umbral orientativo | Acción |
|---|---|---|
| `audit.change_log` | Más de 10 millones de filas | Partición mensual; evaluar BRIN (docs/07) |
| `inventory_movements` | Más de 10 millones de filas | Partición por fecha de creación |
| `product_media` | Más de 50 000 filas | Revisar FK `media_asset_id` sin índice |
| Consultas catalogadas | Más de 100 ms sostenidos | Medir y, si procede, indexar |
| Lecturas públicas | Saturación de CPU de la base en picos | Caché de CDN para las vistas públicas (el catálogo cambia poco) antes que réplicas |
| Conexiones | Agotamiento en el lanzamiento | Pooler en modo transacción |

Estas cifras son puntos de revisión razonables, no límites medidos para este sistema.

## 5. Gobierno del esquema

- Toda migración pasa por `run_tests.sh` y revisión.
- Revisar `docs/01` §5 y §6 cada vez que el negocio contesta una decisión abierta: un supuesto confirmado se convierte en regla y se anota.
- Reevaluar los ADR cuando cambie el supuesto que los sustenta.
- Revisar la lista de FK sin índice y los candidatos descartados (docs/07) cada seis meses o tras un cambio de volumen.
