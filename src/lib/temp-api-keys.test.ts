import { describe, expect, it } from "vitest";
import { parseDurationSpec, signTempApiKey, verifyTempApiKey } from "./temp-api-keys";

const SECRET = "test-secret-for-signed-temp-keys-32chars";

describe("parseDurationSpec", () => {
  it("parses hours, days, months, and unlimited durations", () => {
    expect(parseDurationSpec("24h")).toBe(86400);
    expect(parseDurationSpec("7j")).toBe(7 * 86400);
    expect(parseDurationSpec("30d")).toBe(30 * 86400);
    expect(parseDurationSpec("3m")).toBe(90 * 86400);
    expect(parseDurationSpec("illimité")).toBe(0);
    expect(parseDurationSpec("illimite")).toBe(0);
  });

  it("rejects invalid or zero-unit durations", () => {
    expect(parseDurationSpec("")).toBeNull();
    expect(parseDurationSpec("0h")).toBeNull();
    expect(parseDurationSpec("-5j")).toBeNull();
    expect(parseDurationSpec("abc")).toBeNull();
    expect(parseDurationSpec("9999m")).toBeNull();
  });
});

describe("signTempApiKey & verifyTempApiKey", () => {
  it("accepts a valid timed key before expiration and rejects it after", async () => {
    const now = 1_760_000_000;
    const created = await signTempApiKey(SECRET, { label: "Revendeur", durationSeconds: 3600, nowSec: now });
    expect(created.key.startsWith("ldb_t1_")).toBe(true);
    expect(created.expiresAt).toBe(now + 3600);

    const valid = await verifyTempApiKey(SECRET, created.key, now + 1800);
    expect(valid).toEqual({ ok: true, label: "Revendeur", expiresAt: now + 3600, createdAt: now });

    const expired = await verifyTempApiKey(SECRET, created.key, now + 3600);
    expect(expired).toEqual({ ok: false, reason: "expired" });
  });

  it("accepts an unlimited key indefinitely", async () => {
    const now = 1_760_000_000;
    const created = await signTempApiKey(SECRET, { label: "VIP", durationSeconds: 0, nowSec: now });
    expect(created.expiresAt).toBeNull();
    const res = await verifyTempApiKey(SECRET, created.key, now + 10 * 365 * 86400);
    expect(res).toEqual({ ok: true, label: "VIP", expiresAt: null, createdAt: now });
  });

  it("rejects tampered tokens or wrong secrets", async () => {
    const now = 1_760_000_000;
    const created = await signTempApiKey(SECRET, { label: "Client", durationSeconds: 3600, nowSec: now });
    const tampered = `${created.key.slice(0, -1)}${created.key.endsWith("a") ? "b" : "a"}`;
    expect(await verifyTempApiKey(SECRET, tampered, now)).toEqual({ ok: false, reason: "invalid" });
    expect(await verifyTempApiKey("other-secret-value-000000000000", created.key, now)).toEqual({
      ok: false,
      reason: "invalid",
    });
  });
});