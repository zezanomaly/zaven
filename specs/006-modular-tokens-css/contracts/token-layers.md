# Contract: CTR-TOK-001 - Token Layer Architecture & Orchestration

**Specification**: `specs/006-modular-tokens-css/spec.md`  
**Target File**: `frontend/src/styles/tokens.css`  
**Classification**: Structural / Architectural CSS Contract  

---

## 1. Declaración Formal del Orquestador

El archivo `frontend/src/styles/tokens.css` DEBE adherirse estrictamente a la siguiente estructura declarativa:

```css
/**
 * ZAVEN Design Language - Design Tokens Orchestrator
 * Fuente: data_zaven/identidad/ZAVEN_design_language.md
 * Especificación: specs/006-modular-tokens-css/spec.md
 * Contrato: specs/006-modular-tokens-css/contracts/token-layers.md
 */

/* 1. Declaración de la capa nativa de tokens */
@layer tokens;

/* 2. Capa 1: Primitivas Invariables, Tipografía, Espaciado y Dimensiones */
@import './tokens/_primitives.css' layer(tokens);

/* 3. Capa 2: Tokens Semánticos Dinámicos - Dark Mode (Por defecto) */
@import './tokens/_semantic-dark.css' layer(tokens);

/* 4. Capa 2: Tokens Semánticos Dinámicos - Light Mode */
@import './tokens/_semantic-light.css' layer(tokens);

/* 5. Capa 3: Aliases de Retrocompatibilidad Obligatorios */
@import './tokens/_aliases.css' layer(tokens);
```

---

## 2. Reglas del Contrato Arquitectónico

1. **R1 - Sin selectores directos**: `tokens.css` NO DEBE contener selectores directos (`:root`, `html`, clases o elementos). Su contenido está reservado a `@layer` y directivas `@import`.
2. **R2 - Límite de líneas**: El archivo `tokens.css` DEBE tener una extensión máxima de 25 líneas.
3. **R3 - Confinamiento de capa**: Cada `@import` DEBE incluir la cláusula explícita `layer(tokens)`.
4. **R4 - Rutas relativas**: Las importaciones DEBEN apuntar al subdirectorio `./tokens/` utilizando la convención de prefijo parcial guion bajo (`_*.css`).
5. **R5 - Secuencia inmutable**: El orden de importación es inmutable: primitivas (1), semántico oscuro (2), semántico claro (3) y aliases (4).
