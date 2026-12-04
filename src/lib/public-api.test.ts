import { describe, expect, it } from "vitest";
import {
  buildError,
  cleanKey,
  FREE_ERROR_CODES,
  fixMojibake,
  normalizeRecords,
  paginate,
  parsePage,
  resolveType,
} from "./public-api";

describe("API publique", () => {
  it("un module désactivé ne coûte aucun crédit et répond 503 avec code", () => {
    expect(FREE_ERROR_CODES).toContain("MODULE_UNAVAILABLE");
    const e = buildError("MODULE_UNAVAILABLE", "x", "rid", { credits_left: 12 });
    expect(e.status).toBe(503);
    expect(e.body).toEqual({ success: false, error: "x", code: "MODULE_UNAVAILABLE", request_id: "rid", credits_left: 12 });
  });

  it("des sources toutes en panne ne coûtent rien non plus", () => {
    expect(FREE_ERROR_CODES).toContain("PROVIDER_ERROR");
  });

  it("pagine au-delà de 150 lignes avec offset", () => {
    const items = Array.from({ length: 230 }, (_, i) => i);
    const p1 = paginate(items, { limit: 150, offset: 0 });
    expect(p1).toMatchObject({ total: 230, count: 150, has_more: true, next_offset: 150 });
    const p2 = paginate(items, { limit: 150, offset: 150 });
    expect(p2).toMatchObject({ count: 80, has_more: false, next_offset: null });
    expect(p2.items[0]).toBe(150);
  });

  it("borne limit au maximum et refuse les valeurs invalides", () => {
    expect(parsePage("9999", undefined)).toEqual({ limit: 500, offset: 0 });
    expect(parsePage("0", "0")).toHaveProperty("error");
    expect(parsePage("10", "-1")).toHaveProperty("error");
  });

  it("répare les accents perdus", () => {
    expect(fixMojibake("FranÃ§ois LefÃ¨vre")).toBe("François Lefèvre");
    expect(fixMojibake("Élodie")).toBe("Élodie");
  });

  it("supprime les points et accents des noms de champs et imbrique les listes", () => {
    expect(cleanKey("Prénom")).toBe("prenom");
    const [rec] = normalizeRecords([
      { "phones.1.number": "0611", "phones.2.number": "0622", "adresse.ville": "Lyon", source_dataset: "base_a" },
    ]);
    expect(rec).toEqual({ dataset: "base_a", data: { phones: [{ number: "0611" }, { number: "0622" }], adresse: { ville: "Lyon" } } });
  });

  it("regroupe les fiches par base d'origine", () => {
    const out = normalizeRecords([
      { a: "1", source_dataset: "A" },
      { b: "2", source_dataset: "B" },
      { a: "3", source_dataset: "A" },
    ]);
    expect(out.map((r) => r.dataset)).toEqual(["A", "A", "B"]);
  });

  it("accepte l'alias tiktok_contact et refuse les types inconnus", () => {
    expect(resolveType("tiktok_contact")).toBe("tiktok");
    expect(resolveType("TIKTOK")).toBe("tiktok");
    expect(resolveType("nope")).toBeNull();
  });
});
