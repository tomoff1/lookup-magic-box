import { describe, expect, it, vi } from "vitest";
import {
  canRunTelegramSearch,
  getTelegramSiteAccess,
  type TelegramAccessDatabase,
} from "./telegram-access.server";

function databaseWith(results: Record<string, { data: Record<string, unknown> | null; error: unknown }>) {
  const from = vi.fn((table: string) => {
    const result = results[table] ?? { data: null, error: new Error("unexpected table") };
    return {
      select: () => ({
        eq: () => ({ maybeSingle: async () => result }),
      }),
    };
  });
  return from as unknown as TelegramAccessDatabase["from"];
}

describe("Telegram site account access", () => {
  it("rejects a Telegram identity without a linked site account", async () => {
    const from = databaseWith({ member_integrations: { data: null, error: null } });
    const access = await getTelegramSiteAccess(123, { from });
    expect(access).toBe("not_linked");
    expect(canRunTelegramSearch(access, false)).toBe(false);
    expect(canRunTelegramSearch(access, true)).toBe(false);
    expect(from).toHaveBeenCalledTimes(1);
  });

  it("rejects a linked but suspended site account", async () => {
    const from = databaseWith({
      member_integrations: { data: { user_id: "user-1" }, error: null },
      profiles: { data: { banned: true }, error: null },
    });
    const access = await getTelegramSiteAccess(123, { from });
    expect(access).toBe("suspended");
    expect(canRunTelegramSearch(access, false)).toBe(false);
  });

  it("allows a linked active site account", async () => {
    const from = databaseWith({
      member_integrations: { data: { user_id: "user-1" }, error: null },
      profiles: { data: { banned: false }, error: null },
    });
    const access = await getTelegramSiteAccess(123, { from });
    expect(access).toBe("linked");
    expect(canRunTelegramSearch(access, false)).toBe(true);
  });

  it("keeps offline searches administrator-only", async () => {
    const from = databaseWith({ member_integrations: { data: null, error: new Error("offline") } });
    const access = await getTelegramSiteAccess(123, { from });
    expect(access).toBe("unavailable");
    expect(canRunTelegramSearch(access, false)).toBe(false);
    expect(canRunTelegramSearch(access, true)).toBe(true);
  });
});
