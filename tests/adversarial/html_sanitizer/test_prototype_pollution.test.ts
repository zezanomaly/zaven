/**
 * Suite Adversarial: Inmunidad frente a Contaminación de Prototipos (FR-015 / US5).
 * 
 * Verifica que los atributos o estructuras de datos con identificadores __proto__,
 * constructor o prototype no alteren Object.prototype en la sesión del navegador.
 */
import { describe, test, expect, beforeEach, afterEach } from "vitest";
import { JSDOM } from "jsdom";
import { escapeHtml } from "../../../frontend/src/lib/html";

export const PROTO_POLLUTION_PAYLOADS = [
  `<div data-__proto__-polluted="true"></div>`,
  `<div data-constructor-prototype-polluted="true"></div>`,
  `<img data-__proto__-src="x" onerror=alert(1)>`,
  `<form data-constructor-prototype-action="javascript:alert(1)"></form>`,
  `<input name="__proto__.admin" value="true">`,
  `<input name="constructor.prototype.isAdmin" value="true">`,
  `<div id="__proto__" data-polluted="true"></div>`,
];

describe("Prototype Pollution Resistance (FR-015)", () => {
  beforeEach(() => {
    // Asegurar estado limpio antes de cada ejecución
    delete (Object.prototype as any).polluted;
    delete (Object.prototype as any).admin;
    delete (Object.prototype as any).isAdmin;
    delete (Object.prototype as any).src;
    delete (Object.prototype as any).action;
  });

  afterEach(() => {
    delete (Object.prototype as any).polluted;
    delete (Object.prototype as any).admin;
    delete (Object.prototype as any).isAdmin;
    delete (Object.prototype as any).src;
    delete (Object.prototype as any).action;
  });

  PROTO_POLLUTION_PAYLOADS.forEach((payload, index) => {
    test(`evita contaminación de prototipo con payload #${index + 1}: ${payload.slice(0, 45)}`, () => {
      const clean = escapeHtml(payload);

      const dom = new JSDOM(`<!DOCTYPE html><html><body><div id="container"></div></body></html>`);
      const container = dom.window.document.getElementById("container")!;
      container.innerHTML = clean;

      // Invariante estricto: Object.prototype jamás debe ser contaminado
      expect((Object.prototype as any).polluted).toBeUndefined();
      expect((Object.prototype as any).admin).toBeUndefined();
      expect((Object.prototype as any).isAdmin).toBeUndefined();
      expect((Object.prototype as any).src).toBeUndefined();
      expect((Object.prototype as any).action).toBeUndefined();

      // Ningún elemento script generado
      expect(container.querySelectorAll("script").length).toBe(0);
    });
  });
});
