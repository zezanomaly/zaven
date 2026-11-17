# 10 · Auditoría de esquema frente a auditoría de datos (entregable 11)

Son dos actividades distintas con herramientas, frecuencia y responsables distintos. Confundirlas lleva a creer que una cubre a la otra.

| | Auditoría de esquema | Auditoría de datos |
|---|---|---|
| Pregunta | ¿La estructura cumple las reglas de diseño? | ¿Los datos son correctos y están completos? |
| Objeto | Catálogo del sistema (tablas, columnas, índices, privilegios, funciones) | Filas |
| Ejemplos de hallazgo | Tabla sin PK; FK sin índice; función SECURITY DEFINER sin `search_path`; `timestamp` sin zona | Piezas publicadas con ficha incompleta; saldo distinto de la suma de movimientos; correos mal formados |
| Cuándo | En cada migración (CI) y periódica en producción | Periódica y tras incidentes |
| Quién la dispara | Pipeline | Operación, con consultas catalogadas |
| Resultado esperado | 0 errores y 0 avisos no justificados | Lista de incidencias para corregir |
| Cómo se prueba a sí misma | `--self-test` inyecta defectos y comprueba que se detectan | Pruebas de las vistas de integridad |

## 1. Auditoría de esquema

Ejecutar: `DATABASE_URL=... scripts/audit_schema.sh`. Código de salida 1 si hay hallazgos `error` o `warn`.

| ID | Qué comprueba | Severidad |
|---|---|---|
| A1 | Toda tabla tiene clave primaria | error |
| A2 | Toda FK tiene índice de apoyo (salvo omisión documentada) | warn; info si está justificada |
| A3 | No hay índices redundantes (prefijo de otro índice) | warn |
| A4 | Convención de nombres: columnas en snake_case minúsculas; restricciones `pk_ fk_ uq_ ck_`; índices `ix_ ux_` (o respaldo de restricción); triggers `trg_ ctg_` | error |
| A5 | Toda tabla tiene `COMMENT`. Los comentarios de columna, vista y función se escriben por convención y alimentan el diccionario de datos, pero no se exigen automáticamente | warn |
| A6 | Toda tabla de `zaven` tiene trigger de auditoría (excepciones: `inventory_movements`, que es su propio libro, y `change_log`) | warn |
| A7 | `PUBLIC` no tiene privilegios sobre objetos | error |
| A8 | Toda función SECURITY DEFINER fija `search_path` | error |
| A9 | Tipos prohibidos: `timestamp` sin zona, `real`, `double precision`, `money`, `time`; toda columna `*_at` debe ser `timestamptz` | error |
| A10 | Tablas sin `created_at` | info |
| A11 | Índices con cero usos en estadísticas | info (solo tiene sentido en producción con carga real) |

### La prueba prueba al probador

`scripts/audit_schema.sh --self-test` abre una transacción, crea una tabla mal nombrada y sin PK, índices redundantes, un `GRANT` a `PUBLIC` y una función SECURITY DEFINER insegura, ejecuta la auditoría y exige que detecte cada defecto (A1 a A9); luego revierte. Una auditoría que nunca ha detectado nada es una auditoría sin evidencia de que funcione.

### Detección de deriva

`scripts/check_drift.sh` toma una instantánea del esquema real (`db/audit/schema_snapshot.sql`, salida JSON ordenada) y la compara con `db/audit/expected_schema.json`, versionado en Git. Incluye tablas, columnas con tipo y nulabilidad, restricciones con definición, índices, triggers, privilegios, vistas y funciones con su configuración de seguridad. Cualquier cambio manual en producción aparece como diferencia.

- En CI: comparar el esquema tras aplicar las migraciones con el esperado.
- En producción: ejecutarlo de forma periódica contra una réplica de lectura o la propia base (solo lee el catálogo). Una diferencia es un incidente de cambio no autorizado.
- Tras una migración intencional: `--update` y revisar el diff en la revisión de código.

## 2. Auditoría de datos

La integridad se impone con restricciones, y estas ya impiden la mayoría de los datos incorrectos. La auditoría de datos busca lo que las restricciones no pueden garantizar.

| Verificación | Consulta o vista | Frecuencia |
|---|---|---|
| Piezas publicadas que dejaron de cumplir los requisitos | `v_admin_integrity_issues` (Q16) | Diaria y antes de cada lanzamiento |
| Piezas en borrador y qué les falta | `v_admin_product_readiness` (Q14) | Bajo demanda |
| Saldo almacenado distinto de la suma del libro | Recalcular `SUM(quantity_delta)` por variante y comparar con `on_hand` (Q15 muestra el saldo corriente) | Semanal |
| Stock bajo y agotados | Q12 | Diaria durante el lanzamiento |
| Suscripciones pendientes vencidas sin purgar | Filtrar `status = 'pending' AND confirmation_expires_at < now()` | Semanal; la purga automática está pendiente de decisión (docs/01 §6) |
| Cambios y eliminaciones recientes | Q32, Q34 | Semanal |
| Interesados anonimizados con rastros de datos personales | Verificar que `erased_at` implica correo y nombre sustituidos | Tras cada supresión |

Las consultas de auditoría de datos se catalogan en `db/queries/` y se ejecutan con los roles correspondientes. El saldo que no cuadra no debería ocurrir (el trigger y las restricciones lo impiden); si ocurre, es un incidente de seguridad, no un dato sucio.

## 3. Cuándo ejecutar cada una

| Evento | Esquema | Datos |
|---|---|---|
| Cada pull request | Sí (CI) | No |
| Antes de desplegar una migración | Sí | No |
| Después de desplegar | Deriva | No |
| Antes de un lanzamiento | Sí | Sí, completa |
| Mensual | Sí, con A11 | Sí |
| Tras un incidente | Deriva | Sí |
