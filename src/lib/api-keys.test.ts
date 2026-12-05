import { describe, expect, it } from "vitest";
import {
  computeExpiresAt,
  formatRemainingDuration,
  getApiKeyStatus,
  MAX_API_KEY_DURATION_HOURS,
  buildClientMessage,
  isIpAllowed,
  isRateLimited,
  isTypeAllowed,
  parseIpList,
} from "./api-keys";

describe("API key expiration rules", () => {
  const fixedNow = new Date("2026-11-26T20:00:00.000Z");

  it("computes expiration timestamp from duration in hours and keeps null for unlimited", () => {
    expect(computeExpiresAt(null, fixedNow)).toBeNull();
    expect(computeExpiresAt(24, fixedNow)).toBe("2026-11-27T20:00:00.000Z");
    expect(computeExpiresAt(24 * 30, fixedNow)).toBe("2026-12-26T20:00:00.000Z");
  });

  it("rejects zero, negative, and out-of-range durations", () => {
    expect(() => computeExpiresAt(0, fixedNow)).toThrow();
    expect(() => computeExpiresAt(-12, fixedNow)).toThrow();
    expect(() => computeExpiresAt(MAX_API_KEY_DURATION_HOURS + 1, fixedNow)).toThrow();
  });

  it("classifies active, expiring soon, expired, and disabled keys", () => {
    expect(getApiKeyStatus({ active: true, expires_at: null }, fixedNow)).toBe("active");
    expect(getApiKeyStatus({ active: false, expires_at: null }, fixedNow)).toBe("disabled");
    expect(getApiKeyStatus({ active: true, expires_at: "2026-11-26T19:59:59.000Z" }, fixedNow)).toBe("expired");
    expect(getApiKeyStatus({ active: false, expires_at: "2026-11-26T19:00:00.000Z" }, fixedNow)).toBe("expired");
    expect(getApiKeyStatus({ active: true, expires_at: "2026-11-27T20:00:00.000Z" }, fixedNow)).toBe("expiring_soon");
    expect(getApiKeyStatus({ active: true, expires_at: "2026-12-10T20:00:00.000Z" }, fixedNow)).toBe("active");
  });

  it("formats remaining time in French for unlimited, active, and expired keys", () => {
    expect(formatRemainingDuration(null, fixedNow)).toBe("Illimitée");
    expect(formatRemainingDuration("2026-11-26T23:30:00.000Z", fixedNow)).toBe("Expire dans 3 h 30 min");
    expect(formatRemainingDuration("2026-11-29T22:00:00.000Z", fixedNow)).toBe("Expire dans 3 j 2 h");
    expect(formatRemainingDuration("2026-11-20T20:00:00.000Z", fixedNow)).toContain("Expirée le");
  });
});
describe("Restrictions d'une clé API", () => {
  it("sans liste de types, tous les types passent ; avec une liste, seuls ceux-là", () => {
    expect(isTypeAllowed(null, "email")).toBe(true);
    expect(isTypeAllowed([], "email")).toBe(true);
    expect(isTypeAllowed(["email", "telephone"], "email")).toBe(true);
    expect(isTypeAllowed(["email", "telephone"], "discord")).toBe(false);
  });

  it("avec une liste d'adresses IP, une autre adresse ou une adresse inconnue est refusée", () => {
    expect(isIpAllowed(null, null)).toBe(true);
    expect(isIpAllowed(["203.0.113.7"], "203.0.113.7")).toBe(true);
    expect(isIpAllowed(["203.0.113.7"], "203.0.113.8")).toBe(false);
    expect(isIpAllowed(["203.0.113.7"], null)).toBe(false);
  });

  it("bloque à partir de la limite d'appels par minute", () => {
    expect(isRateLimited(59, 60)).toBe(false);
    expect(isRateLimited(60, 60)).toBe(true);
  });

  it("trie les adresses IP saisies et signale les mauvaises", () => {
    expect(parseIpList("203.0.113.7, 2001:db8::1\n203.0.113.7 pas-une-ip 999.1.1.1")).toEqual({
      ips: ["203.0.113.7", "2001:db8::1"],
      invalid: ["pas-une-ip", "999.1.1.1"],
    });
  });

  it("le message pour le client contient la clé, la doc et les limites", () => {
    const msg = buildClientMessage({
      key: "ldb_abc",
      origin: "https://lookupdb.org",
      daily_credits: 250,
      expires_at: null,
      rate_per_minute: 30,
      allowed_types: ["email"],
      allowed_ips: null,
    });
    expect(msg).toContain("ldb_abc");
    expect(msg).toContain("https://lookupdb.org/docs");
    expect(msg).toContain("250 par jour");
    expect(msg).toContain("30 appels par minute");
    expect(msg).toContain("Types autorisés : email");
    expect(msg).toContain("sans date de fin");
    expect(msg).not.toContain("Adresses IP autorisées");
  });
});
