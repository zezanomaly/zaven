# 04 · Modelos conceptual, lógico y físico; normalización (entregables 4, 5 y 6)

## 1. Los tres niveles y cómo se producen

| Nivel | Contenido | Archivo | Origen |
|---|---|---|---|
| Conceptual | Entidades de negocio y relaciones, sin atributos | `diagrams/conceptual.mmd` | Manual: describe el negocio, no el esquema |
| Lógico | Atributos de negocio, claves, cardinalidades con verbo, tipos lógicos | `diagrams/logical.mmd` | Generado desde el esquema real |
| Físico | Todas las columnas, tipos PostgreSQL, PK, FK, UK, nulabilidad | `diagrams/physical.mmd` | Generado desde el esquema real |

Los diagramas lógico y físico no se dibujan a mano: `scripts/gen_docs_from_schema.py` los produce desde `db/audit/expected_schema.json` y `--check` falla en CI si lo versionado difiere. Un diagrama dibujado a mano se desactualiza en la primera migración. Los tres se ven en `docs/diagramas-er.html`.

Regenerar: `scripts/render_diagrams.sh` (requiere mermaid-cli).

## 2. Modelo conceptual (resumen)

- Una **colección** agrupa **piezas**; una pieza se ofrece en **variantes** (color x talla).
- Cada variante tiene una **existencia** que se explica por **movimientos**.
- Una pieza se mide con una **guía de tallas** que define **medidas** por talla, tiene un **corte** y una **técnica de impresión**, y se ilustra con **imágenes**.
- Un **interesado** otorga **autorizaciones** (suscripciones), opcionalmente ligadas a una colección.
- Los **cambios auditados** registran la historia de las demás entidades.

## 3. Del conceptual al lógico: decisiones de modelado

| Decisión | Alternativa descartada | Motivo |
|---|---|---|
| `Variante` es entidad propia con SKU | Columnas `stock_s`, `stock_m`... en la pieza | Una columna por talla viola la 1FN (grupo repetitivo), impide nuevas tallas sin migrar y no permite stock por color |
| Existencia separada de movimiento | Solo una columna `stock` editable | La columna editable pierde el historial; el libro mayor permite reconstruir y auditar. La tabla de existencias es un estado derivado y eficiente |
| Guía de tallas como entidad | Medidas dentro de la pieza | Varias piezas comparten guía (mismo molde); duplicar medidas rompe la 3FN |
| Corte y técnica como tablas de referencia | Texto libre | Evita variantes ortográficas ("oversize", "Oversized") y permite integridad referencial |
| Imagen separada de su uso en la pieza | URL en la pieza | La misma imagen puede servir de portada de colección y de galería; además guarda metadatos y huella |
| Suscripción separada del interesado | Columnas de consentimiento en el interesado | Un interesado tiene varias autorizaciones con finalidades, fechas y versiones de política distintas; el consentimiento es un hecho con fecha, no un atributo de la persona |

## 4. Dependencias funcionales y normalización

Notación: `A -> B` significa que A determina B.

| Tabla | Clave | Dependencias relevantes | Forma normal alcanzada |
|---|---|---|---|
| `products` | `id`; candidatas `code`, `slug`, (`collection_id`,`name`) | `id -> todos los atributos`; `code <-> slug <-> id` (claves candidatas, no dependencias parciales) | 3FN y FNBC |
| `product_variants` | `id`; candidata (`product_id`,`color_id`,`size_id`) | `sku` se deriva de (código de pieza, código de color, código de talla); está almacenado y no puede editarse (ver 4.1) | 3FN; desnormalización controlada |
| `size_chart_measurements` | (`size_chart_id`,`size_id`) | `(size_chart_id, size_id) -> length_cm, width_cm` | 3FN y FNBC |
| `products` -> medidas | pieza -> `size_chart_id` -> medidas | Las medidas dependen de la guía, no de la pieza; por eso están en su propia tabla | Evita dependencia transitiva `pieza -> guía -> medida` |
| `inventory_levels` | `variant_id` | `variant_id -> on_hand, low_stock_threshold` | 3FN; `on_hand` es derivado (4.2) |
| `leads` | `id`; candidatas `email`, `public_id` | `email -> full_name` | 3FN y FNBC |
| `subscriptions` | `id`; candidata (`lead_id`,`purpose`,`collection_id`) | La finalidad determina si hay colección (CHECK) | 3FN |
| Referencias (`sizes`, `colors`...) | `id`; candidata `code` | `code -> name` y viceversa | FNBC |

### 4.1 Desnormalización deliberada: `product_variants.sku`

El SKU es función de tres valores que viven en otras tablas. Almacenarlo duplica información, pero se justifica porque (a) el SKU es un identificador de negocio que se imprime en etiquetas, guías y hojas de cálculo y debe ser estable aunque cambie el nombre; (b) se busca por él constantemente; (c) el riesgo de inconsistencia se elimina porque lo calcula un trigger (`trg_product_variants_before_insert_derive_sku`) y otro impide modificar la identidad de la variante (`..._before_update_immutable_identity`). Los códigos de pieza, color y talla son inmutables por trigger. Coste: cero escrituras manuales; beneficio: búsqueda por clave única.

### 4.2 Desnormalización deliberada: `inventory_levels.on_hand`

El saldo es la suma de los movimientos. Se almacena para leer en tiempo constante y para poder aplicar `CHECK (on_hand >= 0)`. Un trigger SECURITY DEFINER lo actualiza al insertar un movimiento, con bloqueo de fila, y nadie más tiene permiso de escribirlo. Prueba de consistencia: `03_inventory` y la consulta Q15 recalculan el saldo corriente desde el libro y lo comparan.

### 4.3 Lo que no se normalizó, y por qué es correcto

- `products.fabric_composition`, `care_instructions`, `print_placement` son texto libre por pieza. Se evaluó una tabla de composiciones; no hay evidencia de reutilización y normalizar texto libre solo añade uniones. Revisar si el negocio estandariza composiciones.
- `subscriptions.capture_source` es texto con CHECK de formato, no tabla: es una etiqueta de analítica abierta a nuevos orígenes sin migración.

## 5. Notas de cardinalidad

Las cardinalidades del lógico salen de la nulabilidad y de las restricciones únicas, no de una interpretación manual: una FK `NOT NULL` es participación obligatoria; una FK cubierta por UNIQUE es 1:1. Por eso `inventory_levels.variant_id` aparece 1:1 con la variante. Los supuestos S-01 (colección 1:N pieza) y S-04 (precio vigente único) están en `docs/01`.

## 6. Regenerar diagramas

```
scripts/render_diagrams.sh          # esquema -> .mmd -> .svg -> docs/diagramas-er.html
scripts/gen_docs_from_schema.py --check   # lo usa el pipeline de pruebas
```
