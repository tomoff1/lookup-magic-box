import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireActiveAccount as requireSupabaseAuth } from "@/lib/account-auth";
import {
  computeExpiresAt,
  generateApiKey,
  hashApiKey,
  MAX_API_KEY_DURATION_HOURS,
  type ApiKeyRow,
} from "@/lib/api-keys";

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
      .select("id,name,key_prefix,daily_credits,credits,active,total_calls,last_used_at,created_at,expires_at,note")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as ApiKeyRow[];
  });

export const createApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        name: z.string().trim().min(1, "Nom requis.").max(60, "Nom trop long."),
        daily_credits: z.number().int().min(1, "Minimum 1 crédit/jour.").max(100000, "Maximum 100 000 crédits/jour."),
        duration_hours: z.number().int().min(1).max(MAX_API_KEY_DURATION_HOURS).nullable().optional(),
        note: z.string().trim().max(160).nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    const key = generateApiKey();
    const expires_at = computeExpiresAt(data.duration_hours ?? null);
    const { error } = await context.supabase.from("api_keys").insert({
      name: data.name,
      key_hash: await hashApiKey(key),
      key_prefix: key.slice(0, 10),
      daily_credits: data.daily_credits,
      credits: data.daily_credits,
      expires_at,
      note: data.note && data.note.length > 0 ? data.note : null,
    });
    if (error) throw new Error(error.message);
    return { key, expires_at };
  });

export const updateApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        active: z.boolean().optional(),
        daily_credits: z.number().int().min(1).max(100000).optional(),
        extend_hours: z.number().int().min(1).max(MAX_API_KEY_DURATION_HOURS).optional(),
        set_unlimited: z.boolean().optional(),
        note: z.string().trim().max(160).nullable().optional(),
        remove: z.boolean().optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    if (data.remove) {
      const { error } = await context.supabase.from("api_keys").delete().eq("id", data.id);
      if (error) throw new Error(error.message);
      return { ok: true };
    }

    const patch: {
      active?: boolean;
      daily_credits?: number;
      credits?: number;
      note?: string | null;
      expires_at?: string | null;
    } = {};
    if (data.active !== undefined) patch.active = data.active;
    if (data.daily_credits !== undefined) {
      patch.daily_credits = data.daily_credits;
      patch.credits = data.daily_credits;
    }
    if (data.note !== undefined) {
      patch.note = data.note && data.note.length > 0 ? data.note : null;
    }
    if (data.set_unlimited) {
      patch.expires_at = null;
    } else if (data.extend_hours !== undefined) {
      const { data: current, error: fetchErr } = await context.supabase
        .from("api_keys")
        .select("expires_at")
        .eq("id", data.id)
        .single();
      if (fetchErr) throw new Error(fetchErr.message);
      const now = new Date();
      const base =
        current?.expires_at && new Date(current.expires_at).getTime() > now.getTime()
          ? new Date(current.expires_at)
          : now;
      patch.expires_at = computeExpiresAt(data.extend_hours, base);
    }

    if (Object.keys(patch).length === 0) return { ok: true };
    const { error } = await context.supabase.from("api_keys").update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
