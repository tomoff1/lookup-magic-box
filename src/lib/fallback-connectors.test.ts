import { describe, expect, it } from "vitest";
import { canSearchWithoutDatabase, takeRateSlot } from "./fallback-connectors";

describe("mode sans base de données", () => {
  it("réserve les recherches du bot à l'administrateur", () => {
    expect(canSearchWithoutDatabase(true)).toBe(true);
    expect(canSearchWithoutDatabase(false)).toBe(false);
  });

  it("bloque une clé signée au-delà de sa limite horaire puis la libère", () => {
    const store = new Map<string, number[]>();
    for (let i = 0; i < 3; i++) expect(takeRateSlot(store, "k", 1000 + i, 3)).toBe(true);
    expect(takeRateSlot(store, "k", 2000, 3)).toBe(false);
    expect(takeRateSlot(store, "autre", 2000, 3)).toBe(true);
    expect(takeRateSlot(store, "k", 1000 + 3_600_001, 3)).toBe(true);
  });
});
