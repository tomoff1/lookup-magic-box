import { describe, expect, it } from "vitest";
import { isDiscordId, isFootprintEmpty, nextFootprintRefresh, sanitizeFootprint } from "./discord-footprint";

describe("Mon empreinte Discord", () => {
  it("n'affiche jamais les infos d'un tiers", () => {
    const f = sanitizeFootprint({ profile: {}, names: {}, servers: {}, pii: { items: [
      { type: "identity_dump", value: "Jean Dupont, 12 rue X", detectedAt: "2026-01-01T00:00:00Z" },
      { type: "email", value: "moi@exemple.fr", detectedAt: "2026-01-01T00:00:00Z" },
    ] } });
    expect(f.pii.map(p => p.type)).toEqual(["email"]);
  });

  it("limite l'analyse à une fois par 24 h", () => {
    const now = new Date("2026-12-05T12:00:00Z");
    expect(nextFootprintRefresh("2026-12-05T00:00:00Z", now)).toBe("2026-12-06T00:00:00.000Z");
    expect(nextFootprintRefresh("2026-12-04T11:59:00Z", now)).toBeNull();
    expect(nextFootprintRefresh(null, now)).toBeNull();
  });

  it("signale les rubriques non reçues et l'absence de données", () => {
    const f = sanitizeFootprint({ profile: { username: null, counts: {} }, names: { usernames: [], displayNames: [] } });
    expect(f.missing).toEqual(["serveurs", "infos personnelles"]);
    expect(isFootprintEmpty(f)).toBe(true);
  });

  it("n'accepte qu'un identifiant Discord numérique", () => {
    expect(isDiscordId("123456789012345678")).toBe(true);
    expect(isDiscordId("1234/../search")).toBe(false);
  });
});
