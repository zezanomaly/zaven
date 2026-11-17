# Demo Mode Contract: Simulación Completa en Navegador

**Almacenamiento**: `sessionStorage` | **Espacio de nombres**: `zaven_demo_*`

El Modo Demostración permite operar el 100% de los flujos del panel administrativo sin requerir conexión a internet ni servidor backend activo.

---

## 1. Claves de Persistencia en `sessionStorage`

| Clave | Tipo | Contenido |
|---|---|---|
| `zaven_demo_active` | `boolean` | `'true'` cuando el usuario navega en modo demo |
| `zaven_demo_collections` | `JSON Array` | Lista de colecciones simuladas |
| `zaven_demo_products` | `JSON Array` | Lista de piezas y borradores |
| `zaven_demo_variants` | `JSON Array` | Lista de variantes con SKU derivado |
| `zaven_demo_inventory_levels` | `JSON Array` | Existencias actuales derivadas |
| `zaven_demo_movements` | `JSON Array` | Historial inmutable de movimientos |
| `zaven_demo_leads` | `JSON Array` | Lista de interesados y consentimientos |
| `zaven_demo_size_charts` | `JSON Array` | Tablas de tallas y medidas por prenda |
| `zaven_demo_audit_log` | `JSON Array` | Bitácora de eventos simulados |
| `zaven_demo_initialized` | `string` | Timestamp ISO de la inicialización |

---

## 2. Dataset Semilla Inicial (Representativo ZAVEN)

### 2.1 Colecciones Semilla
1. **Drop 01 - Distorsión** (`slug: 'distorsion'`):
   - Estado: `published`
   - `launch_at`: Fecha hace 14 días (en vivo).
2. **Drop 02 - Ideas en Movimiento** (`slug: 'ideas-en-movimiento'`):
   - Estado: `upcoming`
   - `launch_at`: Fecha en +7 días (cuenta regresiva activa en el Dashboard).
3. **Archivo Cápsula Cero** (`slug: 'capsula-cero'`):
   - Estado: `archived`
   - `launch_at`: Fecha de hace 6 meses.
4. **Drop 03 - Trazos Urbanos** (`slug: 'trazos-urbanos'`):
   - Estado: `draft`
   - `launch_at`: `null`.

### 2.2 Piezas Semilla
1. **Camiseta Distorsión Óptica** (`code: 'DRP01-TEE01'`):
   - Colección: Drop 01. Estado: `published`.
   - Precio: $125.000 COP. Ficha verificada: sí. Portada: sí.
   - Variantes activas: Negro (S, M, L, XL), Blanco (S, M, L).
2. **Buzo Ideas en Movimiento** (`code: 'DRP02-HD01'`):
   - Colección: Drop 02. Estado: `draft`.
   - Ficha verificada: no. Faltan medidas de talla XL y falta imagen de portada.
   - **Caso de prueba 422**: Al intentar publicarlo, el mock detona `error.details.missing` indicando `cover_image` y `size_chart_measurements`.
3. **Camiseta Tipografía Expresiva** (`code: 'DRP01-TEE02'`):
   - Colección: Drop 01. Estado: `published`.
   - Stock crítico: Variante Negro-S tiene existencia = 2 unidades (umbral 5).

### 2.3 Inventario y Saldo Crítico
- `ZVN-DRP01-TEE02-NEG-S`: `on_hand: 2`, `low_stock_threshold: 5` (alerta de stock crítico en el Dashboard).
- **Caso de prueba 409**: Registrar movimiento de merma (`write_off`) con cantidad `-5` detona HTTP 409 `insufficient_stock`.

### 2.4 Interesados y Habeas Data
- 15 suscriptores confirmados en Drop 02.
- 1 suscriptor con payload malicioso en nombre: `=cmd|'/C calc'!A0` para probar que la exportación CSV lo neutralice a `'=cmd...`.
- Caso de prueba de anonimización: pulsar "Anonimizar interesado" en un suscriptor sustituye su correo por `anonimo_XXXX@anon.zaven.co` y nombre por `[TITULAR SUPRIMIDO]`.

---

## 3. Acciones Especiales de Demostración

- **Botón "Restablecer datos demo"**: Ubicado en la barra superior cuando el modo demo está activo. Ejecuta `sessionStorage.removeItem()` de todas las claves `zaven_demo_*` y vuelve a sembrar el fixture inicial.
- **Selector de Modo Demo en Acceso**: Switch o enlace rápido "Acceder en Modo Demostración sin credenciales" que inicia sesión inmediata como `demo@zaven.co`.
