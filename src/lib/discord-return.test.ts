import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  cookie: vi.fn(), deleteCookie: vi.fn(), maybeSingle: vi.fn(), rpc: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => (options: unknown) => options }));
vi.mock("@tanstack/react-start/server", () => ({ getCookie: mocks.cookie, deleteCookie: mocks.deleteCookie }));
vi.mock("@/integrations/supabase/client.server", () => {
  const query = { delete: () => query, eq: () => query, gt: () => query, select: () => query, maybeSingle: mocks.maybeSingle };
  return { supabaseAdmin: { from: () => query, rpc: mocks.rpc } };
});
import { Route } from "@/routes/api/public/discord/link";
const handler = (Route as unknown as { server: { handlers: { GET: (ctx: { request: Request }) => Promise<Response> } } }).server.handlers.GET;
const state = "f".repeat(64);
function request(extra: string) { return new Request(`https://lookupdb.org/api/public/discord/link?state=${state}&${extra}`); }

beforeEach(() => {
  vi.resetAllMocks();
  mocks.cookie.mockReturnValue(state);
  mocks.maybeSingle.mockResolvedValue({ data: { user_id: "test-user", callback_url: "https://lookupdb.org/api/public/discord/link" }, error: null });
  mocks.rpc.mockResolvedValue({ data: 5, error: null });
  vi.stubEnv("DISCORD_CLIENT_ID", "test-client");
  vi.stubEnv("DISCORD_CLIENT_SECRET", "test-secret");
});
describe("Discord authorization return", () => {
  it("returns to the account after cancellation with writable cookie headers", async () => {
    const response = await handler({ request: request("error=access_denied") });
    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("https://lookupdb.org/compte");
    expect(() => response.headers.set("Set-Cookie", "expired=; Max-Age=0")).not.toThrow();
    expect(mocks.deleteCookie).toHaveBeenCalledWith("lookupdb_discord_link", { path: "/" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("returns after successful verified linking without immutable-header errors", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(Response.json({ access_token: "test-provider-token" }))
      .mockResolvedValueOnce(Response.json({ id: "999999999999999991", username: "Test member" }))
      .mockResolvedValueOnce(Response.json({ roles: [] }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const response = await handler({ request: request("code=test-code") });
    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("https://lookupdb.org/compte");
    expect(() => response.headers.delete("Set-Cookie")).not.toThrow();
    expect(mocks.rpc).toHaveBeenCalledWith("complete_discord_link", { _user: "test-user", _discord: "999999999999999991", _name: "Test member", _member: true });
  });
  it("rejects a return not bound to the browser cookie before any mutation", async () => {
    mocks.cookie.mockReturnValue("different-state");
    const response = await handler({ request: request("code=test-code") });
    expect(response.status).toBe(400);
    expect(mocks.maybeSingle).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("rejects an already consumed or expired authorization", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: null, error: null });
    const response = await handler({ request: request("code=test-code") });
    expect(response.status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});