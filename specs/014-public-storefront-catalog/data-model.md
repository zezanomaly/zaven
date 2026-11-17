# Data Model: Storefront Público y Catálogo Asistido (Fase 1)

**Feature**: `014-public-storefront-catalog`  
**Date**: 2026-10-30  
**Status**: Ready for Planning  

---

## 1. Visión General del Modelo de Dominio

El modelo de dominio para el Storefront Público de ZAVEN opera bajo una arquitectura de **lectura de alta fidelidad con aislamiento de seguridad**:
- **Consumo Público**: La interfaz web (Astro) y los visitantes no interactúan con tablas base de PostgreSQL directamente. Consumen exclusivamente **vistas de barrera de seguridad** (`zaven.v_public_*`) bajo el rol de base de datos de mínimos privilegios `zaven_web` (`REPEATABLE READ, READ ONLY`).
- **Escritura Pública Única**: El registro de interesados (`leads`) y la confirmación de doble opt-in se canalizan mediante funciones seguras con privilegios controlados (`SECURITY DEFINER`), garantizando la imposibilidad de enumeración de usuarios y la protección estricta de tokens conforme al Principio IV de la Constitución.

```mermaid
erDiagram
    COLLECTION ||--o{ PRODUCT : contains
    PRODUCT ||--|{ PRODUCT_VARIANT : offers
    PRODUCT ||--o{ MEDIA_ASSET : displays
    PRODUCT ||--o| SIZE_CHART : provides
    SIZE_CHART ||--|{ SIZE_CHART_ROW : details
    COLLECTION ||--o{ SUBSCRIPTION_LEAD : attracts
    PRODUCT_VARIANT ||--o{ SUBSCRIPTION_LEAD : notifies

    COLLECTION {
        string slug PK
        string name
        string description
        string launch_phase
        timestamp launch_at
        string cover_storage_key
        string cover_mobile_storage_key
    }

    PRODUCT {
        string slug PK
        string code UK
        string name
        string concept_summary
        string description
        bigint price_cop
        string fit_type_code
        string fabric_composition
        int fabric_weight_gsm
        string print_technique_code
        string availability_status
    }

    PRODUCT_VARIANT {
        string sku PK
        string product_slug FK
        string color_code
        string color_name
        string hex_code
        string size_code
        string availability_status
    }

    SIZE_CHART {
        string product_slug PK, FK
        string name
        numeric tolerance_cm
    }

    SIZE_CHART_ROW {
        string size_code PK
        numeric width_cm
        numeric length_cm
        int sort_order
    }

    MEDIA_ASSET {
        string storage_key PK
        string product_slug FK
        string role
        string color_code
        int position
        int width_px
        int height_px
        string alt_text
        boolean is_decorative
    }

    SUBSCRIPTION_LEAD {
        uuid public_id PK
        string email
        string purpose
        string collection_slug FK
        string sku FK
        string status
        bytea token_hash
        timestamp expires_at
        string privacy_policy_version
    }
```

---

## 2. Definición Detallada de Entidades

### 2.1 Colección (`Collection`)
Agrupación temática y cronológica de prendas de autor creadas bajo un concepto editorial o drop.

- **Atributos**:
  - `slug` (`text`, PK): Identificador único en formato kebab-case (`^[a-z0-9]+(?:-[a-z0-9]+)*$`). Longitud máxima de 80 caracteres.
  - `name` (`text`): Título comercial de la colección (ej. *"Drop Inaugural · Raíces"*).
  - `description` (`text`): Narrativa editorial y concepto de la colección.
  - `launch_at` (`timestamptz`): Fecha y hora oficial programada para el lanzamiento.
  - `launch_phase` (`text`): Estado operativo del lanzamiento. Restricción `CHECK (launch_phase IN ('upcoming', 'live'))`.
    - `upcoming`: Colección en fase de anuncio. Expone fecha estimada y formulario *"Avísame al lanzar"*, sin listar prendas.
    - `live`: Colección activa. Expone la cuadrícula de prendas explorables y botón de compra asistida.
  - `cover_storage_key` (`text`): Identificador del activo multimedia en Cloudinary para la portada de escritorio (`cover_desktop`).
  - `cover_alt_text` (`text`): Texto descriptivo accesible para lectores de pantalla.
  - `cover_mobile_storage_key` (`text`): Identificador del activo para portada móvil en relación de aspecto vertical.
  - `cover_mobile_alt_text` (`text`): Texto accesible para la versión móvil.

---

### 2.2 Prenda / Producto (`Product`)
Objeto central del catálogo que encarna una camiseta de autor con obra gráfica original.

- **Atributos**:
  - `slug` (`text`, PK): Identificador URL amigable único (ej. `camiseta-totem-espiritual`).
  - `code` (`text`, UK): Código de referencia comercial interno (ej. `ZAV-001`).
  - `name` (`text`): Nombre comercial de la pieza.
  - `concept_summary` (`text`): Resumen conceptual de una línea para tarjetas de catálogo y metadatos SEO.
  - `description` (`text`): Manifiesto y narrativa extendida de la obra gráfica.
  - `collection_slug` (`text`, FK): Referencia a la colección madre (Supuesto S-01: Una prenda = una sola colección).
  - `collection_name` (`text`): Nombre legible de la colección para navegación en migas de pan.
  - `fit_type_code` (`text`): Identificador del corte textil (`'regular'`, `'oversize'`).
  - `fit_type_name` (`text`): Etiqueta comercial legible del corte (ej. *"Oversize Fit"*).
  - `fabric_composition` (`text`): Mezcla textil técnica (ej. *"100% Algodón Peinado de Fibra Larga"*).
  - `fabric_weight_gsm` (`integer`): Gramaje de la tela expresado en gramos por metro cuadrado (ej. `240`).
  - `print_technique_code` (`text`): Técnica de fijación gráfica (`'serigrafia'`, `'dtf'`).
  - `print_technique_name` (`text`): Nombre legible de la técnica (ej. *"Serigrafía a 5 tintas base agua"*).
  - `print_placement` (`text`): Ubicación de la estampa (ej. *"Espalda completa + isotipo en pecho izquierdo"*).
  - `care_instructions` (`text`): Recomendaciones técnicas de lavado y conservación.
  - `price_cop` (`bigint`): Precio final de venta en pesos colombianos (COP), mayor a cero.
  - `availability_status` (`text`): Indicador de existencias agregadas:
    - `'available'`: Al menos una variante tiene unidades disponibles.
    - `'low_stock'`: Últimas unidades disponibles en el inventario consolidado.
    - `'sold_out'`: Sin existencias en ninguna variante.
  - `available_sizes` (`text[]`): Matriz de códigos de tallas actualmente con inventario (`['S', 'M', 'L']`).
  - `colors` (`jsonb`): Colección de colores con sus metadatos (`code`, `name`, `hex_code`).

---

### 2.3 Variante de Prenda (`ProductVariant`)
Unidad mínima de inventario comercializable resultante de la combinación de una prenda, un color y una talla.

- **Atributos**:
  - `sku` (`text`, PK): Identificador comercial estándar único (ej. `ZAV-TOT-NEG-M`).
  - `product_slug` (`text`, FK): Enlace a la prenda padre.
  - `color_code` (`text`): Código del color en kebab-case (ej. `negro-asfalto`).
  - `color_name` (`text`): Denominación visual del color (ej. *"Negro Asfalto"*).
  - `hex_code` (`text`): Representación hexadecimal del color (`#111110`).
  - `size_code` (`text`): Código estandarizado de la talla (`'XS'`, `'S'`, `'M'`, `'L'`, `'XL'`, `'XXL'`).
  - `size_label` (`text`): Etiqueta visual de la talla.
  - `size_sort_order` (`smallint`): Prioridad de ordenación ergonómica en el selector visual.
  - `availability_status` (`text`): Estado de disponibilidad de la variante:
    - `'in_stock'`: Existencias $\ge 1$. Habilita botón "Comprar por WhatsApp".
    - `'out_of_stock'`: Existencias $= 0$. Activa botón "Agotado · Avísame cuando regrese".
- **Mapeo a Schema.org (`ItemAvailability`)**:
  - `in_stock` $\rightarrow$ `https://schema.org/InStock`
  - `out_of_stock` $\rightarrow$ `https://schema.org/OutOfStock`
  - Colección `upcoming` $\rightarrow$ `https://schema.org/PreOrder`

---

### 2.4 Guía de Tallas (`SizeChart` y `SizeChartRow`)
Definición de las medidas reales corporales y de patronaje de la prenda en centímetros.

- **Atributos**:
  - `product_slug` (`text`, PK, FK): Prenda vinculada.
  - `size_chart_name` (`text`): Nombre técnico de la tabla de medidas.
  - `tolerance_cm` (`numeric(3,1)`): Margen de tolerancia de confección en cm (ej. `1.5`).
  - `rows` (`list[SizeChartRow]`): Dimensiones por talla:
    - `size_code` (`text`): Código de talla (`'XS'` a `'XXL'`).
    - `size_label` (`text`): Etiqueta legible.
    - `width_cm` (`numeric(4,1)`): Ancho de pecho medido de sisa a sisa en centímetros planos (ej. `58.0`).
    - `length_cm` (`numeric(4,1)`): Largo total de torso medido desde el hombro hasta el dobladillo (ej. `74.0`).
    - `sort_order` (`smallint`): Orden para despliegue tabular.

---

### 2.5 Activo Multimedia (`MediaAsset`)
Recurso fotográfico o gráfico alojado en Cloudinary con entrega optimizada mediante CDN global y roles funcionales específicos.

- **Atributos**:
  - `storage_key` (`text`, PK): Clave de almacenamiento en Cloudinary bajo el prefijo `zaven/` (ej. `zaven/products/totem/print_detail_01`).
  - `product_slug` (`text`, FK): Prenda a la que pertenece el activo.
  - `role` (`text`): Rol semántico y funcional en la interfaz:
    - `cover_desktop`: Portada apaisada de alta resolución para cabeceras y tarjetas en escritorio.
    - `cover_mobile`: Portada vertical con encuadre para dispositivos móviles y tarjetas compactas.
    - `fabric_detail`: Macrofotografía de tejido que exhibe gramaje, textura y confección.
    - `print_detail`: Macrofotografía de alta resolución ($\ge 1600\times 1600\text{px}$) de la obra gráfica, vinculada al visor modal de zoom interactivo.
    - `fit_reference`: Plano técnico o *flat lay* de silueta y caída.
    - `editorial`: Fotografía con modelo y estilo del lookbook.
  - `color_code` (`text`, nullable): Código de color para alternar fotografías al conmutar variantes.
  - `position` (`smallint`): Orden de despliegue dentro de la galería del producto.
  - `mime_type` (`text`): Formato original del archivo (`image/webp`, `image/avif`, `image/jpeg`, `image/png`).
  - `width_px` (`integer`): Ancho nativo en píxeles.
  - `height_px` (`integer`): Alto nativo en píxeles.
  - `alt_text` (`text`): Texto alternativo descriptivo no nulo (salvo `is_decorative = true` según restricción `ck_media_assets_alt_text_or_decorative`).
  - `is_decorative` (`boolean`): Banderín para activos puramente ornamentales.

---

### 2.6 Interesado / Suscripción (`SubscriptionLead`)
Registro de contacto voluntario para recibir avisos de nuevos drops o alertas de reposición de existencias, bajo estricto cumplimiento de la Ley 1581 de 2012 (Habeas Data).

- **Atributos**:
  - `public_id` (`uuid`, PK): Identificador opaco generado para operaciones externas (baja, anonimización).
  - `email` (`text`): Correo electrónico del interesado en minúsculas y normalizado.
  - `full_name` (`text`, nullable): Nombre comercial proporcionado por el usuario.
  - `purpose` (`text`): Finalidad declarada del consentimiento:
    - `'launch_notification'`: Interés en una colección clasificada como `upcoming`.
    - `'restock_notification'`: Solicitud de aviso ante reposición de una variante agotada (`sku`).
    - `'newsletter'`: Boletín periódico de novedades de marca.
  - `collection_slug` (`text`, nullable, FK): Colección asociada a la notificación de lanzamiento.
  - `sku` (`text`, nullable, FK): SKU específico asociado a la alerta de reposición.
  - `status` (`text`): Estado del ciclo de vida de la suscripción:
    - `'pending'`: Registrado en formulario público; esperando confirmación en correo.
    - `'confirmed'`: Suscripción activada mediante validación exitosa de token en < 48 horas.
    - `'unsubscribed'`: Baja voluntaria solicitada por el interesado.
    - `'anonymized'`: Datos personales destruidos en cumplimiento del derecho al olvido.
  - `token_hash` (`bytea`): Digest criptográfico SHA-256 binario del token URL-safe de 32 bytes (nunca en texto claro).
  - `expires_at` (`timestamptz`): Límite de caducidad del token (marca temporal de creación + 48 horas).
  - `privacy_policy_version` (`text`): Versión de la política de tratamiento de datos aceptada (ej. `"2026-10-v1"`).
  - `created_at` (`timestamptz`): Marca de tiempo de registro inicial.
  - `confirmed_at` (`timestamptz`, nullable): Marca de tiempo de activación efectiva.

---

## 3. Máquina de Estados y Ciclo de Vida del Doble Opt-in

```mermaid
stateDiagram-v2
    [*] --> FormularioPublico : Visitante completa email + acepta Ley 1581
    FormularioPublico --> VerificacionAntiBot : Validación honeypot + rate limit
    VerificacionAntiBot --> DescarteSilencioso : Honeypot lleno o > 5 req/min
    DescarteSilencioso --> HTTP202Simulado : Retorna 202 sin persistir ni enviar email
    HTTP202Simulado --> [*]

    VerificacionAntiBot --> Pending : Token 32 bytes generado + hash SHA-256 guardado
    Pending --> BackgroundTaskEmail : Tarea en segundo plano encola correo
    BackgroundTaskEmail --> HTTP202Real : Retorna 202 Accepted (< 200ms)
    
    Pending --> Confirmed : POST /v1/leads/confirm (token válido en <= 48h)
    Pending --> Expired : Pasan > 48 horas sin confirmar
    Expired --> Depurado : Tarea de limpieza semanal borra registro
    Depurado --> [*]

    Confirmed --> Unsubscribed : POST /v1/leads/unsubscribe (baja voluntaria)
    Confirmed --> Anonymized : anonymize_lead(public_id) (derecho al olvido)
    Unsubscribed --> Anonymized : Solicitud formal de supresión de datos
    Anonymized --> [*]
```
