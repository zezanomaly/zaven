/**
 * Suite Adversarial: Fuzzing Generativo Basado en Propiedades con fast-check (FR-015 / FR-016 / US5).
 * 
 * Somete el motor de sanitización de ZAVEN a 10,000 iteraciones estocásticas de HTML
 * arbitrario, cuasi-válido, malformado y políglota para garantizar que ningún script
 * o manejador de eventos sea ejecutable en el DOM bajo ninguna circunstancia.
 */
import { describe, test, expect } from "vitest";
import * as fc from "fast-check";
import { JSDOM } from "jsdom";
import { escapeHtml } from "../../../frontend/src/lib/html";

const KNOWN_HOSTILE_VECTORS = [
  `<script>alert(1)</script>`,
  `<svg onload=alert(1)>`,
  `<img src=x onerror=alert(1)>`,
  `<a href="javascript:alert(1)">click</a>`,
  `<math><mtext><style><img src=x onerror=alert(1)></style></mtext></math>`,
  `<iframe src="javascript:alert(1)"></iframe>`,
  `<details open ontoggle=alert(1)>`,
  `" onfocus="alert(1)" autofocus="`,
  `' onclick='alert(1)' `,
  `<body onload=alert(1)>`,
];

// Generador de cadenas hostiles combinando caracteres arbitrarios, etiquetas y fragmentos conocidos
const hostileHtmlArbitrary = fc.oneof(
  // Texto y símbolos Unicode aleatorios
  fc.string({ maxLength: 1000 }),

  // Estructuras de etiquetas con atributos y contenidos generados
  fc.record({
    tag: fc.stringMatching(/^[a-z][a-z0-9_-]{0,10}$/),
    attrName: fc.stringMatching(/^[a-z][a-z0-9_-]{0,10}$/),
    attrValue: fc.string({ maxLength: 50 }),
    inner: fc.string({ maxLength: 100 }),
  }).map(({ tag, attrName, attrValue, inner }) => `<${tag} ${attrName}="${attrValue}">${inner}</${tag}>`),

  // Inyección de vectores hostiles entre prefijos y sufijos aleatorios
  fc.tuple(
    fc.string({ maxLength: 50 }),
    fc.constantFrom(...KNOWN_HOSTILE_VECTORS),
    fc.string({ maxLength: 50 }),
  ).map(([pre, payload, post]) => `${pre}${payload}${post}`),

  // Cadenas con combinaciones de comillas y delimitadores
  fc.array(fc.constantFrom("<", ">", '"', "'", "&", "/", "script", "img", "onerror", "onload", " "), {
    minLength: 1,
    maxLength: 60,
  }).map((chars) => chars.join("")),
);

describe("Property-Based Generative Fuzzing with fast-check (FR-015 / FR-016)", () => {
  const isCi = process.env.CI === "true" || process.env.GITHUB_ACTIONS === "true";
  const numRuns = isCi ? 10000 : 2000;

  test(
    `el sanitizador neutraliza de forma invariante scripts y eventos (${numRuns} iteraciones)`,
    () => {
      const dom = new JSDOM(`<!DOCTYPE html><html><body><div id="sandbox"></div></body></html>`, {
        runScripts: "outside-only",
      });
      const sandbox = dom.window.document.getElementById("sandbox")!;

      fc.assert(
        fc.property(hostileHtmlArbitrary, (dirtyInput) => {
          const clean = escapeHtml(dirtyInput);

          // Invariante 1: Delimitadores angulares y comillas críticas nunca aparecen crudos
          if (clean.includes("<") || clean.includes(">")) {
            return false;
          }

          // Invariante 2: Verificación en el DOM de que no se instancian scripts
          sandbox.innerHTML = clean;

          const scripts = sandbox.querySelectorAll("script");
          if (scripts.length > 0) {
            return false;
          }

          // Invariante 3: Ningún elemento tiene controladores de eventos inline
          const allElements = sandbox.querySelectorAll("*");
          for (const el of Array.from(allElements) as Element[]) {
            for (const attr of Array.from(el.attributes)) {
              if (attr.name.toLowerCase().startsWith("on")) {
                return false;
              }
              if (attr.value.toLowerCase().includes("javascript:")) {
                return false;
              }
            }
          }

          return true;
        }),
        {
          numRuns,
          verbose: false,
        },
      );
    },
    {
      timeout: 120_000,
    },
  );
});
