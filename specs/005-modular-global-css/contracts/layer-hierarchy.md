# Contract: Jerarquía y Precedencia de Capas CSS (@layer)

**Contract ID**: `CTR-CSS-001`  
**Feature**: `specs/005-modular-global-css/spec.md`  
**Status**: Stable  

---

## 1. Declaración Canónica de Capas

El archivo `frontend/src/styles/global.css` DEBE abrir su definición de capas con la siguiente declaración exacta en su bloque inicial:

```css
@layer reset, base, tokens, typography, components, utilities, overrides;
```

---

## 2. Reglas de Precedencia y Cascada

1. **Orden Ascendente de Prioridad**:
   $$\text{reset} \prec \text{base} \prec \text{tokens} \prec \text{typography} \prec \text{components} \prec \text{utilities} \prec \text{overrides} \prec \text{unlayered}$$
2. **Independencia de Especificidad**:
   - Una regla declarada en la capa `components` (por ejemplo, `.btn { padding: 0.5rem 1.25rem; }`) prevalece siempre sobre una regla en `base` o `reset` (`button { padding: 0; }`), independientemente del número de clases o IDs usados en capas anteriores.
   - Una regla en `utilities` (por ejemplo, `.skeleton { color: transparent !important; }`) prevalece sobre `components`.
3. **Precedencia de Estilos Locales (`<style scoped>`)**:
   - Los bloques `<style>` de componentes Astro no asignados explícitamente a una capa residen en el espacio *unlayered* o tienen mayor precedencia natural, garantizando que un estilo local en un componente `.astro` pueda sobreescribir una clase global de componente sin recurrir a `!important`.
4. **Prohibición de `!important` para resolver cascada de capas**:
   - En CSS `@layer`, el uso de `!important` **invierte** el orden de precedencia de capas (las capas de menor precedencia con `!important` ganan sobre las de mayor precedencia con `!important`). Por ende, queda estrictamente prohibido el uso de `!important` salvo en utilidades absolutas (`.skeleton`, `a11y.css`).

---

## 3. Asignación de Imports por Capa

Toda directiva `@import` en `global.css` DEBE incluir su asignación de capa explícita:

| Archivo Importado | Capa Declarada | Directiva Contractual |
|---|---|---|
| `./base/reset.css` | `reset` | `@import './base/reset.css' layer(reset);` |
| `./base/focus.css` | `base` | `@import './base/focus.css' layer(base);` |
| `./base/a11y.css` | `base` | `@import './base/a11y.css' layer(base);` |
| `./tokens.css` | `tokens` | `@import './tokens.css' layer(tokens);` |
| `./typography/typography.css` | `typography` | `@import './typography/typography.css' layer(typography);` |
| `./components/buttons.css` | `components` | `@import './components/buttons.css' layer(components);` |
| `./components/forms.css` | `components` | `@import './components/forms.css' layer(components);` |
| `./components/cards.css` | `components` | `@import './components/cards.css' layer(components);` |
| `./components/tables.css` | `components` | `@import './components/tables.css' layer(components);` |
| `./components/badges.css` | `components` | `@import './components/badges.css' layer(components);` |
| `./components/alerts.css` | `components` | `@import './components/alerts.css' layer(components);` |
| `./components/dialog.css` | `components` | `@import './components/dialog.css' layer(components);` |
| `./utilities/loaders.css` | `utilities` | `@import './utilities/loaders.css' layer(utilities);` |
