# Contract: Enlace Oficial de Pedido hacia WhatsApp (`whatsapp-order-deeplink`)

**Feature**: `035-shopping-cart-orders`
**Normative Standard**: RFC 3986 Percent-Encoding (`urllib.parse.quote(text, safe='')` / `encodeURIComponent(text)`)

---

## 1. Estructura de la URI Canónica

```text
https://wa.me/{PHONE_E164}?text={ENCODED_MESSAGE}
```

### 1.1 Resolución y Normalización de `{PHONE_E164}` (`FR-004`, `A-002`)

1. **Fuente primaria**: `published_payload -> 'whatsapp_channel' ->> 'phone_number'` de `zaven.storefront_pages` (`page_key = 'contacto'`).
2. **Normalización estricta**:
   - Se extraen exclusivamente dígitos (`0-9`).
   - Si tiene `12` dígitos e inicia en `573` → válido (`573XXXXXXXXX`).
   - Si tiene `10` dígitos e inicia en `3` → se antepone `57` (`573XXXXXXXXX`).
3. **Respaldo institucional automático**: Si la consulta falla o el valor almacenado no supera la normalización anterior, se utiliza sin error `DEFAULT_ZAVEN_PHONE` (`573009876543` / `settings.default_whatsapp_phone`).

---

## 2. Gramática e Invariantes del Mensaje en Texto Plano (`FR-004`, `SC-003`)

El texto previo a la codificación URI sigue exactamente estos **cuatro bloques ordenados**:

```text
Hola ZAVEN, quiero confirmar mi pedido:
Referencia: {ORDER_CODE}

{N}. {QTY} x {PRODUCT_NAME} ({COLOR_NAME} / {SIZE_LABEL}) — ${SUBTOTAL_COP_FMT} COP
...

Total del pedido: ${TOTAL_COP_FMT} COP
```

### Reglas de Formato

1. **`{ORDER_CODE}`**: Exactamente `12` caracteres `^ZVN-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$`.
2. **Formato monetario (`{SUBTOTAL_COP_FMT}`, `{TOTAL_COP_FMT}`)**:
   - Entero no negativo en pesos colombianos sin decimales, agrupado cada tres dígitos con punto (`.`), por ejemplo: `120000` → `120.000`, `1450000` → `1.450.000`.
3. **Codificación RFC 3986**:
   - Todos los espacios (`%20`), saltos de línea (`%0A`), tildes, `ñ`, y caracteres reservados (`&` → `%26`, `%` → `%25`, `#` → `%23`, `+` → `%2B`, `"` → `%22`, `/` → `%2F`) DEBEN codificarse porcentualmente de modo que `urllib.parse.unquote` / `decodeURIComponent` reconstruya byte a byte el texto original.
4. **Cota dura de longitud (`<= 2.000` caracteres)**:
   - La URL completa `https://wa.me/...` nunca excederá `2.000` caracteres.
   - Si con `20` líneas de nombres extensos la codificación porcentual superase `2.000` caracteres, el constructor trunca de forma determinista el `{PRODUCT_NAME}` de cada línea a `40` caracteres con elipsis (`…`) preservando siempre intactos `{ORDER_CODE}`, `{QTY}`, `{COLOR_NAME}`, `{SIZE_LABEL}`, `${SUBTOTAL_COP_FMT}` y `Total del pedido: ${TOTAL_COP_FMT} COP`.

---

## 3. Vector de Prueba Canónico

### Entrada

- Teléfono normalizado: `573009876543`
- Referencia: `ZVN-7K4M9P2X`
- Línea 1: `2` × `DISTORSIÓN & CAOS #1` (`Negro Asfalto` / `M`), precio unitario `120000`, subtotal `240000`
- Total: `240000`

### Texto Plano Esperado

```text
Hola ZAVEN, quiero confirmar mi pedido:
Referencia: ZVN-7K4M9P2X

1. 2 x DISTORSIÓN & CAOS #1 (Negro Asfalto / M) — $240.000 COP

Total del pedido: $240.000 COP
```

### Verificaciones de Contrato

- `url.startswith("https://wa.me/573009876543?text=")` → `True`
- `len(url) <= 2000` → `True`
- `"&CAOS"` sin codificar en query string → `False` (`%26` obligatorio para no romper parámetros de query en clientes móviles)
- `"#1"` sin codificar en query string → `False` (`%23` obligatorio para no truncar como fragmento URL)
- `unquote(url.split("?text=", 1)[1])` contiene exactamente `ZVN-7K4M9P2X`, `2 x DISTORSIÓN & CAOS #1 (Negro Asfalto / M) — $240.000 COP` y `Total del pedido: $240.000 COP`.
