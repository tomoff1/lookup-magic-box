import { afterEach, describe, expect, it, vi } from "vitest";
import { buildRequest, type ConnectorConfig } from "./connector-runtime";

function connector(overrides: Partial<ConnectorConfig> = {}): ConnectorConfig {
  return {
    id: "connector-1",
    name: "Lookup2BZ",
    category: "email",
    method: "GET",
    url_template: "https://api.lookup2bz.xyz/api/v1/search?query={query}",
    api_key: "stored-key",
    key_location: "header",
    key_param: "X-API-Key",
    body_template: null,
    results_path: "data",
    active: true,
    ...overrides,
  };
}

afterEach(() => vi.unstubAllEnvs());

describe("connector credentials", () => {
  it("uses only the server secret for Lookup2BZ", () => {
    vi.stubEnv("LOOKUP2BZ_API_KEY", "server-key");
    const { init } = buildRequest(connector(), "test@example.com");
    expect(new Headers(init.headers).get("X-API-Key")).toBe("server-key");
  });

  it("never falls back to a stored Lookup2BZ credential", () => {
    vi.stubEnv("LOOKUP2BZ_API_KEY", "");
    const { init } = buildRequest(connector(), "test@example.com");
    expect(new Headers(init.headers).has("X-API-Key")).toBe(false);
  });

  it("leaves other providers' connector configuration unchanged", () => {
    const { init } = buildRequest(connector({
      name: "Other provider",
      url_template: "https://example.com/search?query={query}",
    }), "test@example.com");
    expect(new Headers(init.headers).get("X-API-Key")).toBe("stored-key");
  });
});
