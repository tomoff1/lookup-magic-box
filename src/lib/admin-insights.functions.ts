import { createServerFn } from "@tanstack/react-start";
import { loginAttemptIdentifier } from "./account-access";
import { requireActiveAccount as requireSupabaseAuth } from "@/lib/account-auth";

/** Sécurité, bot Telegram et classement des chercheurs (admin uniquement). */
export const getAdminInsights = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Accès refusé.");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const since24 = new Date(Date.now() - 864e5).toISOString();
    const since7 = new Date(Date.now() - 7 * 864e5).toISOString();

    const [attempts, tgUsers, tgLogs, siteLogs, tgCount, tgSearch24] = await Promise.all([
      db.from("login_attempts").select("identifier,success,created_at").gte("created_at", since7).order("created_at", { ascending: false }).limit(2000),
      db.from("telegram_users").select("telegram_id,username,first_name,credits,banned,is_admin,total_searches,last_seen_at,created_at").order("total_searches", { ascending: false }).limit(20),
      db.from("telegram_search_logs").select("telegram_id,search_type,query,result_count,created_at").order("created_at", { ascending: false }).limit(30),
      db.from("search_logs").select("user_id,search_type").gte("created_at", since7).limit(10000),
      db.from("telegram_users").select("telegram_id", { count: "exact", head: true }),
      db.from("telegram_search_logs").select("id", { count: "exact", head: true }).gte("created_at", since24),
    ]);

    const att = attempts.data ?? [];
    const failed = att.filter((a) => !a.success);
    const byId = new Map<string, { identifier: string; fails: number; last: string }>();
    for (const a of failed) {
      const ident = loginAttemptIdentifier(a.identifier);
      const e = byId.get(ident) ?? { identifier: ident, fails: 0, last: a.created_at };
      e.fails++;
      byId.set(ident, e);
    }
    const suspects = [...byId.values()].sort((a, b) => b.fails - a.fails).slice(0, 15)
      .map((s) => ({ ...s, identifier: s.identifier.replace(/^(.{2}).*(@.*)$/, "$1***$2") }));

    const counts = new Map<string, number>();
    const types = new Map<string, number>();
    for (const l of siteLogs.data ?? []) {
      counts.set(l.user_id, (counts.get(l.user_id) ?? 0) + 1);
      types.set(l.search_type, (types.get(l.search_type) ?? 0) + 1);
    }
    const topIds = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
    const { data: profs } = topIds.length
      ? await db.from("profiles").select("id,username,display_name,plan,credits").in("id", topIds.map((t) => t[0]))
      : { data: [] as { id: string; username: string | null; display_name: string | null; plan: string; credits: number }[] };
    const topSearchers = topIds.map(([id, n]) => {
      const p = profs?.find((x) => x.id === id);
      return { id, name: p?.username || p?.display_name || "Compte", plan: p?.plan ?? "—", credits: p?.credits ?? 0, searches: n };
    });

    return {
      security: {
        attempts24: att.filter((a) => a.created_at >= since24).length,
        failed24: failed.filter((a) => a.created_at >= since24).length,
        failed7: failed.length,
        success7: att.length - failed.length,
        suspects,
      },
      telegram: {
        users: tgCount.count ?? 0,
        searches24: tgSearch24.count ?? 0,
        top: tgUsers.data ?? [],
        recent: tgLogs.data ?? [],
      },
      topSearchers,
      topTypes: [...types.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([type, n]) => ({ type, n })),
    };
  });
