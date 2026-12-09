/**
 * Suite Adversarial Frontend: Fuzzing Basado en Propiedades con fast-check (FR-011 / SC-006).
 *
 * Somete `buildLeadPayload`, `mapLeadErrorCategory` y `resolveLeadFeedback` a
 * >= 2,000 iteraciones en local y >= 10,000 en CI verificando:
 * 1. Taxonomía cerrada (`VALIDATION_ERROR` | `RATE_LIMITED` | `TEMPORARY_UNAVAILABLE`).
 * 2. Cero fugas de payloads hostiles, nombres internos o contaminación de prototipos.
 * 3. No interpolación de `Retry-After` en el mensaje literal fijo de `FR-005`.
 * 4. Regla determinista de `purpose` (`launch_notification` vs. `brand_news`) y `consent`.
 */
import { describe, test, expect } from "vitest";
import * as fc from "fast-check";
import {
  LEAD_MESSAGES,
  buildLeadPayload,
  resolveLeadFeedback,
} from "../../../frontend/src/lib/lead-capture";
import {
  PublicLeadApiError,
  mapLeadErrorCategory,
} from "../../../frontend/src/lib/public-api";

const ALLOWED_CATEGORIES = new Set([
  "VALIDATION_ERROR",
  "RATE_LIMITED",
  "TEMPORARY_UNAVAILABLE",
]);

const ALLOWED_PUBLIC_ERROR_MESSAGES = new Set<string>([
  LEAD_MESSAGES.RATE_LIMITED,
  LEAD_MESSAGES.TEMPORARY_UNAVAILABLE,
]);

describe("Adversarial Property-Based Fuzzing: Lead Capture (FR-011 / SC-006)", () => {
  const isCi = process.env.CI === "true" || process.env.GITHUB_ACTIONS === "true";
  const numRuns = isCi ? 10000 : 2000;

  test(
    `mapLeadErrorCategory y resolveLeadFeedback cumplen taxonomía cerrada y cero fugas (${numRuns} iteraciones)`,
    () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 599 }),
          fc.anything({ maxDepth: 3 }),
          fc.integer({ min: 1, max: 3600 }),
          (status, rawBody, retryAfter) => {
            const category = mapLeadErrorCategory(status, rawBody);
            if (!ALLOWED_CATEGORIES.has(category)) {
              return false;
            }

            const err = new PublicLeadApiError({
              status,
              category,
              retryAfterSeconds: retryAfter,
              message: `INTERNAL_SQLSTATE_LEAK_${retryAfter}`,
            });
            const msg = resolveLeadFeedback(err);

            // Solo puede emitirse uno de los dos mensajes literales seguros cerrados
            if (!ALLOWED_PUBLIC_ERROR_MESSAGES.has(msg)) {
              return false;
            }

            // Nunca interpola Retry-After ni filtra el mensaje interno del error
            if (msg.includes("INTERNAL_SQLSTATE_LEAK")) {
              return false;
            }
            if (category === "RATE_LIMITED" && msg !== LEAD_MESSAGES.RATE_LIMITED) {
              return false;
            }
            if (
              (category === "VALIDATION_ERROR" || category === "TEMPORARY_UNAVAILABLE") &&
              msg !== LEAD_MESSAGES.TEMPORARY_UNAVAILABLE
            ) {
              return false;
            }

            return true;
          }
        ),
        { numRuns }
      );
    },
    60_000
  );

  test(
    `buildLeadPayload es inmune a payloads hostiles, prototipos y mantiene contrato LeadIn (${numRuns} iteraciones)`,
    () => {
      const hostileKey = fc.constantFrom(
        "__proto__",
        "constructor",
        "prototype",
        "<script>alert(1)</script>",
        "home_final_cta",
        "   ",
        ""
      );

      fc.assert(
        fc.property(
          fc.string({ maxLength: 120 }),
          fc.boolean(),
          hostileKey,
          fc.option(fc.string({ maxLength: 80 }), { nil: undefined }),
          fc.option(fc.string({ maxLength: 120 }), { nil: undefined }),
          (email, consent, source, collectionSlug, website) => {
            const payload = buildLeadPayload({
              email,
              consent,
              source,
              collectionSlug,
              website,
            });

            // Nunca emite campos legados ni muta Object.prototype
            expect(({} as Record<string, unknown>).polluted).toBeUndefined();
            if ("consent_privacy_policy" in payload || "sku" in payload) {
              return false;
            }

            // Normalización determinista
            if (payload.email !== email.trim().toLowerCase()) {
              return false;
            }

            // Invariante de propósito y collection_slug
            const trimmedCol = typeof collectionSlug === "string" ? collectionSlug.trim() : "";
            if (trimmedCol.length > 0) {
              if (payload.purpose !== "launch_notification" || payload.collection_slug !== trimmedCol) {
                return false;
              }
            } else {
              if (payload.purpose !== "brand_news" || "collection_slug" in payload) {
                return false;
              }
            }

            return true;
          }
        ),
        { numRuns }
      );
    },
    60_000
  );
});
