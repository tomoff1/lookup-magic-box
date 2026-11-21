import { vi, test, beforeEach } from "vitest";
import assert from "node:assert/strict";

let admin = true;
let persisted = false;
let writes = 0;
const writer = {
  from: () => ({
    update: (data: { banned: boolean }) => ({
      eq: async (_column: string, target: string) => {
        assert.equal(target, "98d53ce9-b02b-4812-ad46-6f5ef2640427");
        writes++;
        persisted = data.banned;
        return { error: null };
      },
    }),
  }),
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
  data: { userId: string; banned: boolean };
  context: { userId: string; supabase: typeof caller };
}) => Promise<{ ok: boolean }>;
const target = "98d53ce9-b02b-4812-ad46-6f5ef2640427";
beforeEach(() => { admin = true; persisted = false; writes = 0; });

test("un administrateur suspend userr22113 malgré l’interdiction de modifier les profils côté utilisateur", async () => {
  assert.deepEqual(await invoke({ data: { userId: target, banned: true }, context: { userId: "admin", supabase: caller } }), { ok: true });
  assert.equal(persisted, true);
  assert.equal(writes, 1);
});
test("un administrateur peut réactiver un compte", async () => {
  persisted = true;
  await invoke({ data: { userId: target, banned: false }, context: { userId: "admin", supabase: caller } });
  assert.equal(persisted, false);
  assert.equal(writes, 1);
});
test("un utilisateur ordinaire ne peut pas suspendre un compte", async () => {
  admin = false;
  await assert.rejects(invoke({ data: { userId: target, banned: true }, context: { userId: "ordinary", supabase: caller } }), /Accès refusé/);
  assert.equal(writes, 0);
});
test("un administrateur ne peut pas se suspendre lui-même", async () => {
  await assert.rejects(invoke({ data: { userId: target, banned: true }, context: { userId: target, supabase: caller } }), /propre compte/);
  assert.equal(writes, 0);
});