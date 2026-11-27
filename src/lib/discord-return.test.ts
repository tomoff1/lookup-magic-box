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
  mocks.cookie.mockImplementation((name: string) => name === "lookupdb_discord_link" ? state : undefined);
  mocks.maybeSingle.mockResolvedValue({ data: { user_id: "test-user", callback_url: "https://lookupdb.org/api/public/discord/link" }, error: null });
  mocks.rpc.mockResolvedValue({ data: 5, error: null });
  vi.stubEnv("DISCORD_CLIENT_ID", "test-client");
  vi.stubEnv("DISCORD_CLIENT_SECRET", "test-secret");
  vi.stubEnv("LOVABLE_API_KEY", "test-gateway");
  vi.stubEnv("DISCORD_API_KEY", "test-connection");
});
describe("Discord authorization return", () => {
  it("verifies official membership after joining before awarding the existing five-credit bonus", async () => {
    mocks.cookie.mockImplementation((name: string) => name === "lookupdb_discord_link" ? state : `${state}:main`);
    const fetchMock = vi.fn().mockResolvedValueOnce(Response.json({ access_token: "test-provider-token" }))
      .mockResolvedValueOnce(Response.json({ id: "999999999999999991", username: "Test member" }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 201 }))
      .mockResolvedValueOnce(Response.json({ roles: [] }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const response = await handler({ request: request("code=test-code") });
    expect(response.status).toBe(303);
    expect(mocks.rpc).toHaveBeenNthCalledWith(1, "complete_discord_link", expect.objectContaining({ _member: false }));
    expect(mocks.rpc).toHaveBeenNthCalledWith(2, "complete_discord_link", expect.objectContaining({ _member: true }));
    expect(fetchMock).toHaveBeenCalledWith("https://connector-gateway.lovable.dev/discord/guilds/1565161283056042174/members/999999999999999991", expect.objectContaining({ method: "PUT" }));
  });
  it("joins only the backup explicitly authorized by this member", async () => {
    mocks.cookie.mockImplementation((name: string) => name === "lookupdb_discord_link" ? state : `${state}:backup`);
    const fetchMock = vi.fn().mockResolvedValueOnce(Response.json({ access_token: "test-provider-token" }))
      .mockResolvedValueOnce(Response.json({ id: "999999999999999991", username: "Test member" }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 201 }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const response = await handler({ request: request("code=test-code") });
    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("https://lookupdb.org/compte#discord-joined-backup");
    expect(fetchMock).toHaveBeenCalledWith("https://connector-gateway.lovable.dev/discord/guilds/1566209420277321809/members/999999999999999991", expect.objectContaining({ method: "PUT" }));
    expect(mocks.rpc).toHaveBeenCalledWith("complete_discord_link", expect.objectContaining({ _member: false }));
  });
  it("revokes authorization even if the bot cannot add the member", async () => {
    mocks.cookie.mockImplementation((name: string) => name === "lookupdb_discord_link" ? state : `${state}:backup`);
    const fetchMock = vi.fn().mockResolvedValueOnce(Response.json({ access_token: "test-provider-token" }))
      .mockResolvedValueOnce(Response.json({ id: "999999999999999991", username: "Test member" }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    expect((await handler({ request: request("code=test-code") })).status).toBe(400);
    expect(fetchMock).toHaveBeenLastCalledWith("https://discord.com/api/v10/oauth2/token/revoke", expect.objectContaining({ method: "POST" }));
  });
  it("does not join a suspended or otherwise rejected account", async () => {
    mocks.cookie.mockImplementation((name: string) => name === "lookupdb_discord_link" ? state : `${state}:backup`);
    mocks.rpc.mockResolvedValue({ error: { message: "Account inactive" } });
    const fetchMock = vi.fn().mockResolvedValueOnce(Response.json({ access_token: "test-provider-token" }))
      .mockResolvedValueOnce(Response.json({ id: "999999999999999991", username: "Test member" }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    expect((await handler({ request: request("code=test-code") })).status).toBe(400);
    expect(fetchMock.mock.calls.some(call => (call[1] as RequestInit | undefined)?.method === "PUT")).toBe(false);
  });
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