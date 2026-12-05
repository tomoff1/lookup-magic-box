import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { SEARCH_TYPE_IDS } from "@/lib/search-types";
import { requireActiveAccount as requireSupabaseAuth } from "@/lib/account-auth";
import {
  computeExpiresAt,
  generateApiKey,
  hashApiKey,
  isIpAddress,
  MAX_ALLOWED_IPS,
  MAX_API_KEY_DURATION_HOURS,
  MAX_RATE_PER_MINUTE,
  type ApiKeyRow,
  type ApiKeyUsage,
} from "@/lib/api-keys";

const typesSchema = z.array(z.enum(SEARCH_TYPE_IDS)).max(SEARCH_TYPE_IDS.length).nullable().optional();
const ipsSchema = z
  .array(z.string().trim().toLowerCase().refine(isIpAddress, "Adresse IP invalide."))
  .max(MAX_ALLOWED_IPS, `Maximum ${MAX_ALLOWED_IPS} adresses IP.`)
  .nullable()
  .optional();
const rateSchema = z.number().int().min(1).max(MAX_RATE_PER_MINUTE).optional();
const emptyToNull = <T,>(list: T[] | null | undefined) => (list && list.length > 0 ? list : null);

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
      .select("id,name,key_prefix,daily_credits,credits,active,total_calls,last_used_at,created_at,expires_at,note,allowed_types,allowed_ips,rate_per_minute")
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
        allowed_types: typesSchema,
        allowed_ips: ipsSchema,
        rate_per_minute: rateSchema,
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
      allowed_types: emptyToNull(data.allowed_types),
      allowed_ips: emptyToNull(data.allowed_ips),
      ...(data.rate_per_minute !== undefined ? { rate_per_minute: data.rate_per_minute } : {}),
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
        allowed_types: typesSchema,
        allowed_ips: ipsSchema,
        rate_per_minute: rateSchema,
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
      allowed_types?: string[] | null;
      allowed_ips?: string[] | null;
      rate_per_minute?: number;
    } = {};
    if (data.allowed_types !== undefined) patch.allowed_types = emptyToNull(data.allowed_types);
    if (data.allowed_ips !== undefined) patch.allowed_ips = emptyToNull(data.allowed_ips);
    if (data.rate_per_minute !== undefined) patch.rate_per_minute = data.rate_per_minute;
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

/** Remplace le secret d'une clé : l'ancienne cesse de fonctionner tout de suite, les réglages sont gardés. */
export const rotateApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    const key = generateApiKey();
    const { data: row, error } = await context.supabase
      .from("api_keys")
      .update({ key_hash: await hashApiKey(key), key_prefix: key.slice(0, 10) })
      .eq("id", data.id)
      .select("expires_at")
      .single();
    if (error || !row) throw new Error(error?.message ?? "Clé introuvable.");
    return { key, expires_at: row.expires_at as string | null };
  });

/** Crédits bonus pour la journée en cours, en plus du quota journalier. */
export const addApiKeyCredits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ id: z.string().uuid(), amount: z.number().int().min(1).max(100000) }).parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: left, error } = await supabaseAdmin.rpc("api_key_add_credits", { _id: data.id, _amount: data.amount });
    if (error) throw new Error(error.message);
    if (typeof left !== "number" || left < 0) throw new Error("Clé introuvable.");
    return { credits: left };
  });

export const getApiKeyUsage = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }): Promise<ApiKeyUsage> => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: usage, error } = await supabaseAdmin.rpc("api_key_usage_summary", { _key_id: data.id });
    if (error) throw new Error(error.message);
    return usage as unknown as ApiKeyUsage;
  });
