import { describe, expect, it } from "vitest";
import { suspensionInput } from "./suspension";
const base = { userId: "98d53ce9-b02b-4812-ad46-6f5ef2640427", banned: true };
describe("Motifs de bannissement", () => {
  it("refuse une suspension sans motif ou avec seulement des espaces", () => {
    expect(suspensionInput.safeParse(base).success).toBe(false);
    expect(suspensionInput.safeParse({ ...base, reason: "   " }).success).toBe(false);
  });
  it("enregistre un motif nettoyé", () => {
    expect(suspensionInput.parse({ ...base, reason: "  Abus des parrainages  " }).reason).toBe("Abus des parrainages");
  });
  it("limite le motif à 500 caractères", () => {
    expect(suspensionInput.safeParse({ ...base, reason: "a".repeat(500) }).success).toBe(true);
    expect(suspensionInput.safeParse({ ...base, reason: "a".repeat(501) }).success).toBe(false);
  });
  it("autorise la réactivation sans nouveau motif", () => {
    expect(suspensionInput.safeParse({ ...base, banned: false }).success).toBe(true);
  });
});
