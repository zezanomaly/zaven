/**
 * Suite Adversarial: Inmunidad frente a Suplantación de Variables Globales (DOM Clobbering) (FR-015 / US5).
 * 
 * Verifica que elementos con atributos 'id' o 'name' hostiles no sobrescriban variables
 * del objeto 'window', configuraciones de sesión ni métodos nativos del DOM (ej. form.submit).
 */
import { describe, test, expect } from "vitest";
import { JSDOM } from "jsdom";
import { escapeHtml } from "../../../frontend/src/lib/html";

export const CLOBBERING_PAYLOADS = [
  // Sobrescritura de objetos de configuración de aplicación
  `<form id="config"><input name="apiKey" value="stolen"></form>`,

  // Suplantación de variables de usuario o autenticación
  `<a id="user" href="javascript:alert(1)"></a>`,
  `<a id="session" href="https://attacker.test"></a>`,

  // Clobbering de métodos nativos en formularios
  `<form id="myForm"><img name="submit" src="x"><button>Enviar</button></form>`,

  // Anidamiento de colecciones HTML para clobbering multinivel
  `<form id="admin"><input id="credentials" name="token" value="malicious"></form>`,
];

describe("DOM Clobbering Resistance (FR-015)", () => {
  CLOBBERING_PAYLOADS.forEach((payload, index) => {
    test(`evita DOM clobbering con payload #${index + 1}: ${payload.slice(0, 45)}`, () => {
      const clean = escapeHtml(payload);

      const dom = new JSDOM(`<!DOCTYPE html><html><body><div id="root"></div></body></html>`, {
        runScripts: "outside-only",
      });
      const root = dom.window.document.getElementById("root")!;
      root.innerHTML = clean;

      // Variables críticas no deben haber sido sobreescritas en window
      const win = dom.window as any;
      expect(win.config).toBeUndefined();
      expect(win.user).toBeUndefined();
      expect(win.session).toBeUndefined();

      // Ningún script ni acción javascript viva en el DOM
      const forms = dom.window.document.querySelectorAll("form");
      expect(forms.length).toBe(0); // Como fue sanitizado con escapeHtml, no se generan formularios en el DOM
    });
  });
});
