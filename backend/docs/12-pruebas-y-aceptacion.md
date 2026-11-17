# 12 · Casos de prueba y criterios de aceptación (entregable 12)

## 1. Estrategia

| Nivel | Qué prueba | Dónde | Cuándo |
|---|---|---|---|
| Esquema | Que las migraciones suben y bajan, que no hay deriva y que se cumplen las reglas de diseño | `migrate.sh`, `audit_schema.sh`, `check_drift.sh` | Cada cambio |
| Reglas de integridad | Que cada restricción rechaza lo inválido y acepta lo válido | `db/tests/01` a `07` | Cada cambio |
| Concurrencia | Que dos sesiones simultáneas no corrompen el inventario | `db/tests/concurrency.sh` | Cada cambio |
| Seguridad | Que cada rol puede lo que debe y nada más | `db/tests/06_security.sql` | Cada cambio |
| Consultas | Que el catálogo corre con el rol previsto sobre datos de muestra | `scripts/run_queries.py` | Cada cambio |
| Rendimiento | Que un índice se justifica con evidencia | `scripts/bench_indexes.py` | Al proponer un índice |

Cada prueba verifica tanto el caso feliz como el rechazo esperado. Una regla que solo se prueba "aceptando" no está probada.

## 2. Ejecución

```
scripts/run_tests.sh      # recrea la base desechable y ejecuta TODO el pipeline
```

Secuencia: roles, base nueva, migraciones y verificación del ledger, 7 archivos de pruebas, concurrencia, documentación generada vigente, auditoría de esquema y su autoprueba, bajada a cero y subida, detección de deriva, carga de datos de muestra y catálogo de consultas con su rol. Termina en `TODO OK` o falla en el primer paso roto.

Resultado de la última ejecución completa: 185 aserciones (184 en SQL y 1 de concurrencia), auditoría sin hallazgos de error o aviso, autoprueba de la auditoría detectando A1 a A9, ida y vuelta de migraciones sin deriva y 23 consultas ejecutadas con su rol.

## 3. Mapa de pruebas a reglas

| Archivo | Aserciones | Reglas cubiertas | Ejemplos de casos |
|---|---|---|---|
| `01_constraints.sql` | 41 | R-01 a R-05, R-08, R-09 | Slug inválido y con mayúsculas rechazados; precio 0 rechazado; SKU derivado y luego inmutable; SKU fuera de convención rechazado; medio no decorativo sin texto alternativo rechazado |
| `02_publication_integrity.sql` | 17 | R-06, R-07 | Pieza completa se publica; publicar sin variantes activas, sin portada o con guía sin todas las tallas falla al confirmar; archivar una pieza publicada es válido; borrar una pieza publicada completa en cascada es válido; la vista de preparación lista lo que falta |
| `03_inventory.sql` | 23 | R-11 a R-16 | Toda variante nace con nivel en 0; `initial_stock`, `write_off` y `adjustment` actualizan el saldo; merma positiva, delta 0 y motivo desconocido rechazados; un saldo negativo se rechaza y no deja rastro; UPDATE, DELETE y TRUNCATE del libro bloqueados; variante con historial no se borra; el libro concilia con los niveles |
| `04_leads.sql` | 35 | R-17 a R-24 | Alta directa activa; correo normalizado (recorte y minúsculas); repetir devuelve `already_active` sin sobrescribir la evidencia original; token desconocido, reutilizado o vencido no confirma; baja repetida inocua; re-alta renueva la evidencia; anonimizar reemplaza datos personales, da de baja las suscripciones y una segunda vez devuelve falso |
| `05_audit.sql` | 16 | R-27 a R-29 | Un UPDATE sin cambio de datos no se registra; sin `zaven.actor` se usa el usuario de sesión; los cambios de una transacción comparten `transaction_id`; el correo y el hash del token quedan enmascarados; la supresión se registra sin exponer el dato; UPDATE, DELETE y TRUNCATE de la bitácora bloqueados |
| `06_security.sql` | 33 | R-25, R-30 | PUBLIC sin privilegios; `zaven_web` no lee tablas ni la bitácora; `zaven_admin` no escribe `on_hand`; `zaven_analyst` no ve correos; toda SECURITY DEFINER fija `search_path` |
| `07_views.sql` | 19 | R-26 | Solo colecciones publicadas (en vivo o próximas); las piezas, variantes, imágenes y guías de una colección futura no se exponen; disponibilidad `available`, `low_stock` o `sold_out` según el inventario; variantes inactivas y colecciones archivadas ocultas |
| `concurrency.sh` | 1 | R-15 | Dos sesiones intentan vender la última unidad: una tiene éxito, otra es rechazada, el saldo queda en 0 |

## 4. Criterios de aceptación de la fase 1

La fase se considera aceptada cuando se cumplen todos:

| ID | Criterio | Cómo se verifica |
|---|---|---|
| CA-01 | `run_tests.sh` termina en `TODO OK` desde una base vacía | Ejecución en CI |
| CA-02 | Migraciones reversibles: bajar a cero y subir produce el mismo esquema | Deriva = 0 tras la ida y vuelta |
| CA-03 | Auditoría de esquema: 0 errores y 0 avisos sin justificar | `audit_schema.sh` |
| CA-04 | La autoprueba de la auditoría detecta los 9 defectos inyectados | `audit_schema.sh --self-test` |
| CA-05 | Cada regla R-01 a R-30 tiene al menos una prueba que falla si se rompe | Mapa de la sección 3; revisión manual por el equipo |
| CA-06 | Ningún rol de aplicación tiene privilegios que no necesite | Prueba 06 y matriz de `docs/11` |
| CA-07 | La web pública no accede a ninguna tabla | Prueba 06 |
| CA-08 | Ningún dato personal aparece en la bitácora | Prueba 05 |
| CA-09 | Todo índice adicional tiene evidencia o justificación de integridad | `docs/07` y `evidencia-indices.txt` |
| CA-10 | La documentación generada coincide con el esquema | `gen_docs_from_schema.py --check` |
| CA-11 | Se probó la restauración desde copia en un entorno aparte | Prueba trimestral y previa al lanzamiento (`docs/11` §5); no se verifica automáticamente |
| CA-12 | Las decisiones abiertas de `docs/01` §6 están contestadas o aceptadas explícitamente | Reunión con el negocio |

CA-05, CA-11 y CA-12 requieren intervención humana y no están cubiertos por la ejecución automática.

## 5. Limitaciones conocidas de las pruebas

- Las pruebas SQL corren en una transacción revertida salvo la de concurrencia, que usa `COMMIT` reales y limpia sus datos desactivando triggers de usuario solo para ese borrado. Es la única excepción y está confinada a la base desechable.
- La prueba de concurrencia cubre una condición de carrera (la última unidad), no una carga sostenida.
- No se miden rendimiento ni capacidad con carga representativa del lanzamiento. El volumen de v1 lo hace improbable como problema, pero una prueba de carga sobre las funciones públicas con el pooler real es recomendable antes del lanzamiento.
- Las pruebas de seguridad verifican privilegios de base de datos. No sustituyen una revisión de la capa de aplicación (autenticación del backoffice, limitación de tasa del formulario, protección contra bots).
