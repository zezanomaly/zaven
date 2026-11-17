# Flujo 7: Sanitización de HTML / Contenido Rico
**Archivo**: `docs/adversarial/07-html-sanitizer-adversarial.md`  
**Owner**: Frontend Lead + Security  
**Prioridad**: P1 — XSS persistente en descripciones, CMS, UGC

---

## 1. Objetivo
Garantizar que **ningún contenido HTML malicioso** pueda:
- Ejecutar JavaScript en contexto de víctima (XSS almacenado/reflejado)
- Evadir DOMPurify / sanitizador configurado (mutation XSS, namespace confusion)
- Inyectar CSS malicioso (CSS injection, keystroke logging, UI redressing)
- Contaminar prototipos (prototype pollution via atributos)
- Realizar clobbering de variables globales (DOM clobbering)

---

## 2. Superficie de Ataque

| Punto de Entrada | Vectores |
|------------------|----------|
| **Descripciones de producto (admin)** | HTML rico via WYSIWYG, paste desde Word, markdown → HTML |
| **CMS / Páginas estáticas** | Contenido editorial, landing pages |
| **Comentarios / Reseñas (futuro)** | UGC no confiable |
| **Importación CSV/JSON** | Campos HTML en bulk upload |
| **API pública (webhooks)** | Contenido de terceros (Cloudinary metadata, etc.) |

---

## 3. Escenarios Adversariales Obligatorios

### 3.1 Mutation XSS (mXSS) — Bypass DOMPurify
```typescript
// tests/adversarial/html-sanitizer/test-mutation-xss.test.ts
import { sanitize } from "@/lib/html-sanitizer";
import { JSDOM } from "jsdom";

const MXSS_PAYLOADS = [
    // Namespace confusion: SVG en HTML
    `<svg><p><style><img src=x onerror=alert(1)>`,
    `<math><mtext></mtext><script>alert(1)</script>`,
    
    // Parser differential: innerHTML vs DOMParser
    `<form><button formaction="javascript:alert(1)">Click</button></form>`,
    
    // Template literal injection
    `<template><img src=x onerror=alert(1)></template>`,
    
    // DOMPurify bypasses históricos (CVE-2020-6833, etc.)
    `<svg><g onload=alert(1)></g></svg>`,
    `<details open ontoggle=alert(1)>`,
    `<dialog open onclose=alert(1)></dialog>`,
];

describe("Mutation XSS resistance", () => {
    MXSS_PAYLOADS.forEach((payload) => {
        test(`blocks mXSS: ${payload.slice(0, 50)}`, () => {
            const clean = sanitize(payload);
            const dom = new JSDOM(clean, { runScripts: "dangerously" });
            // No debe haber scripts ejecutables
            const scripts = dom.window.document.querySelectorAll("script");
            expect(scripts.length).toBe(0);
            // No event handlers
            const allElements = dom.window.document.querySelectorAll("*");
            allElements.forEach(el => {
                expect(el.getAttribute("onerror")).toBeNull();
                expect(el.getAttribute("onload")).toBeNull();
                expect(el.getAttribute("onclick")).toBeNull();
                // ... todos los on*
            });
        });
    });
});
```

### 3.2 CSS Injection / Exfiltration
```typescript
const CSS_INJECTION_PAYLOADS = [
    // Keystroke logging via CSS
    `<input style="background: url(/log?k=a)" onkeydown="this.style.background='url(/log?k='+event.key)">`,
    
    // UI Redressing / Clickjacking
    `<div style="position:fixed;top:0;left:0;width:100vw;height:100vh;opacity:0;z-index:9999"></div>`,
    
    // Data exfiltration via font-face
    `<style>@font-face {font-family:x;src:url(/steal?data=)} body{font-family:x}</style>`,
    
    // CSS parser confusion
    `<style><!--</style><script>alert(1)</script>`,
];

CSS_INJECTION_PAYLOADS.forEach((payload) => {
    test(`strips CSS injection: ${payload.slice(0, 50)}`, () => {
        const clean = sanitize(payload);
        expect(clean).not.toContain("url(");
        expect(clean).not.toContain("@font-face");
        expect(clean).not.toContain("expression("); // IE legacy
        expect(clean).not.toContain("behavior:");   // IE legacy
    });
});
```

### 3.3 Prototype Pollution via Atributos
```typescript
const PROTO_POLLUTION_PAYLOADS = [
    `<div data-__proto__-polluted="true"></div>`,
    `<div data-constructor-prototype-polluted="true"></div>`,
    `<img data-__proto__-src="x" onerror=alert(1)>`,
    `<form data-constructor-prototype-action="javascript:alert(1)"></form>`,
];

PROTO_POLLUTION_PAYLOADS.forEach((payload) => {
    test(`prevents prototype pollution: ${payload}`, () => {
        const clean = sanitize(payload);
        const dom = new JSDOM(clean);
        // Verificar que Object.prototype no contaminado
        expect(Object.prototype.polluted).toBeUndefined();
        expect(Object.prototype.src).toBeUndefined();
        expect(Object.prototype.action).toBeUndefined();
    });
});
```

### 3.4 DOM Clobbering
```typescript
const CLOBBERING_PAYLOADS = [
    // Sobrescribe window.config, window.user, etc.
    `<form id="config"><input name="apiKey" value="stolen"></form>`,
    `<a id="user" href="javascript:alert(1)"></a>`,
    `<img name="submit" src="x">`,  // clobbera form.submit()
];

CLOBBERING_PAYLOADS.forEach((payload) => {
    test(`prevents DOM clobbering: ${payload}`, () => {
        const clean = sanitize(payload);
        const dom = new JSDOM(clean, { runScripts: "outside-only" });
        // IDs/names no deben colisionar con propiedades sensibles
        expect(dom.window.config).toBeUndefined();
        expect(dom.window.user).toBeUndefined();
        expect(typeof dom.window.document.forms[0]?.submit).toBe("function");
    });
});
```

### 3.5 SVG XSS (Namespace Confusion)
```typescript
const SVG_XSS_PAYLOADS = [
    `<svg onload=alert(1)></svg>`,
    `<svg><animate onbegin=alert(1)></animate></svg>`,
    `<svg><script>alert(1)</script></svg>`,
    `<svg><foreignObject><script>alert(1)</script></foreignObject></svg>`,
    `<svg><style>@keyframes x{}{background:url(javascript:alert(1))}</style></svg>`,
];

SVG_XSS_PAYLOADS.forEach((payload) => {
    test(`sanitizes SVG XSS: ${payload}`, () => {
        const clean = sanitize(payload);
        const dom = new JSDOM(clean);
        const svgs = dom.window.document.querySelectorAll("svg");
        svgs.forEach(svg => {
            expect(svg.getAttribute("onload")).toBeNull();
            // No scripts dentro de SVG
            expect(svg.querySelector("script")).toBeNull();
        });
    });
});
```

### 3.6 Atributos Peligrosos Permitidos Incorrectamente
```typescript
// Lista de atributos que NUNCA deben permitirse
const FORBIDDEN_ATTRS = [
    "onerror", "onload", "onclick", "onmouseover", "onfocus", "onblur",
    "onkeydown", "onkeyup", "onkeypress", "onsubmit", "onreset",
    "onchange", "onselect", "oninput", "oninvalid", "onanimationstart",
    "ontransitionend", "onwheel", "ondrag", "ondrop", "onscroll",
    "formaction", "formmethod", "formenctype", "formtarget", "formnovalidate",
    "href", "src", "action", "background", "dynsrc", "lowsrc",
    "style", // si no se sanitiza CSS interno
];

const ATTR_INJECTION_PAYLOADS = FORBIDDEN_ATTRS.map(attr => 
    `<div ${attr}="alert(1)"></div>`
);

ATTR_INJECTION_PAYLOADS.forEach((payload) => {
    test(`strips forbidden attribute: ${payload}`, () => {
        const clean = sanitize(payload);
        expect(clean).not.toContain("alert(1)");
        // El atributo debe ser removido completamente
        const dom = new JSDOM(clean);
        const el = dom.window.document.querySelector("div");
        FORBIDDEN_ATTRS.forEach(attr => {
            expect(el.hasAttribute(attr)).toBe(false);
        });
    });
});
```

### 3.7 Payloads Codificados / Doble Codificación
```typescript
const ENCODED_PAYLOADS = [
    // HTML entity encoding
    `<img src=x onerror="alert(1)">`,
    `<img src=x onerror=&#34;alert(1)&#34;>`,
    `<img src=x onerror=&#x22;alert(1)&#x22;>`,
    
    // Unicode / UTF-7
    `<img src=x onerror=alert(1)>` (con BOM UTF-7),
    
    // Double encoding
    `<img src=x onerror="alert(1)">`,
    
    // Null bytes
    `<img src=x onerror=alert(1)\0>`,
    
    // Invalid UTF-8 sequences
    `<img src=x onerror=alert(1)>`,
];

ENCODED_PAYLOADS.forEach((payload) => {
    test(`handles encoded payload: ${payload.slice(0, 50)}`, () => {
        const clean = sanitize(payload);
        expect(clean).not.toContain("alert(1)");
    });
});
```

---

## 4. Property-Based Testing (fast-check)

```typescript
// tests/adversarial/html-sanitizer/property-based.test.ts
import * as fc from "fast-check";
import { sanitize } from "@/lib/html-sanitizer";
import { JSDOM } from "jsdom";

// Generador de HTML "casi válido" con payloads escondidos
const adversarialHtml = fc.oneof(
    fc.string({maxLength: 5000}).map(s => `<div>${s}</div>`),
    fc.record({
        tag: fc.stringMatching(/^[a-z][a-z0-9-]*$/),
        attrs: fc.dictionary(fc.string(), fc.string()),
        children: fc.array(fc.string(), {maxLength: 10}),
    }).map(({tag, attrs, children}) => 
        `<${tag} ${Object.entries(attrs).map(([k,v]) => `${k}="${v}"`).join(" ")}>${children.join("")}</${tag}>`
    ),
    // Payloads conocidos inyectados en posiciones aleatorias
    fc.tuple(
        fc.string({maxLength: 100}),
        fc.constantFrom(...MXSS_PAYLOADS, ...CSS_INJECTION_PAYLOADS),
        fc.string({maxLength: 100})
    ).map(([pre, payload, post]) => `${pre}${payload}${post}`)
);

test("sanitizer never allows script execution", () => {
    fc.assert(fc.property(adversarialHtml, (dirty) => {
        const clean = sanitize(dirty);
        const dom = new JSDOM(clean, { runScripts: "dangerously" });
        
        // 1. No scripts ejecutables
        const scripts = dom.window.document.querySelectorAll("script");
        if (scripts.length > 0) return false;
        
        // 2. No event handlers
        const all = dom.window.document.querySelectorAll("*");
        for (const el of all) {
            for (const attr of el.attributes) {
                if (attr.name.startsWith("on")) return false;
            }
        }
        
        // 3. No javascript: URLs
        const links = dom.window.document.querySelectorAll("a[href], area[href], form[action]");
        for (const link of links) {
            const href = link.getAttribute("href") || link.getAttribute("action");
            if (href?.toLowerCase().startsWith("javascript:")) return false;
        }
        
        return true;
    }), {numRuns: 10000, verbose: true});
});
```

---

## 5. Herramientas y Recursos

| Herramienta | Uso |
|-------------|-----|
| **DOMPurify Test Suite** | `npm run test` en DOMPurify repo — 1000+ casos |
| **XSS Filter Evasion Cheat Sheet** | OWASP / PortSwigger — payloads actualizados |
| **Mutation XSS Wiki** | `https://github.com/cure53/DOMPurify/wiki/Mutation-XSS` |
| **HTML Sanitizer API (native)** | `new Sanitizer().sanitize(dirty)` — baseline nativo |
| **fast-check** | Property-based testing en TypeScript |

---

## 6. Criterios de Aceptación

- [ ] 0 mXSS en DOMPurify test suite + 5000 payloads generados
- [ ] 0 CSS injection / exfiltration vectors
- [ ] 0 prototype pollution via atributos `data-*`
- [ ] 0 DOM clobbering de propiedades sensibles (config, user, submit, etc.)
- [ ] 0 SVG XSS (namespace confusion)
- [ ] 100% atributos `on*` y `javascript:` URLs removidos
- [ ] Payloads codificados (HTML entities, double encoding, UTF-7) neutralizados
- [ ] Performance: sanitize 10KB HTML < 5ms (P99)
- [ ] Compatibilidad: output válido HTML5, sin romper WYSIWYG legítimo

---

## 7. Integración CI

```yaml
jobs:
  adversarial-html-sanitizer:
    runs-on: ubuntu-latest
    timeout-minutes: 30
    steps:
      - uses: actions/checkout@v4
      - name: Install deps
        run: cd frontend && npm ci
      - name: Run DOMPurify official test suite
        run: cd frontend && npx jest node_modules/dompurify/test/ --passWithNoTests
      - name: Run adversarial suite
        run: cd frontend && npm test -- --testPathPattern=adversarial/html-sanitizer
      - name: Property-based (fast-check)
        run: cd frontend && npm test -- --testPathPattern=property-based
      - name: Performance benchmark
        run: cd frontend && npm run benchmark:sanitizer
```

---

## 8. Referencias de Código del Proyecto

- `frontend/src/tests/html-sanitizer.test.ts`
- `frontend/src/lib/html-sanitizer.ts` (o similar)
- `frontend/src/components/WYSIWYG/` — si existe
- `backend/api/app/schemas/product.py` — validación server-side descripción