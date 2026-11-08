import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireActiveAccount as requireSupabaseAuth } from "@/lib/account-auth";

/** Historique complet paginé + filtrable de l'utilisateur connecté. */
export const getHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        search: z.string().trim().max(200).optional().default(""),
        type: z.string().trim().max(40).optional().default(""),
        page: z.number().int().min(0).max(500).optional().default(0),
        pageSize: z.number().int().min(5).max(100).optional().default(25),
      })
      .parse(input ?? {}),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const from = data.page * data.pageSize;

    let q = supabase
      .from("search_logs")
      .select("*", { count: "exact" })
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .range(from, from + data.pageSize - 1);

    if (data.type) q = q.eq("search_type", data.type);
    if (data.search) q = q.ilike("query", `%${data.search.replace(/[%_]/g, "")}%`);

    const { data: rows, count, error } = await q;
    if (error) throw new Error("Impossible de charger l'historique.");

    return { rows: rows ?? [], total: count ?? 0, page: data.page, pageSize: data.pageSize };
  });

/** Statistiques personnelles (30 derniers jours). */
export const getAccountStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const since = new Date(Date.now() - 29 * 86400000);
    since.setUTCHours(0, 0, 0, 0);

    const { data: rows } = await supabase
      .from("search_logs")
      .select("created_at,search_type,result_count")
      .eq("user_id", userId)
      .gte("created_at", since.toISOString())
      .order("created_at", { ascending: true });

    const logs = rows ?? [];
    const byDay = new Map<string, number>();
    for (let i = 0; i < 30; i++) {
      const d = new Date(since.getTime() + i * 86400000);
      byDay.set(d.toISOString().slice(0, 10), 0);
    }
    const byType = new Map<string, number>();
    let hits = 0;
    for (const log of logs) {
      const day = new Date(log.created_at).toISOString().slice(0, 10);
      if (byDay.has(day)) byDay.set(day, (byDay.get(day) ?? 0) + 1);
      byType.set(log.search_type, (byType.get(log.search_type) ?? 0) + 1);
      if ((log.result_count ?? 0) > 0) hits += 1;
    }

    return {
      total: logs.length,
      hits,
      successRate: logs.length ? Math.round((hits / logs.length) * 100) : 0,
      daily: Array.from(byDay, ([date, count]) => ({ date, count })),
      byType: Array.from(byType, ([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count),
    };
  });

/** Enregistre un dossier consolidé dans l'espace personnel. */
export const saveDossier = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        title: z.string().trim().min(1).max(120),
        searchType: z.string().trim().min(1).max(40),
        query: z.string().trim().min(1).max(200),
        resultCount: z.number().int().min(0).max(10000),
        payload: z.unknown(),
        notes: z.string().trim().max(2000).optional().default(""),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const serialized = JSON.stringify(data.payload ?? {});
    if (serialized.length > 400_000) throw new Error("Dossier trop volumineux pour être enregistré.");

    const { data: row, error } = await supabase
      .from("saved_dossiers")
      .insert({
        user_id: userId,
        title: data.title,
        search_type: data.searchType,
        query: data.query,
        result_count: data.resultCount,
        payload: JSON.parse(serialized),
        notes: data.notes || null,
      })
      .select("id")
      .single();

    if (error) throw new Error("Enregistrement du dossier impossible.");
    return { id: row.id };
  });

export const listDossiers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("saved_dossiers")
      .select("*")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(100);
    return data ?? [];
  });

export const deleteDossier = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("saved_dossiers")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error("Suppression impossible.");
    return { ok: true };
  });

/** Met à jour le nom affiché de l'utilisateur. */
export const updateDisplayName = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ displayName: z.string().trim().min(2).max(40) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("profiles")
      .update({ display_name: data.displayName })
      .eq("id", context.userId);
    if (error) throw new Error("Mise à jour impossible.");
    return { ok: true };
  });
