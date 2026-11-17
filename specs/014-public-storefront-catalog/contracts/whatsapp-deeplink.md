# Contract: Deep-Link de Compra Asistida por WhatsApp

**Feature**: `014-public-storefront-catalog`  
**Date**: 2026-10-30  
**Status**: Approved  

---

## 1. Propósito y Alcance

Este contrato define la sintaxis, parámetros, reglas de codificación y comportamiento de cliente para el botón de conversión principal **"Comprar por WhatsApp"** en las fichas técnicas de producto de ZAVEN (`/productos/[slug]`).

Dado que la Fase 1 opera bajo un modelo de **Venta Asistida y Personalizada**, el deep-link actúa como el puente transaccional entre el catálogo web público y la atención comercial humana vía WhatsApp Business.

---

## 2. Especificación de la URI Canónica

### 2.1 Estructura General
El enlace DEBE generarse bajo el dominio canónico universal de WhatsApp (`wa.me`):

```text
https://wa.me/{country_code}{merchant_phone}?text={encoded_message}
```

### 2.2 Componentes del Enlace

| Parámetro | Tipo | Formato / Restricción | Ejemplo |
|---|---|---|---|
| `country_code` | Numérico | Código de país estándar E.164 sin prefijo `+` ni ceros iniciales. Para Colombia: `57`. | `57` |
| `merchant_phone` | Numérico | Número de teléfono celular comercial de 10 dígitos asignado a atención al cliente. | `3001234567` |
| `text` | Alfanumérico URL-encoded | Mensaje estructurado predeterminado codificado en UTF-8 con espacios representados como `%20`. | `Hola%20ZAVEN...` |

---

## 3. Plantilla y Sustitución de Parámetros

### 3.1 Plantilla de Texto en Claro
```text
Hola ZAVEN, quiero comprar la prenda {product_name} (SKU: {sku}) en color {color_name} y talla {size_code}. ¿Tienen disponibilidad?
```

### 3.2 Reglas de Sustitución

1. `{product_name}`: Nombre comercial exacto de la prenda (ej. `Camiseta Tótem`).
2. `{sku}`: Código SKU único de la variante seleccionada activamente (ej. `ZAV-TOT-BLK-M`).
3. `{color_name}`: Nombre del color seleccionado (ej. `Negro Asfalto`).
4. `{size_code}`: Código de la talla seleccionada (ej. `M`).

### 3.3 Reglas de Codificación URL (UTF-8)
- Todos los caracteres especiales (tildes, signos de interrogación `¿`, dos puntos `:`, paréntesis `(`, `)`) DEBEN ser codificados mediante `encodeURIComponent()`.
- Los espacios en blanco DEBEN representarse como `%20` (o `+`).

### 3.4 Ejemplo Completo de URI Generada
```text
https://wa.me/573001234567?text=Hola%20ZAVEN%2C%20quiero%20comprar%20la%20prenda%20Camiseta%20T%C3%B3tem%20(SKU%3A%20ZAV-TOT-BLK-M)%20en%20color%20Negro%20Asfalto%20y%20talla%20M.%20%C2%BFTienen%20disponibilidad%3F
```

---

## 4. Comportamiento de Cliente y Navegación

### 4.1 Apertura en Nueva Ventana
- El enlace DEBE configurarse obligatoriamente con los siguientes atributos HTML en la etiqueta `<a>`:
  ```html
  <a
    href="https://wa.me/573001234567?text=..."
    target="_blank"
    rel="noopener noreferrer"
    class="btn-primary-whatsapp"
    aria-label="Comprar Camiseta Tótem en color Negro Asfalto talla M por WhatsApp"
  >
    Comprar por WhatsApp
  </a>
  ```
- **Justificación**:
  - `target="_blank"` garantiza que el comprador en escritorio mantenga abierta la ficha técnica de producto con la guía de tallas y fotos como referencia durante la conversación.
  - `rel="noopener noreferrer"` previene vulnerabilidades de *reverse tabnabbing* y protege el contexto de la aplicación.
  - En dispositivos móviles inteligentes (iOS y Android), el sistema operativo intercepta automáticamente el dominio `wa.me` y realiza la transferencia fluida a la aplicación nativa instalada de WhatsApp.

### 4.2 Ergonomía y Accesibilidad
- El botón "Comprar por WhatsApp" DEBE tener una altura y área táctil mínima de **44x44 píxeles** (`--min-touch-target: 44px`).
- El contraste cromático del botón DEBE satisfacer WCAG 2.2 AA.

### 4.3 Estados de Disponibilidad
1. **Variante Disponible (`availability_status == 'in_stock'`)**:
   - El botón "Comprar por WhatsApp" se encuentra habilitado con la URI precalculada correspondiente a la variante activa.
2. **Variante Agotada (`availability_status == 'out_of_stock'`)**:
   - El botón de WhatsApp se oculta o deshabilita visualmente.
   - Es reemplazado de inmediato por el botón secundario: **"Agotado · Avísame cuando regrese"**, el cual abre el modal de suscripción de reposición con el SKU preseleccionado.
3. **Catálogo Próximo (`launch_phase == 'upcoming'`)**:
   - No expone botón de compra. En su lugar, presenta el formulario de suscripción al drop: **"Sé el primero en tenerla · Avísame al lanzar"**.
