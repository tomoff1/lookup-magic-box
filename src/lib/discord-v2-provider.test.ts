import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchDiscordV2Profile,
  retryAtFromHeader,
  DiscordV2ProviderError,
} from "./discord-v2-provider.server";

const id = "372116843129933824";
const requestId = "209b2a25-fc44-40dd-a6a8-b3d4c74593ec";
const now = Date.parse("2026-12-04T20:00:00Z");
const payload = {
  success: true,
  userId: id,
  username: "authorized-test",
  displayName: "Test",
  accountCreatedAt: "2017-10-24T00:00:00Z",
  lastSeenAt: "2026-12-04T12:00:00Z",
  counts: { messages: 999, privateInformation: "never-return" },
  avatarUrl: `https://cdn.discordapp.com/avatars/${id}/abc.png`,
  badges: ["Test badge"],
  bio: "never-return",
  detectedPii: { email: "never-return" },
  guildTag: "never-return",
};
const response = (body: unknown, status = 200, headers: HeadersInit = {}) =>
  new Response(JSON.stringify(body), { status, headers });
function call(body: unknown = payload, status = 200, headers: HeadersInit = {}) {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response(body, status, headers));
  return {
    fetcher,
    run: () => fetchDiscordV2Profile(id, requestId, { key: "test-server-only", fetcher, now }),
  };
}
afterEach(() => vi.unstubAllEnvs());

describe("Arès Discord V2 adapter", () => {
  it("calls only the documented fixed endpoint with a server Authorization header", async () => {
    const { fetcher, run } = call();
    await run();
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, options] = fetcher.mock.calls[0];
    expect(url).toBe(`https://arees.top/api/external/v1/users/${id}/profile`);
    expect(String(url)).not.toContain("test-server-only");
    expect(options).toMatchObject({
      redirect: "manual",
      headers: {
        Authorization: "Bearer test-server-only",
        Accept: "application/json",
        "X-Request-Id": requestId,
      },
    });
  });
  it("projects only the consented identity fields and strips sensitive additions", async () => {
    const { profile } = await call().run();
    expect(profile).toEqual({
      userId: id,
      username: "authorized-test",
      displayName: "Test",
      accountCreatedAt: payload.accountCreatedAt,
      avatarUrl: payload.avatarUrl,
      badges: ["Test badge"],
    });
    expect(JSON.stringify(profile)).not.toContain("never-return");
  });
  it("treats protected and unobserved profiles alike despite a derivable creation date", async () => {
    const result = await call({
      ...payload,
      username: null,
      displayName: null,
      avatarUrl: null,
      badges: [],
    }).run();
    expect(result.profile).toBeNull();
  });
  it("rejects an identity mismatch and malformed provider response", async () => {
    await expect(call({ ...payload, userId: "999999999999999999" }).run()).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
    });
    await expect(call({ success: true, userId: id }).run()).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
    });
  });
  it("never forwards avatar URLs to unapproved origins or credentials", async () => {
    for (const avatarUrl of [
      "https://example.com/track",
      "https://cdn.discordapp.com@evil.example/a.png",
      "http://cdn.discordapp.com/avatars/x/y.png",
      "https://cdn.discordapp.com/avatars/x/y.png?token=private",
    ]) {
      expect((await call({ ...payload, avatarUrl }).run()).profile?.avatarUrl).toBeNull();
    }
  });
  it("refuses missing credentials and malformed IDs before any network call", async () => {
    vi.stubEnv("DISCORD_V2_API_KEY", "");
    const fetcher = vi.fn<typeof fetch>();
    await expect(fetchDiscordV2Profile(id, requestId, { fetcher })).rejects.toMatchObject({
      code: "NOT_CONFIGURED",
    });
    await expect(
      fetchDiscordV2Profile("../../other", requestId, { key: "test", fetcher }),
    ).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
  });
  it.each([
    [429, "RATE_LIMITED"],
    [429, "QUOTA_EXCEEDED"],
    [503, "UNAVAILABLE"],
  ] as const)(
    "honors Retry-After for %s/%s without retrying a chargeable call",
    async (status, code) => {
      const { run, fetcher } = call(
        { success: false, code, error: "private server detail" },
        status,
        { "Retry-After": "120" },
      );
      const error = await run().catch((error) => error);
      expect(error).toMatchObject({ code, retryAt: "2026-12-04T20:02:00.000Z" });
      expect(error.message).not.toContain("private server detail");
      expect(fetcher).toHaveBeenCalledTimes(1);
    },
  );
  it.each([401, 403, 500, 302])("sanitizes HTTP %s, refusing redirects", async (status) => {
    const { run, fetcher } = call({ code: "INTERNAL", error: "test-server-only" }, status, {
      Location: "https://different.example/steal",
    });
    await expect(run()).rejects.toBeInstanceOf(DiscordV2ProviderError);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("sets a shared cooldown from exhausted successful quota and rate headers", async () => {
    expect(
      (
        await call(payload, 200, {
          "X-Quota-Remaining": "0",
          "X-Quota-Scope": "monthly",
          "X-Quota-Period": "2026-12",
        }).run()
      ).blockedUntil,
    ).toBe("2027-01-01T00:00:00.000Z");
    expect(
      (await call(payload, 200, { "X-Quota-Remaining": "0", "X-Quota-Scope": "daily" }).run())
        .blockedUntil,
    ).toBe("2026-12-05T00:00:00.000Z");
    expect(
      (
        await call(payload, 200, {
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset": String((now + 40000) / 1000),
        }).run()
      ).blockedUntil,
    ).toBe("2026-12-04T20:00:40.000Z");
  });
  it("handles network failures and bounds response sizes without leaking data", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new Error("request with test-server-only failed"));
    await expect(
      fetchDiscordV2Profile(id, requestId, { key: "test", fetcher, now }),
    ).rejects.toMatchObject({ code: "UNAVAILABLE", retryAt: "2026-12-04T20:00:30.000Z" });
    await expect(call({ ...payload, padding: "x".repeat(130 * 1024) }).run()).rejects.toMatchObject(
      { code: "INVALID_RESPONSE" },
    );
  });
  it("uses bounded cooldowns for missing or invalid Retry-After", () => {
    expect(retryAtFromHeader("not-a-delay", now, 60)).toBe("2026-12-04T20:01:00.000Z");
    expect(retryAtFromHeader("0", now, 60)).toBe("2026-12-04T20:00:01.000Z");
  });
});
