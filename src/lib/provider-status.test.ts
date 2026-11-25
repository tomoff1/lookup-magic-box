import { describe, expect, it } from "vitest";
import { buildPublicModules, providerStatusSchema, providerToolId, type ProviderStatus, type StatusConnector } from "./provider-status";

const date = "2026-11-25T14:40:10.640Z";
const connector = (endpoint: string, category = "all"): StatusConnector => ({
  category, url_template: `https://api.lookup2bz.xyz/api/v1/${endpoint}?query={query}`,
  last_status: "OK · ancien résultat", last_called_at: "2026-11-01T00:00:00.000Z",
});
const provider = (status: "online" | "offline" | "degraded" | "maintenance"): ProviderStatus => ({
  success: true, checked_at: date, data_updated_at: date,
  categories: [{ tools: [{ id: "search", status, last_checked_at: null }] }],
});

describe("Lookup2Bz status integration", () => {
  it("maps configured query and Discord history routes to official tool IDs", () => {
    expect(providerToolId(connector("query").url_template)).toBe("search");
    expect(providerToolId(connector("discord/history").url_template)).toBe("discord");
    expect(providerToolId("https://lookup2bz.org.evil.test/api/v1/query")).toBeNull();
  });
  it("uses provider offline state instead of an old successful search", () => {
    expect(buildPublicModules([connector("query")], provider("offline"))).toEqual([{ category: "all", state: "down", lastCheck: date }]);
  });
  it("maps operational, degraded and maintenance states", () => {
    expect(buildPublicModules([connector("query")], provider("online"))[0]?.state).toBe("ok");
    expect(buildPublicModules([connector("query")], provider("degraded"))[0]?.state).toBe("degraded");
    expect(buildPublicModules([connector("query")], provider("maintenance"))[0]?.state).toBe("degraded");
  });
  it("keeps missing and unreachable status unknown without showing stale success", () => {
    expect(buildPublicModules([connector("query")], null)[0]).toEqual({ category: "all", state: "unknown", lastCheck: null });
    expect(buildPublicModules([connector("missing")], provider("online"))[0]?.state).toBe("unknown");
  });
  it("keeps a multi-source module operational when another source works", () => {
    const data = provider("offline");
    data.categories[0]?.tools.push({ id: "advanced", status: "online", last_checked_at: date });
    expect(buildPublicModules([connector("query"), connector("advanced")], data)[0]?.state).toBe("ok");
  });
  it("does not interpret malformed status responses as live data", () => {
    expect(providerStatusSchema.safeParse({ success: false }).success).toBe(false);
    expect(providerStatusSchema.safeParse({ ...provider("online"), checked_at: "not a date" }).success).toBe(false);
  });
});