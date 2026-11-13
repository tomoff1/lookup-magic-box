import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireActiveAccount as requireSupabaseAuth } from "@/lib/account-auth";

/** Enregistre une visite anonyme (aucune donnée personnelle). */
export const trackVisit = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        visitorId: z.string().min(6).max(64),
        sessionId: z.string().min(6).max(64),
        path: z.string().min(1).max(300),
        referrer: z.string().max(300).optional().nullable(),
        device: z.enum(["mobile", "tablet", "desktop"]).optional().nullable(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Si la personne est connectée, on relie la visite à son compte (vérifié côté serveur).
    let userId: string | null = null;
    try {
      const { getRequestHeader } = await import("@tanstack/react-start/server");
      const auth = getRequestHeader("authorization") ?? "";
      const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
      if (token) {
        const { data: u } = await supabaseAdmin.auth.getUser(token);
        userId = u.user?.id ?? null;
      }
    } catch {
      userId = null;
    }
    await supabaseAdmin.from("site_visits").insert({
      user_id: userId,
      visitor_id: data.visitorId,
      session_id: data.sessionId,
      path: data.path.slice(0, 300),
      referrer: data.referrer ? data.referrer.slice(0, 300) : null,
      device: data.device ?? null,
    });
    return { ok: true };
  });

/** Statistiques d'audience du site pour l'espace administrateur. */
export const getTrafficStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Accès refusé.");

    const since = new Date(Date.now() - 29 * 86400000).toISOString();
    // Le backend renvoie au maximum 1000 lignes par requête : on pagine.
    const PAGE = 1000;
    const data: unknown[] = [];
    for (let from = 0; from < 200000; from += PAGE) {
      const { data: rows, error } = await context.supabase
        .from("site_visits")
        .select("visitor_id, session_id, path, referrer, device, created_at")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .range(from, from + PAGE - 1);
      if (error) throw new Error(error.message);
      data.push(...(rows ?? []));
      if (!rows || rows.length < PAGE) break;
    }

    // Totaux depuis le lancement
    const ids = new Set<string>();
    let first: string | null = null;
    let views = 0;
    for (let from = 0; from < 2000000; from += PAGE) {
      const { data: rows } = await context.supabase
        .from("site_visits")
        .select("visitor_id, created_at")
        .order("created_at", { ascending: true })
        .range(from, from + PAGE - 1);
      for (const r of rows ?? []) {
        ids.add(r.visitor_id);
        if (!first) first = r.created_at;
      }
      views += rows?.length ?? 0;
      if (!rows || rows.length < PAGE) break;
    }
    const { count: accounts } = await context.supabase
      .from("profiles")
      .select("id", { count: "exact", head: true });

    const { aggregateVisits } = await import("@/lib/traffic-utils");
    return {
      ...aggregateVisits((data ?? []) as never),
      allTime: { visitors: ids.size, views, accounts: accounts ?? 0, since: first },
    };
  });

/** Liste des visiteurs actifs (5 dernières minutes) — administrateurs uniquement. */
export const getLiveVisitors = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Accès refusé.");
    const since = new Date(Date.now() - 5 * 60000).toISOString();
    const { data, error } = await context.supabase
      .from("site_visits")
      .select("visitor_id, user_id, path, device, created_at")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) throw new Error(error.message);
    const seen = new Map<string, { visitor_id: string; user_id: string | null; path: string; device: string | null; created_at: string; pages: number }>();
    for (const v of data ?? []) {
      const cur = seen.get(v.visitor_id);
      if (cur) {
        cur.pages++;
        if (!cur.user_id && v.user_id) cur.user_id = v.user_id;
      }
      else seen.set(v.visitor_id, { ...v, pages: 1 });
    }
    const list = [...seen.values()];
    const ids = [...new Set(list.map((v) => v.user_id).filter(Boolean))] as string[];
    const names = new Map<string, string>();
    if (ids.length) {
      const { data: profiles } = await context.supabase.from("profiles").select("id, username, display_name, email").in("id", ids);
      for (const p of profiles ?? []) { const q = p as { username?: string | null; display_name?: string | null; email?: string | null }; names.set(p.id, q.username || q.display_name || q.email || "compte"); };
    }
    return list.map((v) => ({ ...v, name: v.user_id ? names.get(v.user_id) ?? "compte" : null }));
  });
