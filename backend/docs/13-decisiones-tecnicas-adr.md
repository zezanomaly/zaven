# 13 · Registro de decisiones técnicas (ADR) (entregable 13)

Formato: contexto, decisión, alternativas, consecuencias. Estado: **Aceptada** salvo indicación. Las decisiones que dependen de un supuesto indican cuál (ver `docs/01` §5).

## ADR-01 · PostgreSQL 16 como motor

- **Contexto.** Se requieren validaciones al confirmar la transacción sobre varias tablas, índices parciales, privilegios finos y vistas con barrera de seguridad.
- **Decisión.** PostgreSQL 16, mínimo 15 (`UNIQUE NULLS NOT DISTINCT`).
- **Alternativas.** MySQL 8 (sin restricciones diferidas ni índices parciales); SQLite (sin roles ni concurrencia de escritura).
- **Consecuencias.** Las reglas críticas son garantías de la base. Dependencia de un servicio PostgreSQL gestionado. Detalle en `docs/05`.

## ADR-02 · Texto con CHECK en lugar de ENUM para estados

- **Contexto.** Los estados (`draft`, `published`, `archived`, `pending`, `active`...) cambiarán durante la vida del producto.
- **Decisión.** Columnas `text` con `CHECK (col IN (...))`. Conjuntos con atributos propios (tallas, cortes, técnicas, colores) son tablas de referencia.
- **Alternativas.** `ENUM` (no permite quitar valores, complica migraciones); tabla de estados (uniones para conjuntos pequeños y estables).
- **Consecuencias.** Cambiar un estado es una migración de dos líneas y reversible. El nombre del CHECK identifica la regla rota.

## ADR-03 · Claves sustitutas `bigint` identity y `uuid` público solo donde se expone

- **Decisión.** PK `bigint GENERATED ALWAYS AS IDENTITY` (`smallint` en referencias); `leads.public_id uuid` para enlaces externos.
- **Alternativas.** UUID en todas las tablas (más grande y menos local); claves naturales (el SKU y el slug pueden cambiar en el negocio aunque aquí sean únicos).
- **Consecuencias.** El id interno nunca sale a la web. Si en el futuro se expone otra entidad, se le añade `public_id` en una migración.

## ADR-04 · Dinero como pesos enteros

- **Decisión.** `price_cop bigint`.
- **Alternativas.** `numeric(12,2)`; `money`.
- **Consecuencias.** Sin redondeos. Depende de S-02 (moneda única, sin centavos). Si cambia, se expande con columna de moneda.

## ADR-05 · Migraciones numeradas con subida y bajada, y corrección hacia adelante en producción

- **Decisión.** Formato `NNNN_x.up/down.sql`, runner psql de referencia, golang-migrate en producción. En producción no se ejecuta `down`.
- **Alternativas.** Migraciones generadas por un ORM (no controlan triggers ni privilegios); Flyway o Liquibase (excesivas aquí).
- **Consecuencias.** Reversibilidad probada en CI, no usada en producción; expandir y contraer para cambios incompatibles (`docs/09`).

## ADR-06 · Doble confirmación de correo con hash de token y evidencia de consentimiento

- **Contexto.** Ley 1581 exige autorización previa y prueba de ella; además evita suscribir correos ajenos.
- **Decisión.** Token aleatorio generado en el backend, solo SHA-256 en base (32 bytes), vence en 48 h, un solo uso. La suscripción guarda finalidad, versión de política, origen y fechas.
- **Alternativas.** Alta directa sin confirmar (permitida solo en el camino administrativo); token en claro (un volcado de la base permitiría confirmar cualquier pendiente).
- **Consecuencias.** Requiere proveedor de correo y dominio autenticado. Los pendientes vencidos no se purgan automáticamente (decisión abierta).

## ADR-07 · La web pública accede solo por vistas y funciones

- **Decisión.** `zaven_web` lee `v_public_*` (con `security_barrier`) y ejecuta tres funciones; no tiene acceso a tablas. La API no debe revelar si un correo ya existe: responde igual a `active`, `pending_confirmation` y `already_active`.
- **Alternativas.** ORM con acceso a tablas; RLS (dos mecanismos para lo mismo); rol único con permisos totales.
- **Consecuencias.** Contrato estable para el frontend; el esquema puede cambiar detrás de las vistas. La política de respuesta uniforme es responsabilidad del backend.

## ADR-08 · Inventario como libro mayor inmutable más nivel derivado

- **Decisión.** `inventory_movements` solo se inserta; `inventory_levels.on_hand` lo mantiene un trigger SECURITY DEFINER con bloqueo de fila y `CHECK (on_hand >= 0)`.
- **Alternativas.** Columna `stock` editable (sin historial ni defensa contra carreras); solo libro con suma en cada lectura (lento y sin CHECK).
- **Consecuencias.** Historial y saldo consistentes; concurrencia verificada. Las correcciones se hacen con movimientos de ajuste, nunca editando.

## ADR-09 · Bitácora genérica por trigger con redacción de datos personales

- **Decisión.** `audit.change_log` con `old_data`/`new_data` en `jsonb`, actor, transacción y columnas cambiadas; `leads` y `subscriptions` enmascaran correo, nombre y hash del token.
- **Alternativas.** Tablas espejo por entidad (mantenimiento alto); auditoría a nivel de aplicación (se omite con DML directo); extensión `pgaudit` (complementaria, no sustituye el historial de valores).
- **Consecuencias.** Una sola tabla de solo inserción; coste de escritura aceptable al volumen de v1; crecimiento a vigilar (docs/07).

## ADR-10 · Validación de publicación al COMMIT mediante constraint triggers diferidos

- **Contexto.** Una pieza publicada debe tener variantes activas, portada y guía completa, pero el backoffice debe poder reorganizarlas en pasos intermedios.
- **Decisión.** CHECK para reglas de una fila y `CONSTRAINT TRIGGER ... DEFERRABLE INITIALLY DEFERRED` para reglas entre tablas.
- **Alternativas.** Validar solo en la aplicación (omitible); validar por sentencia (obliga a un orden rígido de operaciones).
- **Consecuencias.** La base nunca confirma una pieza publicada incompleta. Los errores aparecen al `COMMIT`, así que el backoffice debe manejarlos ahí. Coste: trigger por fila en cuatro tablas.

## ADR-11 · Sin borrado en cascada de datos con valor histórico

- **Decisión.** `RESTRICT` por defecto; `CASCADE` solo para detalle puramente dependiente (variantes, imágenes, medidas, existencias). La supresión de interesados es por anonimización.
- **Consecuencias.** Se archiva y se desactiva; no se borra. Ver `docs/06` §3.

## ADR-12 · Documentación y diagramas generados desde el esquema

- **Decisión.** Diagramas lógico y físico y diccionario de datos salen del esquema real (`gen_docs_from_schema.py`); el conceptual es manual. El pipeline falla si lo versionado difiere.
- **Alternativas.** Dibujarlos a mano en una herramienta gráfica (se desactualizan en la primera migración).
- **Consecuencias.** La documentación nunca contradice la base. Los comentarios `COMMENT ON` deben mantenerse con calidad.

## ADR-13 · Fase 2 de comercio fuera de las migraciones de v1

- **Decisión.** Clientes, pedidos y pagos no se implementan hasta que el negocio defina el modelo de venta. Hay una propuesta no ejecutable en `docs/14`.
- **Consecuencias.** Menor superficie de datos personales y financieros en v1. El diseño no lo impide: los motivos `sale` y `return` se añaden al CHECK de movimientos con una migración de expansión.
