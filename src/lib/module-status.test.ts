import { describe, expect, it } from "vitest";
import { classifyStatus, combineStates } from "./module-status";

describe("statut des modules", () => {
  it("OK = opérationnel", () => expect(classifyStatus("OK · 5 résultats · 395 ms")).toBe("ok"));
  it("réponse invalide = perturbé", () => expect(classifyStatus("Réponse fournisseur invalide")).toBe("degraded"));
  it("401 = indisponible", () => expect(classifyStatus("HTTP 401 — clé refusée")).toBe("down"));
  it("jamais testé = inconnu", () => expect(classifyStatus(null)).toBe("unknown"));
  it("une source OK suffit", () => expect(combineStates(["down", "ok"])).toBe("ok"));
});
