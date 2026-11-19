import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireActiveAccount as requireSupabaseAuth } from "@/lib/account-auth";
import { generateApiKey, hashApiKey } from "@/lib/api-keys";

async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!data) throw new Error("Accès refusé.");
}

export const listApiKeys = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { data, error } = await context.supabase
      .from("api_keys")
      .select("id,name,key_prefix,daily_credits,credits,active,total_calls,last_used_at,created_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const createApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ name: z.string().trim().min(1).max(60), daily_credits: z.number().int().min(1).max(100000) }).parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    const key = generateApiKey();
    const { error } = await context.supabase.from("api_keys").insert({
      name: data.name, key_hash: await hashApiKey(key), key_prefix: key.slice(0, 10),
      daily_credits: data.daily_credits, credits: data.daily_credits,
    });
    if (error) throw new Error(error.message);
    return { key };
  });

export const updateApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), active: z.boolean().optional(), remove: z.boolean().optional() }).parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    const q = data.remove
      ? context.supabase.from("api_keys").delete().eq("id", data.id)
      : context.supabase.from("api_keys").update({ active: !!data.active }).eq("id", data.id);
    const { error } = await q;
    if (error) throw new Error(error.message);
    return { ok: true };
  });
