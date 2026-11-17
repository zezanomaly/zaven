/**
 * Suite Adversarial: Inmunidad frente a XSS en Gráficos Vectoriales SVG (FR-015 / US5).
 * 
 * Verifica que elementos SVG manipulados con scripts embebidos, animaciones maliciosas
 * (<animate onbegin=...>), <foreignObject> o enlaces javascript: xlink:href sean neutralizados.
 */
import { describe, test, expect } from "vitest";
import { JSDOM } from "jsdom";
import { escapeHtml } from "../../../frontend/src/lib/html";

export const SVG_XSS_PAYLOADS = [
  `<svg onload=alert(1)></svg>`,
  `<svg><animate onbegin=alert(1)></animate></svg>`,
  `<svg><script>alert(1)</script></svg>`,
  `<svg><foreignObject><script>alert(1)</script></foreignObject></svg>`,
  `<svg><style>@keyframes x{}{background:url(javascript:alert(1))}</style></svg>`,
  `<svg><set attributeName="onmouseover" to="alert(1)"/></svg>`,
  `<svg><a xlink:href="javascript:alert(1)"><rect width="100" height="100"/></a></svg>`,
  `<svg><image href="x" onerror="alert(1)"></image></svg>`,
  `<svg xmlns="http://www.w3.org/2000/svg"><circle r="10" onclick="alert(1)"/></svg>`,
];

describe("SVG Vector XSS Resistance (FR-015)", () => {
  SVG_XSS_PAYLOADS.forEach((payload, index) => {
    test(`neutraliza vector SVG XSS #${index + 1}: ${payload.slice(0, 45)}`, () => {
      const clean = escapeHtml(payload);

      // Verificación de desinfección léxica
      expect(clean).not.toContain("<svg");
      expect(clean).not.toContain("<script");
      expect(clean).not.toContain("<animate");

      // Verificación en contenedor DOM
      const dom = new JSDOM(`<!DOCTYPE html><html><body><div id="canvas"></div></body></html>`, {
        runScripts: "outside-only",
      });
      const canvas = dom.window.document.getElementById("canvas")!;
      canvas.innerHTML = clean;

      // Ningún elemento svg vivo en el documento
      const svgs = dom.window.document.querySelectorAll("svg");
      expect(svgs.length).toBe(0);

      // Ningún script ni controlador de eventos
      expect(dom.window.document.querySelectorAll("script").length).toBe(0);
      const allElements = canvas.querySelectorAll("*");
      allElements.forEach((el) => {
        for (const attr of Array.from(el.attributes) as Attr[]) {
          expect(attr.name.toLowerCase().startsWith("on")).toBe(false);
          expect(attr.value.toLowerCase()).not.toContain("javascript:");
        }
      });
    });
  });
});
