/**
 * Suite Adversarial: Inmunidad frente a Mutation XSS (mXSS) y Confusión de Namespaces (FR-015 / US5).
 * 
 * Verifica que las cadenas hostiles diseñadas para mutar durante la interpretación
 * del parser DOM sean neutralizadas sin posibilidad de ejecutar JavaScript.
 */
import { describe, test, expect } from "vitest";
import { JSDOM } from "jsdom";
import { escapeHtml } from "../../../frontend/src/lib/html";

export function sanitize(input: unknown): string {
  return escapeHtml(input);
}

export const MXSS_PAYLOADS = [
  // Namespace confusion: SVG en HTML
  `<svg><p><style><img src=x onerror=alert(1)>`,
  `<math><mtext></mtext><script>alert(1)</script>`,

  // Parser differential: innerHTML vs DOMParser
  `<form><button formaction="javascript:alert(1)">Click</button></form>`,

  // Template literal injection
  `<template><img src=x onerror=alert(1)></template>`,

  // DOMPurify bypasses históricos y elementos interactivos
  `<svg><g onload=alert(1)></g></svg>`,
  `<details open ontoggle=alert(1)>`,
  `<dialog open onclose=alert(1)></dialog>`,

  // Anidamiento exótico de namespaces (MathML / SVG / XHTML)
  `<math><annotation-xml encoding="text/html"><svg><image href="1" onerror="alert(1)"/>`,
  `<form><isindex formaction="javascript:alert(1)">`,
  `<TABLE><TR><TD><DIV><SCRIPT>alert(1)</SCRIPT></DIV></TD></TR></TABLE>`,
  `<noscript><p title="</noscript><img src=x onerror=alert(1)>">`,
  `<svg><desc><![CDATA[</desc><script>alert(1)</script>]]></svg>`,
];

describe("Mutation XSS & Namespace Confusion Resistance (FR-015)", () => {
  MXSS_PAYLOADS.forEach((payload, index) => {
    test(`neutraliza mXSS vector #${index + 1}: ${payload.slice(0, 45)}`, () => {
      const clean = sanitize(payload);

      // Verificación estricta: los delimitadores fueron escapados
      expect(clean).not.toContain("<script");
      expect(clean).not.toContain("<svg");
      expect(clean).not.toContain("<img");

      // Verificación en motor DOM
      const dom = new JSDOM(`<!DOCTYPE html><html><body><div id="container"></div></body></html>`, {
        runScripts: "outside-only",
      });
      const container = dom.window.document.getElementById("container")!;
      container.innerHTML = clean;

      // Ningún elemento script ejecutable en el DOM
      const scripts = container.querySelectorAll("script");
      expect(scripts.length).toBe(0);

      // Ningún event handler inline en ningún elemento
      const allElements = container.querySelectorAll("*");
      allElements.forEach((el) => {
        for (const attr of Array.from(el.attributes) as Attr[]) {
          expect(attr.name.toLowerCase().startsWith("on")).toBe(false);
          expect(attr.value.toLowerCase()).not.toContain("javascript:");
        }
      });
    });
  });
});
