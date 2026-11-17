---
version: 1.0-propuesta
name: ZAVEN Visual Language
description: "Sistema de lenguaje visual propuesto para ZAVEN, marca de moda urbana ilustrada. La identidad combina superficies oscuras, marfil cálido, naranja de alto impacto, tipografía geométrica y contundente, fotografía editorial y recursos gráficos experimentales. El sistema está diseñado para expresar pensamiento en movimiento, creatividad, individualidad y ruptura con lo convencional, sin sacrificar la legibilidad ni la usabilidad del comercio electrónico. Los tokens aquí definidos son una base de trabajo y deben aprobarse antes de tratarse como especificaciones corporativas definitivas."

colors:
  action: "#F4511E"
  action-hover: "#D64016"
  action-pressed: "#B93312"
  on-action: "#111110"
  brand-ivory: "#F3EEE5"
  ink: "#151513"
  ink-deep: "#0A0A09"
  ink-soft: "#222220"
  canvas-dark: "#111110"
  canvas-dark-soft: "#1A1A18"
  canvas-cream: "#F3EEE5"
  canvas-paper: "#E8E0D4"
  canvas-stone: "#D7D0C5"
  text-primary-dark: "#F3EEE5"
  text-secondary-dark: "#BEB8AE"
  text-primary-light: "#171715"
  text-secondary-light: "#57534D"
  hairline-dark: "#3A3935"
  hairline-light: "#CEC5B8"
  divider-dark: "#292926"
  divider-light: "#DAD2C7"
  field-border-dark: "#5B5750"
  field-border-light: "#BDB3A5"
  link-dark: "#FF7448"
  link-light: "#B93816"
  accent-cream: "#F3EEE5"
  accent-orange-soft: "#FF8A62"
  focus: "#FF8A62"
  error: "#D83B32"
  success: "#367858"
  disabled-ink-dark: "#77736D"
  disabled-ink-light: "#918A80"
  white: "#FFFFFF"
  black: "#000000"

typography:
  display-xl:
    fontFamily: "Montserrat, Arial, sans-serif"
    fontSize: 76px
    fontWeight: 700
    lineHeight: 0.92
    letterSpacing: "-0.025em"
  display-lg:
    fontFamily: "Montserrat, Arial, sans-serif"
    fontSize: 56px
    fontWeight: 700
    lineHeight: 0.98
    letterSpacing: "-0.02em"
  display-md:
    fontFamily: "Montserrat, Arial, sans-serif"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 1.0
    letterSpacing: "-0.015em"
  display-brush:
    fontFamily: "ZAVEN Custom Lettering, Montserrat, Arial, sans-serif"
    fontSize: 64px
    fontWeight: 700
    lineHeight: 0.95
    letterSpacing: "-0.02em"
  heading-xl:
    fontFamily: "Montserrat, Arial, sans-serif"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.025em"
  heading-lg:
    fontFamily: "Montserrat, Arial, sans-serif"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  heading-md:
    fontFamily: "Montserrat, Arial, sans-serif"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  heading-sm:
    fontFamily: "Montserrat, Arial, sans-serif"
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "0"
  heading-card:
    fontFamily: "Montserrat, Arial, sans-serif"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "0"
  lead:
    fontFamily: "Montserrat, Arial, sans-serif"
    fontSize: 20px
    fontWeight: 300
    lineHeight: 1.5
    letterSpacing: "0"
  body:
    fontFamily: "Montserrat, Arial, sans-serif"
    fontSize: 16px
    fontWeight: 300
    lineHeight: 1.55
    letterSpacing: "0"
  body-compact:
    fontFamily: "Montserrat, Arial, sans-serif"
    fontSize: 14px
    fontWeight: 300
    lineHeight: 1.5
    letterSpacing: "0"
  body-strong:
    fontFamily: "Montserrat, Arial, sans-serif"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.45
    letterSpacing: "0"
  label:
    fontFamily: "Montserrat, Arial, sans-serif"
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "0.06em"
  eyebrow:
    fontFamily: "Montserrat, Arial, sans-serif"
    fontSize: 11px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: "0.12em"
  caption:
    fontFamily: "Montserrat, Arial, sans-serif"
    fontSize: 12px
    fontWeight: 300
    lineHeight: 1.45
    letterSpacing: "0.01em"
  technical:
    fontFamily: "Montserrat, Arial, sans-serif"
    fontSize: 12px
    fontWeight: 300
    lineHeight: 1.5
    letterSpacing: "0"

rounded:
  none: "0px"
  xs: "3px"
  sm: "5px"
  md: "8px"
  lg: "12px"
  pill: "9999px"

spacing:
  xxs: "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  xxl: "48px"
  xxxl: "64px"
  section-desktop: "88px"
  section-mobile: "56px"
  gutter-desktop: "56px"
  gutter-tablet: "32px"
  gutter-mobile: "20px"

components:
  masthead:
    backgroundColor: "{colors.canvas-dark}"
    textColor: "{colors.text-primary-dark}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    height: "80px desktop / 64px mobile"
  logo-wordmark:
    backgroundColor: "transparent"
    textColor: "{colors.brand-ivory}"
    typography: "{typography.display-brush}"
    rounded: "{rounded.none}"
  nav-link:
    backgroundColor: "transparent"
    textColor: "{colors.text-primary-dark}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
  product-subnav:
    backgroundColor: "{colors.ink-deep}"
    textColor: "{colors.text-primary-dark}"
    typography: "{typography.body-compact}"
    rounded: "{rounded.none}"
    height: "56px"
  text-input-dark:
    backgroundColor: "{colors.canvas-dark-soft}"
    textColor: "{colors.text-primary-dark}"
    typography: "{typography.body}"
    borderColor: "{colors.field-border-dark}"
    rounded: "{rounded.xs}"
    padding: "12px 14px"
  text-input-light:
    backgroundColor: "{colors.white}"
    textColor: "{colors.text-primary-light}"
    typography: "{typography.body}"
    borderColor: "{colors.field-border-light}"
    rounded: "{rounded.xs}"
    padding: "12px 14px"
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.on-action}"
    typography: "{typography.label}"
    rounded: "{rounded.xs}"
    padding: "14px 20px"
  button-primary-hover:
    backgroundColor: "{colors.action-hover}"
    textColor: "{colors.white}"
    typography: "{typography.label}"
    rounded: "{rounded.xs}"
    padding: "14px 20px"
  button-primary-disabled:
    backgroundColor: "{colors.canvas-dark-soft}"
    textColor: "{colors.disabled-ink-dark}"
    borderColor: "{colors.hairline-dark}"
    typography: "{typography.label}"
    rounded: "{rounded.xs}"
    padding: "14px 20px"
  button-secondary-dark:
    backgroundColor: "transparent"
    textColor: "{colors.text-primary-dark}"
    borderColor: "{colors.text-primary-dark}"
    typography: "{typography.label}"
    rounded: "{rounded.xs}"
    padding: "13px 20px"
  button-secondary-light:
    backgroundColor: "transparent"
    textColor: "{colors.text-primary-light}"
    borderColor: "{colors.text-primary-light}"
    typography: "{typography.label}"
    rounded: "{rounded.xs}"
    padding: "13px 20px"
  button-tertiary:
    backgroundColor: "transparent"
    textColor: "{colors.text-primary-light}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "8px 0"
  button-primary-inverse:
    backgroundColor: "{colors.brand-ivory}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.xs}"
    padding: "14px 20px"
  hero-band:
    backgroundColor: "{colors.canvas-dark}"
    textColor: "{colors.text-primary-dark}"
    typography: "{typography.display-xl}"
    rounded: "{rounded.none}"
    padding: "clamp(32px, 5vw, 72px)"
  hero-accent-mark:
    backgroundColor: "{colors.action}"
    rounded: "{rounded.none}"
    description: "Trazo naranja o marca gráfica de tamaño variable; recurso decorativo, no regla fija"
  section-band-dark:
    backgroundColor: "{colors.canvas-dark}"
    textColor: "{colors.text-primary-dark}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "{spacing.section-desktop} 0"
  section-band-dark-soft:
    backgroundColor: "{colors.canvas-dark-soft}"
    textColor: "{colors.text-primary-dark}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "{spacing.section-desktop} 0"
  section-band-cream:
    backgroundColor: "{colors.canvas-cream}"
    textColor: "{colors.text-primary-light}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "{spacing.section-desktop} 0"
  section-band-paper:
    backgroundColor: "{colors.canvas-paper}"
    textColor: "{colors.text-primary-light}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "{spacing.section-desktop} 0"
  content-card-dark:
    backgroundColor: "{colors.ink-soft}"
    textColor: "{colors.text-primary-dark}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "{spacing.lg}"
  content-card-light:
    backgroundColor: "{colors.white}"
    textColor: "{colors.text-primary-light}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "{spacing.lg}"
  product-card-dark:
    backgroundColor: "{colors.canvas-dark-soft}"
    textColor: "{colors.text-primary-dark}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "{spacing.sm}"
  product-card-light:
    backgroundColor: "{colors.white}"
    textColor: "{colors.text-primary-light}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "{spacing.sm}"
  media-frame:
    backgroundColor: "{colors.ink-soft}"
    rounded: "{rounded.none}"
    description: "Imagen de campaña sin marco decorativo; tarjetas de producto pueden usar radio pequeño"
  product-image:
    backgroundColor: "{colors.canvas-paper}"
    rounded: "{rounded.none}"
    description: "Imagen de producto con encuadre consistente; evitar filtros que alteren color o apariencia real"
  nav-tile:
    backgroundColor: "transparent"
    textColor: "{colors.text-primary-light}"
    typography: "{typography.label}"
    borderColor: "{colors.hairline-light}"
    rounded: "{rounded.xs}"
    padding: "{spacing.md}"
  status-badge:
    backgroundColor: "{colors.canvas-paper}"
    textColor: "{colors.text-primary-light}"
    typography: "{typography.caption}"
    rounded: "{rounded.xs}"
    padding: "4px 8px"
  status-badge-accent:
    backgroundColor: "{colors.action}"
    textColor: "{colors.on-action}"
    typography: "{typography.caption}"
    rounded: "{rounded.xs}"
    padding: "4px 8px"
  size-guide-table:
    backgroundColor: "{colors.canvas-cream}"
    textColor: "{colors.text-primary-light}"
    headerBackgroundColor: "{colors.canvas-paper}"
    borderColor: "{colors.hairline-light}"
    typography: "{typography.body-compact}"
    rounded: "{rounded.none}"
  icon-button:
    backgroundColor: "transparent"
    textColor: "{colors.text-primary-dark}"
    borderColor: "{colors.hairline-dark}"
    rounded: "{rounded.xs}"
    size: "44px minimum interactive area"
  toast:
    backgroundColor: "{colors.canvas-cream}"
    textColor: "{colors.text-primary-light}"
    borderColor: "{colors.hairline-light}"
    typography: "{typography.body-compact}"
    rounded: "{rounded.sm}"
    padding: "12px 16px"
  empty-state:
    backgroundColor: "{colors.canvas-dark-soft}"
    textColor: "{colors.text-primary-dark}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "{spacing.xxl}"
  footer:
    backgroundColor: "{colors.ink-deep}"
    textColor: "{colors.text-primary-dark}"
    typography: "{typography.caption}"
    rounded: "{rounded.none}"
    padding: "48px 0 24px"
  footer-link:
    textColor: "{colors.text-secondary-dark}"
    typography: "{typography.caption}"
    rounded: "{rounded.none}"

  # Component recipes for repeatable commerce and editorial patterns
  ex-product-selector:
    description: "Selector de talla y color; controla la selección antes de habilitar la acción de compra"
    backgroundColor: "{colors.canvas-dark-soft}"
    textColor: "{colors.text-primary-dark}"
    borderColor: "{colors.hairline-dark}"
    rounded: "{rounded.sm}"
    padding: "{spacing.lg}"
  ex-cart-drawer:
    description: "Panel de bolsa con productos, variantes, subtotal y acciones; divisores finos y nada de urgencia artificial"
    backgroundColor: "{colors.canvas-cream}"
    textColor: "{colors.text-primary-light}"
    borderColor: "{colors.hairline-light}"
    rounded: "{rounded.none}"
    padding: "{spacing.lg}"
  ex-data-table-cell:
    description: "Celda de tabla de medidas; cabecera diferenciada por contraste y reglas finas"
    headerBackground: "{colors.canvas-paper}"
    headerTypography: "{typography.label}"
    bodyTypography: "{typography.body-compact}"
    cellPadding: "{spacing.sm} {spacing.md}"
    rowBorder: "{colors.hairline-light}"
  ex-form-card:
    description: "Formulario de suscripción o contacto, con campos de altura táctil y mensajes de validación visibles"
    backgroundColor: "{colors.canvas-dark-soft}"
    textColor: "{colors.text-primary-dark}"
    borderColor: "{colors.hairline-dark}"
    rounded: "{rounded.md}"
    padding: "{spacing.lg}"
  ex-modal-card:
    description: "Modal de guía de tallas o confirmación; superficie legible, foco accesible y cierre claro"
    backgroundColor: "{colors.canvas-cream}"
    textColor: "{colors.text-primary-light}"
    borderColor: "{colors.hairline-light}"
    rounded: "{rounded.md}"
    padding: "{spacing.xl}"
  ex-toast-success:
    description: "Confirmación de producto añadido; mensaje corto, no tapa el CTA principal y permite descartarse"
    backgroundColor: "{colors.canvas-cream}"
    textColor: "{colors.text-primary-light}"
    borderColor: "{colors.hairline-light}"
    rounded: "{rounded.sm}"
    padding: "{spacing.sm} {spacing.lg}"
  ex-toast-error:
    description: "Error de validación; combinar color semántico, texto y señal iconográfica, sin depender solo del rojo"
    backgroundColor: "{colors.canvas-cream}"
    textColor: "{colors.error}"
    borderColor: "{colors.error}"
    rounded: "{rounded.sm}"
    padding: "{spacing.sm} {spacing.lg}"
---

# ZAVEN — análisis del lenguaje visual y sistema de diseño

## Overview

ZAVEN es una identidad de moda urbana ilustrada cuya fuerza nace del contraste entre una base editorial controlada y una expresión gráfica deliberadamente inquieta. La interfaz necesita sentirse expresiva, experimental y táctil, pero no puede sacrificar la claridad que requiere una tienda en línea. El sistema combina grandes campos de negro con superficies marfil cálido, acentos naranja usados de forma estratégica, tipografía geométrica de alto impacto, ilustración original y fotografía de moda con tratamiento editorial.

A diferencia de una marca institucional que busca neutralidad, ZAVEN necesita que el lenguaje visual revele carácter desde el primer contacto. Aun así, el caos no debe gobernar la interfaz: los recursos gestuales, las texturas y las composiciones diagonales se reservan para héroes, campañas, manifiestos y piezas artísticas. Las tarjetas, tablas, controles y mensajes de compra se mantienen ordenados, consistentes y legibles.

El objetivo es construir una experiencia donde la prenda y su ilustración sean protagonistas. El lenguaje visual no debe competir constantemente con los diseños estampados: debe enmarcarlos, distinguirlos y darles contexto. La alternancia entre bandas oscuras y claras permite separar capítulos de la narrativa —impacto, manifiesto, colección, especificaciones y guía de tallas— sin recurrir a sombras exageradas ni a una proliferación de tarjetas.

**Características clave:**
- Una pareja principal de superficies —negro profundo y marfil cálido— organiza la mayoría de la interfaz.
- El naranja `#F4511E` funciona como acento de acción y energía; se reserva para CTA primarios, marcas gráficas puntuales y detalles visuales importantes.
- El isologo de ZAVEN conserva su dibujo aprobado y se utiliza como archivo vectorial maestro; no se reconstruye mediante texto escrito con otra fuente.
- La tipografía es una sola familia, Montserrat: Bold 700 para titulares y Light 300 para texto y datos, con un contraste de peso marcado entre ambos registros.
- Los códigos, numeraciones de colección, etiquetas técnicas y microdetalles editoriales se componen con la misma familia: eyebrow en Bold 700 con tracking amplio y datos técnicos en Light 300.
- El contraste visual surge de escala, recorte, capas de collage, textura y fotografía, no de ornamentar todos los componentes.
- Las bandas se extienden a todo el ancho de pantalla; el contenido se alinea a una retícula interior consistente.
- La ilustración original y la fotografía del producto real son activos centrales, no decoración intercambiable.
- La interfaz de compra debe conservar controles predecibles y accesibles incluso dentro de una estética disruptiva.

> Estado del sistema: esta especificación es una propuesta fundamentada en el concepto y las referencias gráficas de ZAVEN. Los valores cromáticos, tipográficos y de componentes deben aprobarse antes de considerarlos definitivos. Las dimensiones del producto, precios, materiales, tallas y técnicas de impresión no se definen aquí porque necesitan información real del catálogo.

## Colors

### Brand & Accent

- **Action Orange** (`{colors.action}` — `#F4511E`): naranja de alto impacto que comunica energía y ruptura. Se utiliza para acciones primarias, flechas, pequeños subrayados, identificadores de drop y acentos gráficos selectivos. No debe cubrir todas las superficies ni competir con el arte de la prenda.
- **Action Orange Hover** (`{colors.action-hover}` — `#D64016`): variante oscurecida para estados hover y respuesta interactiva en superficies claras. Comprobar contraste en cada combinación.
- **Action Orange Pressed** (`{colors.action-pressed}` — `#B93312`): estado presionado o activo de controles cuando se requiera una diferenciación adicional.
- **Brand Ivory** (`{colors.brand-ivory}` — `#F3EEE5`): blanco cálido para el isologo invertido, titulares sobre fondos oscuros y textos destacados. Evita la dureza de un blanco puro en grandes superficies gráficas.
- **Accent Cream** (`{colors.accent-cream}` — `#F3EEE5`): mantiene continuidad entre las piezas impresas de tono claro y las secciones editoriales de la web.

El naranja debe tener una función clara. Si se utiliza en un CTA, conviene no repetirlo simultáneamente en muchos titulares, iconos y bordes de la misma vista. En campañas puede tener un uso más libre, pero en la interfaz comercial su escasez mejora la jerarquía.

### Surface

- **Canvas Dark** (`{colors.canvas-dark}` — `#111110`): fondo oscuro principal para hero, manifiesto invertido, barras promocionales y footer.
- **Ink Deep** (`{colors.ink-deep}` — `#0A0A09`): negro profundo para marcos o áreas de máxima densidad visual. Usar con moderación para que la página no pierda diferenciación entre secciones.
- **Canvas Dark Soft** (`{colors.canvas-dark-soft}` — `#1A1A18`): superficie de tarjetas, paneles, selectores y formularios dentro de regiones oscuras.
- **Ink Soft** (`{colors.ink-soft}` — `#222220`): superficie secundaria dentro del sistema oscuro, útil para separar tarjetas del fondo sin añadir sombra.
- **Canvas Cream** (`{colors.canvas-cream}` — `#F3EEE5`): superficie clara principal para manifiestos, datos del producto, guías técnicas y bloques que necesitan una lectura prolongada.
- **Canvas Paper** (`{colors.canvas-paper}` — `#E8E0D4`): superficie cálida secundaria, puede sugerir papel, etiqueta o cartón sin utilizar una textura rasterizada en cada área.
- **Canvas Stone** (`{colors.canvas-stone}` — `#D7D0C5`): tono de apoyo para fondos de imagen de producto o separaciones gráficas.

### Text

- **Primary Text on Dark** (`{colors.text-primary-dark}` — `#F3EEE5`): titulares, navegación y texto principal sobre superficies oscuras.
- **Secondary Text on Dark** (`{colors.text-secondary-dark}` — `#BEB8AE`): texto secundario, metadatos y descripciones sobre fondos oscuros.
- **Primary Text on Light** (`{colors.text-primary-light}` — `#171715`): titulares, cuerpo y controles sobre marfil o papel.
- **Secondary Text on Light** (`{colors.text-secondary-light}` — `#57534D`): descripciones secundarias y microcopy sobre fondos claros. Verificar contraste para tamaños pequeños.
- **Link Dark** (`{colors.link-dark}` — `#FF7448`): enlaces dentro de áreas oscuras; usar solo cuando el color ayude a distinguir una acción del texto circundante.
- **Link Light** (`{colors.link-light}` — `#B93816`): enlaces sobre superficies claras.

Los textos pequeños no deben usarse en marfil de bajo contraste sobre fotografías complejas sin una placa o fondo que asegure su legibilidad. Las frases decorativas sobre imagen se tratarán como composición de campaña, no como sustituto de los títulos HTML necesarios para accesibilidad y SEO.

### Lines, Fields & Semantics

- **Hairline Dark** (`{colors.hairline-dark}` — `#3A3935`): borde fino para tarjetas o campos sobre fondos oscuros.
- **Hairline Light** (`{colors.hairline-light}` — `#CEC5B8`): borde de tablas, campos y tarjetas claras.
- **Divider Dark** (`{colors.divider-dark}` — `#292926`): separadores entre regiones dentro de superficies oscuras.
- **Divider Light** (`{colors.divider-light}` — `#DAD2C7`): reglas sutiles entre filas y bloques claros.
- **Field Border Dark** (`{colors.field-border-dark}` — `#5B5750`): borde de campos de entrada oscuros.
- **Field Border Light** (`{colors.field-border-light}` — `#BDB3A5`): borde de campos de entrada en superficies claras.
- **Focus** (`{colors.focus}` — `#FF8A62`): indicador de foco para navegación por teclado; debe ser visible en fondo claro y oscuro.
- **Error** (`{colors.error}` — `#D83B32`): errores de formulario y validaciones. Deben acompañarse con texto e icono o descripción; no depender solo del color.
- **Success** (`{colors.success}` — `#367858`): confirmaciones y estados satisfactorios. Comprobar contraste con el fondo elegido.
- **Disabled Ink Dark** (`{colors.disabled-ink-dark}` — `#77736D`) y **Disabled Ink Light** (`{colors.disabled-ink-light}` — `#918A80`): textos inactivos. Los controles deshabilitados deben seguir identificándose como tales sin confundirse con texto normal.

### Color Usage Principles

1. Usar el negro y el marfil como la estructura de la experiencia, no como dos temas desconectados.
2. Reservar el naranja para acciones importantes o intervenciones gráficas con intención.
3. Mantener colores del producto fieles a la fotografía real; no teñir las prendas con filtros de campaña.
4. En una sección de fondo oscuro, invertir la polaridad del texto y de los botones sin inventar nuevas variantes cromáticas.
5. Las texturas pueden añadir variación tonal a fotografías y campañas, pero no deben reducir el contraste en controles o textos funcionales.
6. La paleta propuesta debe revisarse mediante pruebas de contraste WCAG y muestras impresas antes de adoptarse como estándar definitivo.

## Typography

### Font Family

El sistema utiliza una sola familia, **Montserrat** ([Google Fonts](https://fonts.google.com/specimen/Montserrat)), con dos registros definidos por peso. Las familias propuestas son recomendaciones de trabajo y deben confirmarse según licencias, disponibilidad web y reproducción en los canales físicos.

**Titulares / Montserrat Bold 700** funciona como fuente para titulares, nombres de colección, llamadas breves, navegación, etiquetas y botones. Alternativa disponible: Montserrat Black / Montserrat Black Italic. Para expresiones de campaña con apariencia de pincel o lettering rasgado, el recurso ideal es el lettering original aprobado de ZAVEN; no se debe sustituir el isologo por texto tipográfico.

**Texto y datos / Montserrat Light 300** es la fuente funcional recomendada para descripción de producto, historias de colección, composición textil, precios, formularios, especificaciones, guía de tallas y mensajes de interfaz. Mantener líneas cortas y buena legibilidad. Ejemplo: “Diseño con intención.”

**Eyebrow y datos técnicos** usan la misma familia: identificadores de colección, número de edición y microcabeceras en Bold 700 con mayúsculas y tracking amplio; medidas, códigos de pieza y metadatos en Light 300. Debe utilizarse con moderación para microdetalles, nunca como recurso principal de composición.

### Hierarchy

| Token | Desktop | Peso | Line-height | Letter spacing | Uso |
|---|---:|---:|---:|---:|---|
| `display-xl` | 76px | 700 | 0.92 | -0.025em | Titular principal de campaña en escritorio |
| `display-lg` | 56px | 700 | 0.98 | -0.02em | H1 alternativo o título de sección principal |
| `display-md` | 40px | 700 | 1.0 | -0.015em | Títulos de sección y titulares editoriales |
| `display-brush` | 64px | 700 | 0.95 | -0.02em | Lettering de campaña; preferiblemente vector original |
| `heading-xl` | 32px | 700 | 1.1 | -0.025em | Encabezado principal de sección |
| `heading-lg` | 26px | 700 | 1.15 | -0.02em | Encabezado de bloque |
| `heading-md` | 20px | 700 | 1.2 | -0.01em | Subtítulos y atributos |
| `heading-sm` | 17px | 700 | 1.25 | 0 | Títulos de tarjeta o módulos |
| `heading-card` | 16px | 700 | 1.25 | 0 | Nombre de producto |
| `lead` | 20px | 300 | 1.5 | 0 | Bajada del Hero o introducción |
| `body` | 16px | 300 | 1.55 | 0 | Párrafos y textos funcionales |
| `body-compact` | 14px | 300 | 1.5 | 0 | Fichas y descripciones compactas |
| `body-strong` | 16px | 700 | 1.45 | 0 | Énfasis dentro de un párrafo |
| `label` | 13px | 700 | 1.25 | 0.06em | Etiquetas y botones en mayúsculas |
| `eyebrow` | 11px | 700 | 1.4 | 0.12em | Identificadores de colección y microcabeceras |
| `caption` | 12px | 300 | 1.45 | 0.01em | Metadatos, notas y pie de imagen |
| `technical` | 12px | 300 | 1.5 | 0 | Medidas, códigos y datos técnicos |

### Mobile Type Scale

En pantallas estrechas, escalar los titulares mediante `clamp()` o tokens equivalentes, evitando que un título con demasiado tracking o una palabra larga desborde el contenedor.

| Token | Mobile recomendado | Uso |
|---|---:|---|
| `display-xl` | 44–52px | Hero mobile |
| `display-lg` | 38–44px | Encabezados de campaña |
| `display-md` | 30–34px | Encabezados principales de sección |
| `heading-xl` | 28px | Titulares de sección |
| `heading-lg` | 22–24px | Bloques secundarios |
| `lead` | 18px | Bajada y presentación de la colección |
| `body` | 16px | Lectura estándar; no reducir para hacer caber más texto |
| `label` | 12–13px | Botones y etiquetas |
| `caption` | 12px mínimo orientativo | Notas y metadatos; revisar legibilidad real |

### Typography Principles

- Mantener una diferencia clara entre títulos expresivos y texto funcional. La creatividad pertenece sobre todo a titulares, campañas y recursos editoriales; la información de compra debe leerse rápido.
- Utilizar mayúsculas para eyebrow, códigos o microetiquetas, no para bloques largos de texto.
- En titulares display, permitir saltos de línea manuales cuando formen parte de la composición, comprobando cada breakpoint.
- La textura o apariencia de pincel no debe aplicarse al cuerpo de texto, precios, tallas, botones ni mensajes de error.
- No utilizar el lettering del isologo como fuente para escribir cualquier texto. El wordmark es una forma gráfica fija y necesita su archivo maestro.
- Confirmar la licencia de Montserrat para web y producción comercial. Si no está disponible como webfont, preparar un fallback probado.
- Montserrat es una familia ancha, no condensada: probar titulares largos en cada breakpoint y ajustar tamaños display si desbordan el contenedor.
- Light 300 es un peso fino: en texto de 14px o menos, sobre fondos oscuros o sobre fotografía, verificar contraste y legibilidad real antes de aprobar.

### Suggested CSS Font Stacks

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,300;0,700;0,900;1,900&display=swap" rel="stylesheet">
```

```css
:root {
  --font-display: "Montserrat", Arial, Helvetica, sans-serif; /* Bold 700 */
  --font-body: "Montserrat", Arial, Helvetica, sans-serif;    /* Light 300 */
}
```

## Layout

### Spacing System

La unidad principal de espaciado es 8px, con un paso de 4px para ajustes finos. Los espacios generosos entre bandas dan aire a las composiciones editoriales; las tarjetas y los controles, en cambio, mantienen distancias más compactas para facilitar la compra.

- **Unidad base:** 8px.
- `xxs`: 4px · separaciones mínimas entre icono y texto.
- `xs`: 8px · espaciado corto en etiquetas y controles agrupados.
- `sm`: 12px · espacios compactos de tarjeta.
- `md`: 16px · padding funcional de campos y bloques pequeños.
- `lg`: 24px · separación estándar entre elementos relacionados.
- `xl`: 32px · gutters de tarjetas y agrupaciones.
- `xxl`: 48px · separación entre bloques principales en pantallas medianas.
- `xxxl`: 64px · separación generosa de secciones en escritorio.
- `section-desktop`: 88px · padding vertical objetivo de una banda editorial amplia.
- `section-mobile`: 56px · padding vertical para móvil.
- `gutter-desktop`: 56px · margen lateral exterior en escritorio amplio.
- `gutter-tablet`: 32px · margen lateral en tablet.
- `gutter-mobile`: 20px · margen lateral en móvil.

El ritmo debe ser flexible: el Hero puede utilizar una altura visual mayor, mientras que la colección y las secciones técnicas deben mantenerse suficientemente compactas para no alargar innecesariamente el recorrido de compra.

### Grid & Container

- **Contenedor exterior recomendado:** máximo de 1440px para el contenido; bandas de fondo siempre a todo el ancho.
- **Contenedor de lectura:** entre 1120 y 1280px según el tipo de contenido; texto de manifiesto más estrecho que una galería de producto.
- **Márgenes:** 56px en escritorio amplio, 32px en tablet y 20px en móvil como valores iniciales.
- **Gutter de columnas:** 24–32px en escritorio; 16–20px en tablet; 12–16px en móvil cuando proceda.
- **Masthead:** alrededor de 80px en escritorio y 64px en móvil, sujeto a prototipo.
- **Tarjetas de colección:** cuatro columnas en pantallas amplias, tres en laptop, dos en tablet y una o dos en móvil según anchura y legibilidad.
- **Bandas:** se extienden al ancho total de la ventana. El contenido interior se alinea a una retícula común.

El ancho definitivo debe probarse con el volumen real de contenido y las imágenes reales. Evitar la compresión de fotografías o titulares para mantener artificialmente una cantidad fija de columnas.

### Page Rhythm

La landing page se ordena como una secuencia de intensidad visual:

1. **Hero oscuro:** impacto, fotografía protagonista y CTA.
2. **Manifiesto claro u oscuro:** pausa editorial que comunica la filosofía de marca.
3. **Colección:** zona de lectura comercial clara, con imágenes comparables y precio visible.
4. **Anatomía de la prenda:** detalles técnicos y fotografías de acercamiento; no convertirlo en un póster saturado.
5. **Guía de tallas:** información precisa con diagramas y tabla contrastada.
6. **Cierre y footer:** síntesis de marca, navegación y servicio.

La alternancia entre claro y oscuro debe responder a la función de cada tramo, no a una alternancia mecánica. Mantener suficientes variaciones de composición para que el scroll tenga ritmo, pero no introducir un estilo gráfico diferente en cada sección.

### Responsive Strategy

#### Breakpoints sugeridos

| Nombre | Ancho orientativo | Cambios principales |
|---|---:|---|
| Mobile compacto | ≤ 380px | Una columna, navegación reducida, titulares ajustados, botones casi full-width cuando sea útil |
| Mobile | 381–600px | Hero apilado, colección en una columna o carrusel accesible, detalles en bloques verticales |
| Tablet | 601–800px | Grillas de dos columnas, menú simplificado, manifiesto en composición de dos zonas cuando haya espacio |
| Laptop | 801–1199px | Grillas de dos o tres columnas, menor gutter y hero dividido según la imagen |
| Desktop | 1200–1599px | Hero a dos columnas o fotografía integrada de gran formato; grilla de productos de tres o cuatro columnas |
| Wide | ≥ 1600px | Contenido limitado al máximo del contenedor; las bandas y fondos continúan a todo lo ancho |

Los breakpoints son referencias de diseño y deben ajustarse según el comportamiento del layout real, no solo según modelos de dispositivo.

#### Touch Targets

Los botones, iconos de bolsa, selector de talla, cerrar modales y enlaces principales deben ofrecer un área de interacción cercana a 44 × 44px como objetivo de accesibilidad. En una identidad gráfica tan expresiva, no sacrificar el área de toque por hacer iconos visualmente pequeños.

#### Collapsing Strategy

- El masthead pasa a logo, botón de menú y acciones esenciales en móvil; la navegación secundaria se convierte en panel o lista vertical.
- El Hero se apila: titular y CTA mantienen lectura clara y la fotografía se adapta sin recortar el gráfico principal de la prenda.
- La composición de manifiesto deja de depender de diagonales complejas cuando el ancho no permite leer el texto con comodidad.
- Las tarjetas de producto conservan imagen, nombre, precio y opción de compra en orden constante.
- Las tablas de medidas deben ser accesibles en móvil mediante una tabla adaptable o desplazamiento horizontal claramente indicado, nunca con texto ilegible.
- Las columnas del footer se apilan y se eliminan divisores verticales que ya no aporten sentido.

#### Image Behavior

- El Hero puede utilizar una fotografía de recorte amplio, pero el recorte mobile debe definirse por separado cuando el sujeto o la ilustración lo exijan.
- Las imágenes de producto mantienen una relación de aspecto común —por ejemplo 4:5— para que la grilla se perciba consistente.
- Los detalles se sirven como imágenes separadas cuando necesitan mostrarse con calidad; no depender de zoom artificial sobre una miniatura.
- El `object-position` se define por imagen cuando sea necesario proteger la ilustración o el rostro del modelo.
- Los archivos de producto no deben incorporar precio, talla ni CTA como parte de la imagen.
- Las texturas deben ser livianas y tener un contraste bajo detrás de texto funcional.
- Respetar `prefers-reduced-motion` cuando se use movimiento decorativo.

## Elevation & Depth

ZAVEN no necesita sombras prominentes en cada tarjeta. La profundidad se crea principalmente mediante capas visuales, alternancia tonal, fotografía, recortes y contraste. Los componentes comerciales mantienen un tratamiento más limpio para no competir con la dirección de arte.

| Nivel | Tratamiento | Uso |
|---|---|---|
| 0 | Banda de color plana | Fondos de sección, navegación y footer |
| 1 | Cambio de superficie entre `canvas-dark` y `canvas-dark-soft`, o entre `canvas-cream` y `canvas-paper` | Tarjetas y paneles dentro de una sección |
| 2 | Borde de 1px `hairline-dark` o `hairline-light` | Campos, tarjetas y selectores que requieren separación |
| 3 | Capas gráficas y recortes fotográficos | Campañas, Hero y manifiesto; no se aplica a controles funcionales |
| 4 | Sombra muy sutil y funcional, solo si mejora la percepción de un panel superpuesto | Drawer de bolsa o modal sobre contenido complejo; validar en prototipo |

No utilizar sombras como estilo predeterminado. No usar bevels, brillos falsos ni efectos 3D en botones o formularios. Las texturas, brochazos y manchas pertenecen a las capas artísticas y deben mantenerse detrás o fuera de los elementos funcionales.

### Decorative Depth

- El Hero puede superponer trazos naranjas o fragmentos de ilustración al borde de una fotografía, siempre que no oculten el producto ni los CTA.
- Las secciones del manifiesto pueden incorporar collage de bocetos y recortes en blanco y negro, con detalles naranjas de baja ocupación.
- Los bordes rasgados o las texturas de papel deben aparecer como recursos de campaña, no como borde genérico de todas las tarjetas.
- Evitar filtros uniformes sobre todo el sitio: los productos deben conservar el color real y la fotografía debe distinguirse de la ilustración decorativa.
- El grano digital se reduce o elimina en textos pequeños, iconos y zonas de detalle técnico.

## Shapes

### Border Radius Scale

| Token | Valor | Uso |
|---|---:|---|
| `{rounded.none}` | 0px | Bandas full-bleed, fotografías editoriales y módulos gráficos estructurales |
| `{rounded.xs}` | 3px | Botones, chips y controles compactos |
| `{rounded.sm}` | 5px | Campos de formulario y selectores |
| `{rounded.md}` | 8px | Tarjetas de producto y medios dentro de una tarjeta |
| `{rounded.lg}` | 12px | Paneles secundarios o bloques de contenido que requieran mayor separación |
| `{rounded.pill}` | 9999px | Solo para un control circular o etiqueta de estado si el diseño lo justifica; no es el estilo principal |

El lenguaje de ZAVEN es angular y directo. Los radios pequeños ayudan a que las piezas de interfaz se sientan funcionales sin suavizar demasiado el sistema. Las bandas de sección, el wordmark y las composiciones de campaña permanecen sin esquinas redondeadas.

### Photography Geometry

Las fotografías editoriales de ancho completo se integran a las bandas sin marco. Las tarjetas de producto pueden usar esquinas mínimamente redondeadas o esquinas rectas según el prototipo aprobado; la recomendación inicial es un radio de 5px como máximo para mantener foco en la imagen. Los recortes oblicuos se reservan a imágenes de campaña, no a todas las fotografías de catálogo.

### Graphic Motifs

Los motivos gráficos pueden derivarse de las diagonales del isologo, las líneas de ruptura, el contraste entre formas positivas y negativas, y fragmentos de ilustraciones originales. No deben inventarse símbolos que compitan con la marca principal ni convertir cualquier forma en un emblema sin función. Todo motivo recurrente debe tener una definición y mantenerse en una biblioteca editable.

## Components

> Cada componente se define por su estado base. Las variantes deben documentarse por separado y validarse en las superficies oscuras y claras correspondientes.

### Masthead & Navigation

**`masthead`**
- Fondo `canvas-dark`, texto `text-primary-dark`, altura de referencia de 80px en escritorio y 64px en móvil.
- Contiene isologo aprobado, enlaces esenciales y utilidades necesarias para la compra.
- Mantener contraste y espaciado; el logo no debe sustituirse por texto mecanografiado.

**`logo-wordmark`**
- Utiliza el archivo vectorial oficial en marfil sobre fondo oscuro y la versión negra autorizada sobre fondo claro.
- Mantener proporciones, área de seguridad y escala mínima aprobada.
- No incluir automáticamente el símbolo ® hasta confirmar su estado legal.

**`nav-link`**
- Tipografía `label`, color adaptado a la superficie.
- Estado hover con subrayado o cambio de color controlado; foco visible por teclado.
- No usar tratamientos de pincel en enlaces de navegación.

**`product-subnav`**
- Franja oscura opcional para categorías o anclas de sección cuando la arquitectura de la página lo necesite.
- Altura aproximada de 56px; en móvil puede convertirse en lista desplazable con accesibilidad de teclado y lector de pantalla.

### Buttons

Los botones deben ser contundentes, claros y fáciles de identificar. El naranja se reserva al CTA primario. Si el botón se encuentra sobre una superficie naranja o una imagen cargada, cambiar su polaridad o añadir un fondo suficiente en lugar de confiar solo en el contraste del color.

**`button-primary`**
- Fondo `action`, texto `on-action`, radio 3px y padding 14px 20px.
- Uso: explorar colección, añadir a la bolsa y continuar al pago cuando sean la acción principal del bloque.

**`button-primary-hover`**
- Fondo `action-hover`, con texto y contraste verificados.
- El movimiento es opcional; evitar animaciones que retrasen la respuesta.

**`button-primary-disabled`**
- Fondo y texto atenuados, borde visible y estado semántico deshabilitado.
- No indicar que una acción está habilitada si falta escoger una talla o una variante obligatoria.

**`button-secondary-dark`**
- Fondo transparente, texto y borde marfil.
- Uso: ver especificaciones, consultar detalles o abrir la guía de tallas sobre fondo oscuro.

**`button-secondary-light`**
- Fondo transparente, texto y borde oscuro.
- Uso: acciones secundarias sobre superficies claras.

**`button-tertiary`**
- Enlace de texto sin caja; reservar para acciones secundarias de baja prioridad.

**`button-primary-inverse`**
- Fondo marfil, texto oscuro; para una acción principal dentro de una sección oscura cuando el naranja entre en conflicto con la fotografía o el color del producto.

### Bands & Sections

Las bandas son full-bleed y usan radios cero. Su trabajo es ordenar la narrativa y alternar la polaridad del contenido.

**`hero-band`**
- Fondo oscuro, texto marfil y padding adaptable.
- Debe incluir un H1 accesible, bajada breve, un CTA principal y fotografía aprobada.
- Evitar que toda la información del hero forme parte de una imagen rasterizada.

**`section-band-dark` y `section-band-dark-soft`**
- Usadas en colecciones, campañas, áreas con imágenes oscuras y cierre de marca.
- Aplicar `spacing.section-desktop` y comprimir a `spacing.section-mobile` en pantallas pequeñas.

**`section-band-cream` y `section-band-paper`**
- Usadas en manifiesto, fichas técnicas, guías y zonas de lectura prolongada.
- Mantener texto en tinta oscura, reglas finas y espacio negativo.

**`hero-accent-mark`**
- Trazo, línea o marca naranja basada en el sistema gráfico aprobado.
- No tiene tamaño fijo porque su escala depende del arte; debe evitarse el uso ornamental indiscriminado.

### Product Cards & Media

**`product-card-dark`**
- Fondo `canvas-dark-soft`, texto marfil y padding compacto.
- Incluye imagen, nombre de la obra o producto, precio real, variantes disponibles y acción.
- El nombre y precio se implementan como texto HTML; no se incrustan en la imagen.

**`product-card-light`**
- La misma estructura sobre fondo claro. No añadir una decoración distinta solo por cambiar de polaridad.

**`product-image`**
- La fotografía debe representar la prenda real, con relación de aspecto consistente y color fiel.
- Hover opcional: cambiar a una vista posterior o de detalle solo cuando exista una segunda imagen real.
- En móvil no depender de hover para acceder a información esencial.

**`media-frame`**
- Contenedor sin marco decorativo para fotografía editorial, vídeo o ilustración amplia.
- Debe conservar relaciones de aspecto adecuadas y tener alternativa textual cuando el contenido aporte información.

### Product Selectors & Size Guide

**`ex-product-selector`**
- Selector de talla y color con estados visibles de seleccionado, no disponible y sin selección.
- La selección debe vincularse a la variante real del inventario; no inventar tallas o colores.

**`size-guide-table`**
- Tabla con cabecera visible, unidades explícitas y filas separadas por reglas ligeras.
- Medidas provenientes de la prenda real y revisadas antes de publicación.
- En móvil debe conservar legibilidad; si hay desplazamiento horizontal, indicarlo.

**`ex-data-table-cell`**
- Cabecera en `canvas-paper`, texto en `technical` o `body-compact`, padding de 12px 16px y divisores `hairline-light`.

### Forms, Cart & Notifications

**`text-input-dark` y `text-input-light`**
- Campos con etiqueta visible, borde definido, altura táctil suficiente y estados focus, error y deshabilitado.
- No usar placeholder como único nombre del campo.

**`ex-cart-drawer`**
- Muestra imagen, nombre del producto, talla, color, cantidad, subtotal y accesos a bolsa y pago según capacidades reales de la tienda.
- Los cambios de cantidad y eliminación deben actualizar el total real.

**`toast` / `ex-toast-success`**
- Confirmación breve, como “La pieza se añadió a tu bolsa”, una vez que la acción se haya completado.
- No tapar los controles principales ni permanecer indefinidamente.

**`ex-toast-error`**
- Mensaje accionable: explicar qué falta o qué debe corregirse. Acompañar color semántico con texto e icono.

**`empty-state`**
- Utilizar cuando no hay productos en la bolsa o no se encuentra un resultado. Puede incorporar un pequeño recurso gráfico, pero la siguiente acción debe ser evidente.

### Icons & Footer

**`icon-button`**
- Área interactiva mínima recomendada de 44 × 44px, aunque el dibujo interno sea de 20–24px.
- Debe tener etiqueta accesible, foco visible y estados claros.

**`footer`**
- Fondo `ink-deep`, texto marfil y metadatos en `caption`.
- Organizar navegación, atención al cliente, redes y políticas. En móvil, apilar bloques sin mantener divisores verticales entre ellos.

**`footer-link`**
- Enlaces con foco y hover claramente distinguibles; mantener el color secundario solo si el contraste cumple el objetivo de accesibilidad.

**`status-badge` y `status-badge-accent`**
- Uso para categorías o estados de producto; deben basarse en información real.
- No usar “últimas unidades”, “edición limitada” ni otros mensajes de escasez sin una condición real que los justifique.

## Do's and Don'ts

### Do

- Construir la estructura con bandas oscuras y claras y usar el naranja para priorizar acciones.
- Utilizar el isologo aprobado a partir de un vector maestro; conservar escala, proporciones y espacio de seguridad.
- Mantener la tipografía de campaña separada de la tipografía funcional de comercio electrónico.
- Dejar que la ilustración estampada sea el foco principal de las fotografías de producto.
- Fotografiar materiales y detalles reales; usar macros para ayudar a comprender la impresión y la confección.
- Mantener nombre, precio, variantes y especificaciones como contenido real, independiente de la imagen.
- Diseñar el Hero y las fotografías con recortes de escritorio y móvil cuando sea necesario.
- Utilizar SVG para iconos y diagramas lineales; usar formatos de imagen optimizados para fotografía.
- Mantener controles de 44 × 44px como objetivo táctil y formularios claros.
- Revisar contraste, foco por teclado, textos alternativos, reducción de movimiento y legibilidad móvil.
- Reutilizar una biblioteca de texturas y motivos en vez de crear un lenguaje diferente para cada sección.
- Aprobar paleta, tipografía, logos y fotografía antes de producir una gran cantidad de variantes.

### Don't

- No llenar todas las secciones con brochazos, grano, manchas y letras distorsionadas; el contraste entre expresión y orden es parte del sistema.
- No utilizar naranja en cada elemento. Si todo destaca, nada destaca.
- No alterar los colores de las prendas para que encajen en el tratamiento editorial.
- No sustituir el isologo por texto escrito con una fuente parecida, ni reconstruir su dibujo automáticamente en CSS.
- No incluir el símbolo ® en los archivos finales hasta confirmar que su uso es correcto.
- No convertir el copy, el precio, la talla o el CTA en imágenes cuando deben ser contenido accesible.
- No presentar una textura o un mockup generado como evidencia del material, impresión o acabado real de la prenda.
- No publicar datos de gramaje, composición, resistencia, inventario, tallas, pagos o envíos que no estén confirmados.
- No utilizar texto pequeño de bajo contraste sobre una fotografía compleja.
- No depender de hover para mostrar una acción esencial en móvil.
- No añadir sombras fuertes, degradados o efectos 3D a los componentes funcionales si no existe una justificación clara.
- No usar animaciones que dificulten la lectura, generen mareo o retrasen la compra.
- No exportar archivos rasterizados sobredimensionados cuando un SVG o un recurso responsive más liviano cumpla mejor la función.

## Production & Asset Governance

### File Naming

Usar un patrón sencillo y consistente para originales y exportaciones:

`zaven_[section]_[asset]_[variant]_[width]x[height]_[version].[ext]`

Ejemplos:

- `zaven_hero_campaign_desktop_1920x1200_v01.webp`
- `zaven_hero_campaign_mobile_1080x1600_v01.webp`
- `zaven_product_distorsion_front_1200x1500_v01.webp`
- `zaven_product_distorsion_detail_1200x1500_v01.webp`
- `zaven_wordmark_ivory_master_v01.svg`
- `zaven_icon_cart_24_v01.svg`
- `zaven_sizeguide_measurement_diagram_v01.svg`

Los nombres de producto anteriores son ejemplos estructurales y no confirman que una pieza comercial con ese nombre exista.

### Export Rules

- **Fotografía:** WebP o AVIF para web; conservar master en formato editable y exportar JPG cuando un flujo o plataforma lo requiera.
- **Gráfica con transparencia:** PNG con canal alfa para texturas complejas; SVG para logos, iconos y trazos vectoriales simples.
- **Logo:** SVG limpio y validado; incluir PNG transparente como respaldo. Evitar recortes de baja resolución del logo desde un póster.
- **Peso de archivo:** optimizar en función de su función y del aspecto visual. El Hero puede tener un presupuesto mayor que una miniatura, pero debe evitarse cargar la versión original enorme en móvil.
- **Color:** fotografiar con una referencia de luz y mantener un flujo de retoque consistente. No confiar en pantallas no calibradas para aprobar color de impresión.
- **Retina:** generar `srcset` o tamaños equivalentes para que pantallas de alta densidad no dependan de una sola imagen sobredimensionada.
- **Accesibilidad:** las imágenes informativas deben tener texto alternativo; las decorativas usan alt vacío cuando corresponda. Los titulares y CTA siempre deben existir como texto HTML.

### Approval Gates

1. **Aprobación conceptual:** confirmar que el activo responde a la filosofía de ZAVEN y a la función de la sección.
2. **Aprobación de dirección de arte:** revisar encuadre, jerarquía, color, tipografía, textura y relación con la prenda.
3. **Aprobación de contenido:** comprobar ortografía y confirmar que todos los datos comerciales o técnicos sean reales.
4. **Aprobación responsive:** probar en móvil, tablet y escritorio; revisar recortes y legibilidad.
5. **Aprobación técnica:** verificar formato, peso, dimensiones, transparencia, enlaces y funcionamiento.
6. **Aprobación de publicación:** comprobar consistencia del sitio completo, accesibilidad y estados de compra.

## Open Decisions & Items to Validate

Los puntos siguientes no deben interpretarse como datos confirmados de la marca:

- Aprobación definitiva de los colores propuestos `#111110`, `#F3EEE5` y `#F4511E`.
- Validación de Montserrat (Bold 700 y Light 300; Black y Black Italic como alternativa), incluidas licencia y configuración web.
- Entrega del isologo oficial en vector y confirmación legal del símbolo ® antes de incorporarlo.
- Colección inicial, nombres finales de diseños, número de referencias, colores y tallas reales.
- Composición textil, gramaje, tipo de corte, técnica de impresión y cuidados recomendados de cada prenda.
- Precios, disponibilidad de inventario, métodos de pago, cobertura y tiempos de envío, políticas de cambio y devolución.
- Dimensiones y tolerancias reales de la guía de tallas.
- Servicios de ecommerce disponibles: carrito, pago, recomendador de tallas, suscripción y seguimiento de pedidos.

## Final Principle

**ZAVEN convierte ideas en imágenes y las imágenes en una forma de expresión individual.** Su sistema visual debe ser experimental donde construye identidad y preciso donde ayuda a comprar. El equilibrio entre fotografía fiel, ilustración original, tipografía contundente y una interfaz clara es lo que permitirá que la marca resulte expresiva, reconocible y funcional en cada punto de contacto.
