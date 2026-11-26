import { describe, expect, it } from "vitest";
import {
  computeExpiresAt,
  formatRemainingDuration,
  getApiKeyStatus,
  MAX_API_KEY_DURATION_HOURS,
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