import { vi, test, beforeEach } from "vitest";
import assert from "node:assert/strict";

let admin = true;
let persisted = false;
let writes = 0;
let persistedReason = "";
const writer = {
  rpc: async (name: string, data: { _actor: string; _user_id: string; _banned: boolean; _reason: string }) => {
    assert.equal(name, "admin_set_account_suspension");
    assert.equal(data._user_id, "98d53ce9-b02b-4812-ad46-6f5ef2640427");
    writes++;
    persisted = data._banned;
    if (data._banned) persistedReason = data._reason;
    return { error: null };
  },
};
vi.doMock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: writer }));
vi.doMock("@/lib/account-auth", () => ({ requireActiveAccount: {} }));
vi.doMock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      inputValidator: () => builder,
      handler: (handler: unknown) => handler,
    };
    return builder;
  },
}));

const { setUserBanned } = await import("./admin.functions");
const caller = {
  rpc: async () => ({ data: admin }),
  from: () => ({
    update: () => { throw new Error("permission denied for table profiles"); },
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { banned: persisted }, error: null }) }) }),
  }),
};
const invoke = setUserBanned as unknown as (args: {
  data: { userId: string; banned: boolean; reason?: string };
  context: { userId: string; supabase: typeof caller };
}) => Promise<{ ok: boolean }>;
const target = "98d53ce9-b02b-4812-ad46-6f5ef2640427";
beforeEach(() => { admin = true; persisted = false; writes = 0; persistedReason = ""; });

test("un administrateur suspend userr22113 malgré l’interdiction de modifier les profils côté utilisateur", async () => {
  assert.deepEqual(await invoke({ data: { userId: target, banned: true, reason: "Abus des parrainages" }, context: { userId: "admin", supabase: caller } }), { ok: true });
  assert.equal(persisted, true);
  assert.equal(persistedReason, "Abus des parrainages");
  assert.equal(writes, 1);
});
test("un administrateur peut réactiver un compte", async () => {
  persisted = true;
  persistedReason = "Abus des parrainages";
  await invoke({ data: { userId: target, banned: false }, context: { userId: "admin", supabase: caller } });
  assert.equal(persisted, false);
  assert.equal(persistedReason, "Abus des parrainages");
  assert.equal(writes, 1);
});
test("un utilisateur ordinaire ne peut pas suspendre un compte", async () => {
  admin = false;
  await assert.rejects(invoke({ data: { userId: target, banned: true, reason: "Abus des parrainages" }, context: { userId: "ordinary", supabase: caller } }), /Accès refusé/);
  assert.equal(writes, 0);
});
test("un administrateur ne peut pas se suspendre lui-même", async () => {
  await assert.rejects(invoke({ data: { userId: target, banned: true, reason: "Abus des parrainages" }, context: { userId: target, supabase: caller } }), /propre compte/);
  assert.equal(writes, 0);
});