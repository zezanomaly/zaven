# 05 · Selección de motor y arquitectura de backend (entregable 13, parte 1)

Cada comparación termina en una recomendación explícita. Los criterios y pesos salen de los requisitos de `docs/01`; los pesos son una valoración del arquitecto, no una medición.

## 1. Motor de base de datos

| Criterio | PostgreSQL 16 | MySQL 8 | SQLite |
|---|---|---|---|
| Restricciones CHECK aplicadas | Sí, completas | Sí desde 8.0.16 | Sí, con matices de tipado |
| Restricciones diferidas (validar al COMMIT) | Sí (`DEFERRABLE INITIALLY DEFERRED`) | No | Solo claves foráneas |
| Índices parciales y sobre expresiones | Sí | Parcial (índices funcionales, no parciales) | Sí |
| `UNIQUE NULLS NOT DISTINCT` | Sí (15+) | No | No |
| Triggers con lógica transaccional rica | Sí (PL/pgSQL, constraint triggers) | Sí, más limitados | Sí, limitados |
| Roles, privilegios por columna, vistas con `security_barrier` | Sí | Roles sí, `security_barrier` no | No hay roles |
| Auditoría por trigger con `jsonb` | Natural | Posible con JSON | Limitado |
| Concurrencia de escritura | MVCC, bloqueo por fila | Bien | Un escritor a la vez |
| Disponibilidad gestionada | Muy amplia | Muy amplia | Embebida, sin servicio |
| Costo operativo para un equipo pequeño | Bajo con servicio gestionado | Bajo | Mínimo, pero sin acceso concurrente seguro |

Lectura: las reglas de publicación (R-06, R-07) exigen validación al COMMIT sobre varias tablas y las de privacidad exigen privilegios finos y vistas seguras. Solo PostgreSQL ofrece ambas de forma nativa; en MySQL esas reglas pasarían a la aplicación y dejarían de ser garantías.

**Recomendación: PostgreSQL 16** (mínimo 15). Servicio gestionado con copias automáticas y recuperación a un punto en el tiempo (PITR). Ver ADR-01.

## 2. Estilo de acceso a datos desde la web

| Opción | Ventajas | Riesgos | Veredicto |
|---|---|---|---|
| A. La web consulta tablas con un ORM | Rápido de empezar | La web conoce el esquema; un error expone tablas; la lógica de consentimiento queda duplicada | Descartada |
| B. La web solo ve vistas públicas y llama funciones (elegida) | Superficie mínima; el contrato es estable; el esquema puede evolucionar detrás de las vistas | Más SQL que mantener; funciones requieren pruebas | Recomendada |
| C. API intermedia con rol único con todos los permisos | Flexible | Un solo punto de compromiso con acceso total | Descartada |

**Recomendación: B**, con el contrato definido por vistas `v_public_*` y las tres funciones `register_lead`, `confirm_subscription`, `unsubscribe_lead`. El frontend de la siguiente fase consume ese contrato.

## 3. Forma del backend (aplicación)

| Opción | Cuándo conviene | Veredicto para ZAVEN |
|---|---|---|
| Funciones serverless + base gestionada | Poco tráfico, picos en el lanzamiento, equipo mínimo | Recomendada, con pooler de conexiones (las funciones abren muchas conexiones cortas) |
| Servicio monolítico pequeño (Node o Python) en un contenedor | Tráfico estable, más lógica | Válida; se prefiere si el backoffice crece |
| BaaS (por ejemplo Supabase) con RLS | Prototipos rápidos | Posible, pero el modelo de privilegios del proyecto ya está resuelto con roles y vistas; usar RLS duplicaría el mecanismo |

La elección entre las dos primeras no afecta el esquema. Es una decisión de despliegue que el equipo toma en la fase de implementación.

## 4. Almacenamiento de imágenes

Las imágenes nunca van en la base (R-10). Recomendación: almacenamiento de objetos con CDN delante; la base guarda `storage_key`, MIME, dimensiones, huella y texto alternativo. Ventaja: cambiar de proveedor solo requiere mover objetos, no migrar esquema. Se sugieren formatos modernos (AVIF/WebP) con respaldo JPEG; el CHECK de MIME permite los cinco tipos.

## 5. Correo transaccional

La doble confirmación exige enviar un enlace con token. Se recomienda un proveedor de correo transaccional con dominio propio autenticado (SPF, DKIM, DMARC). La base solo guarda el estado (`pending`, `active`, `bounced`) y la huella del token; el token en claro se genera en el backend, se envía y se descarta. Ver ADR-06.

## 6. Herramienta de migraciones

| Opción | Pros | Contras | Veredicto |
|---|---|---|---|
| Runner psql propio (`scripts/migrate.sh`) | Sin dependencias; probado aquí; ledger, checksum, lock, orden estricto | Mantenimiento propio | Referencia y CI |
| golang-migrate | Estándar de facto, binario único; mismo formato `NNNN_x.up/down.sql` | Dependencia externa | Recomendada para producción |
| Flyway / Liquibase | Ecosistema empresarial | Pesadas para este tamaño | No necesaria |
| ORM (Prisma, Alembic, etc.) | Integrado al código | Genera DDL que no controla triggers, constraint triggers ni privilegios | Descartada para el esquema; pueden coexistir como cliente |

**Recomendación:** mantener el formato actual (compatible) y usar golang-migrate en producción cuando se incorpore un pipeline de despliegue. Ver ADR-05 y `docs/09`.
