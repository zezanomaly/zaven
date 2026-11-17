# 09 · Estrategia y formato de migraciones (entregable 10)

## 1. Principios

1. El esquema es el resultado de aplicar las migraciones en orden. Nada se cambia a mano en ningún entorno.
2. Una migración aplicada nunca se edita. Se corrige con una migración nueva (el checksum lo impide).
3. Cada migración es atómica: o se aplica completa o no deja rastro.
4. Cada migración incluye los `GRANT` y `REVOKE` de los objetos que crea.
5. Cada migración se prueba en subida y bajada en CI.

## 2. Formato

| Elemento | Regla |
|---|---|
| Ubicación | `db/migrations/` |
| Nombre | `NNNN_descripcion.up.sql` y `NNNN_descripcion.down.sql`, número consecutivo de cuatro dígitos |
| Cabecera | Comentario con propósito y decisiones relevantes |
| Transacción | Una por archivo (el runner la abre) |
| Compatibilidad | El formato es el de golang-migrate (versión numérica, par up/down) |
| Datos | Solo datos de referencia (`0010`). Datos de muestra y de prueba van en `db/seeds/` y exigen `zaven.allow_dev_seed=on` |

## 3. Runner de referencia

`scripts/migrate.sh` (psql y bash, sin dependencias):

| Comando | Efecto |
|---|---|
| `up [--to NNNN]` | Aplica migraciones pendientes en orden |
| `down [N]` | Revierte las últimas N |
| `status` | Muestra aplicadas y pendientes |
| `verify` | Comprueba checksums, huecos de numeración y orden |

Garantías del runner:

- Registro en `public.schema_migrations` (versión, nombre, checksum, fecha, ejecutor y duración en ms) dentro de la misma transacción que la migración.
- Advisory lock: dos despliegues simultáneos no pueden ejecutarse a la vez.
- Rechaza modificar una migración ya aplicada (checksum) y aplicar una anterior a la última registrada (orden estricto).
- Conexión con el rol propietario (`zaven_owner`); la aplicación nunca usa ese rol.

## 4. Estrategia por entorno

| Entorno | Subida | Bajada | Datos |
|---|---|---|---|
| Local / CI | Siempre desde cero | Probada: `down` a cero y `up` de nuevo | Muestra ficticia |
| Preproducción | Mismo artefacto que producción | Permitida | Copia anonimizada, nunca datos personales reales |
| Producción | Solo `up`, automatizada tras aprobación | **No se usa**: se corrige hacia adelante | Reales |

### Por qué no se hace `down` en producción

Un `down` destruye datos (borra columnas y tablas) y las migraciones de bajada de esta base lo hacen: la `0010` no puede revertirse cuando existen variantes que referencian tallas. Se mantienen porque permiten probar la reversibilidad del DDL en CI y recuperar un entorno de desarrollo, pero en producción el camino es *forward-fix* (migración correctiva) o restauración desde copia (PITR). La prueba `run_tests.sh` hace la ida y vuelta antes de cargar datos de muestra por esta razón.

## 5. Patrón expandir y contraer (cambios sin interrupción)

Para cambios incompatibles, en lugar de un solo paso:

| Paso | Migración | Compatibilidad |
|---|---|---|
| 1. Expandir | Añadir la columna o tabla nueva, admitiendo nulos o con valor por defecto | El código antiguo sigue funcionando |
| 2. Migrar datos | Rellenar por lotes (migración aparte, reanudable) | Ambas versiones coexisten |
| 3. Cambiar el código | Desplegar la aplicación que lee y escribe lo nuevo | |
| 4. Contraer | Eliminar lo antiguo en una migración posterior, tras un periodo de observación | Irreversible: requiere copia reciente |

Para añadir `NOT NULL` a una columna con datos: añadir `CHECK (col IS NOT NULL) NOT VALID`, rellenar, `VALIDATE CONSTRAINT`, y solo entonces `SET NOT NULL`. Así el bloqueo es mínimo.

## 6. Operaciones con bloqueo

| Operación | Riesgo | Mitigación |
|---|---|---|
| `CREATE INDEX` en tabla grande | Bloquea escrituras | `CREATE INDEX CONCURRENTLY` en migración propia; el runner actual usa transacción, por lo que ese archivo debe ejecutarse con una herramienta que permita no transaccional (golang-migrate lo permite) |
| `ALTER TABLE ... ADD FOREIGN KEY` | Bloqueo y validación completa | `NOT VALID` y luego `VALIDATE CONSTRAINT` |
| `ALTER COLUMN TYPE` | Reescribe la tabla | Expandir y contraer |
| Cualquier DDL | Espera de bloqueo indefinida detrás de una transacción larga | `SET lock_timeout = '5s'` al inicio de la migración y reintento |

Con el volumen de v1 la mayoría de estos riesgos son teóricos, pero el hábito se fija ahora.

## 7. Procedimiento de cambio

1. Crear `NNNN_x.up.sql` y `NNNN_x.down.sql`.
2. Incluir grants, comentarios (`COMMENT ON`) y, si procede, el disparador de auditoría.
3. Actualizar o añadir pruebas en `db/tests/`.
4. `scripts/run_tests.sh` debe terminar en `TODO OK`.
5. Si el esquema cambió a propósito: `scripts/check_drift.sh --update` y revisar el diff de `expected_schema.json` en la revisión de código.
6. Regenerar la documentación derivada: `scripts/render_diagrams.sh`.
7. Revisión por un segundo par de ojos y despliegue.

## 8. Referencias cruzadas

Auditoría de esquema y detección de deriva: `docs/10`. Copias de seguridad y recuperación: `docs/11`.
