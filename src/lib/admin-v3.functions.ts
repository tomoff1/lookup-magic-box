import { createServerFn } from "@tanstack/react-start";
import { loginAttemptIdentifier } from "./account-access";
import { z } from "zod";
import { requireActiveAccount as requireSupabaseAuth } from "@/lib/account-auth";

export const getAdminPulse = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (!isAdmin) throw new Error("Accès refusé.");

    const since24 = new Date(Date.now() - 24 * 3600000).toISOString();
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);

    // Pagine au-delà de la limite de 1000 lignes par requête.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const all = async (make: (from: number, to: number) => any) => {
      const out: any[] = [];
      for (let from = 0; from < 200000; from += 1000) {
        const { data } = await make(from, from + 999);
        out.push(...(data ?? []));
        if (!data || data.length < 1000) break;
      }
      return { data: out };
    };
    const [logsRes, usersRes, connRes, visitsRes, attemptsRes, dossiersRes] = await Promise.all([
      all((a, b) => supabase.from("search_logs").select("*").gte("created_at", since24).order("created_at", { ascending: false }).range(a, b)),
      all((a, b) => supabase.from("profiles").select("id, display_name, email, username, credits, banned, plan, daily_limit, created_at").order("created_at").range(a, b)),
      supabase.from("api_connectors").select("id, name, category, active, last_status, last_called_at"),
      all((a, b) => supabase.from("site_visits").select("created_at, path").gte("created_at", since24).order("created_at").range(a, b)),
      all((a, b) => supabase.from("login_attempts").select("identifier, success, created_at").gte("created_at", since24).order("created_at").range(a, b)),
      all((a, b) => supabase.from("saved_dossiers").select("id, created_at").gte("created_at", since24).order("created_at").range(a, b)),
    ]);

    const logs = logsRes.data ?? [];
    const users = usersRes.data ?? [];
    const connectors = connRes.data ?? [];
    const visits = visitsRes.data ?? [];
    const attempts = attemptsRes.data ?? [];

    // Activité horaire sur 24 h
    const hours: { hour: string; searches: number; visits: number }[] = [];
    for (let i = 23; i >= 0; i--) {
      const d = new Date(Date.now() - i * 3600000);
      hours.push({ hour: `${String(d.getUTCHours()).padStart(2, "0")}h`, searches: 0, visits: 0 });
    }
    const bucket = (iso: string) => 23 - Math.floor((Date.now() - new Date(iso).getTime()) / 3600000);
    for (const l of logs) {
      const i = bucket(l.created_at);
      if (i >= 0 && i < 24) hours[i]!.searches += 1;
    }
    for (const v of visits) {
      const i = bucket(v.created_at);
      if (i >= 0 && i < 24) hours[i]!.visits += 1;
    }

    const todayLogs = logs.filter((l) => new Date(l.created_at) >= startOfDay);
    const zero = todayLogs.filter((l) => (l.result_count ?? 0) === 0).length;
    const usedToday = new Map<string, number>();
    for (const l of todayLogs) usedToday.set(l.user_id, (usedToday.get(l.user_id) ?? 0) + 1);

    const quotaRisk = users
      .map((u) => ({ ...u, used: usedToday.get(u.id) ?? 0 }))
      .filter((u) => u.daily_limit > 0 && u.used / u.daily_limit >= 0.8)
      .sort((a, b) => b.used / b.daily_limit - a.used / a.daily_limit)
      .slice(0, 6)
      .map((u) => ({
        id: u.id,
        name: u.display_name ?? u.username ?? "Utilisateur",
        used: u.used,
        limit: u.daily_limit,
        credits: u.credits,
      }));

    const failedByIdentifier = new Map<string, number>();
    for (const a of attempts) {
      if (!a.success) {
        const ident = loginAttemptIdentifier(a.identifier);
        failedByIdentifier.set(ident, (failedByIdentifier.get(ident) ?? 0) + 1);
      }
    }
    const bruteForce = [...failedByIdentifier.entries()]
      .filter(([, n]) => n >= 3)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([identifier, count]) => ({ identifier, count }));

    const degraded = connectors.filter((c) => c.active && c.last_status && !/ok|200|succ/i.test(c.last_status));
    const inactive = connectors.filter((c) => !c.active);

    const alerts: { level: "critical" | "warning" | "info"; title: string; detail: string }[] = [];
    if (degraded.length)
      alerts.push({
        level: "critical",
        title: `${degraded.length} passerelle(s) en anomalie`,
        detail: degraded.map((c) => `${c.name} · ${c.last_status}`).join(" — "),
      });
    if (!connectors.some((c) => c.active))
      alerts.push({ level: "critical", title: "Aucune passerelle active", detail: "Les recherches échoueront toutes." });
    if (bruteForce.length)
      alerts.push({
        level: "warning",
        title: `${bruteForce.length} identifiant(s) sous tentatives répétées`,
        detail: bruteForce.map((b) => `${b.identifier} (${b.count} échecs)`).join(" — "),
      });
    if (todayLogs.length && zero / todayLogs.length > 0.5)
      alerts.push({
        level: "warning",
        title: "Taux de résultats vides élevé",
        detail: `${zero} recherches sans résultat sur ${todayLogs.length} aujourd'hui.`,
      });
    if (quotaRisk.length)
      alerts.push({
        level: "info",
        title: `${quotaRisk.length} compte(s) proche(s) du quota`,
        detail: quotaRisk.map((u) => `${u.name} ${u.used}/${u.limit}`).join(" — "),
      });
    if (inactive.length)
      alerts.push({
        level: "info",
        title: `${inactive.length} passerelle(s) désactivée(s)`,
        detail: inactive.map((c) => c.name).join(", "),
      });
    if (!alerts.length)
      alerts.push({ level: "info", title: "Aucun incident détecté", detail: "Tous les indicateurs sont nominaux." });

    const feed = logs.slice(0, 25).map((l) => {
      const u = users.find((x) => x.id === l.user_id);
      return {
        id: l.id,
        at: l.created_at,
        type: l.search_type,
        query: l.query,
        results: l.result_count ?? 0,
        actor: u?.display_name ?? u?.username ?? "Utilisateur",
        actorId: l.user_id,
      };
    });

    const health = Math.max(
      0,
      100 -
        degraded.length * 25 -
        (bruteForce.length ? 10 : 0) -
        (todayLogs.length && zero / todayLogs.length > 0.5 ? 15 : 0) -
        (connectors.some((c) => c.active) ? 0 : 40),
    );

    return {
      health,
      hours,
      searches24: logs.length,
      visits24: visits.length,
      dossiers24: dossiersRes.data?.length ?? 0,
      activeUsers24: new Set(logs.map((l) => l.user_id)).size,
      failedLogins24: attempts.filter((a) => !a.success).length,
      successRateToday: todayLogs.length ? Math.round(((todayLogs.length - zero) / todayLogs.length) * 100) : 100,
      totalUsers: users.length,
      bannedUsers: users.filter((u) => u.banned).length,
      creditsInCirculation: users.reduce((a, u) => a + (u.credits ?? 0), 0),
      connectors: connectors.map((c) => ({
        id: c.id,
        name: c.name,
        category: c.category,
        active: !!c.active,
        status: c.last_status ?? null,
        lastCalledAt: c.last_called_at ?? null,
      })),
      alerts,
      quotaRisk,
      bruteForce,
      feed,
    };
  });

export const getUserDetail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (!isAdmin) throw new Error("Accès refusé.");

    const [profileRes, logsRes, rolesRes, dossiersRes, suspensionRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", data.userId).maybeSingle(),
      supabase
        .from("search_logs")
        .select("*")
        .eq("user_id", data.userId)
        .order("created_at", { ascending: false })
        .limit(300),
      supabase.from("user_roles").select("role").eq("user_id", data.userId),
      supabase.from("saved_dossiers").select("id").eq("user_id", data.userId),
      supabase.from("account_suspensions").select("reason,suspended_at,lifted_at").eq("user_id", data.userId).maybeSingle(),
    ]);

    if (!profileRes.data) throw new Error("Compte introuvable.");
    if (suspensionRes.error) throw new Error("Impossible de charger le motif de suspension.");
    const logs = logsRes.data ?? [];
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const byType = new Map<string, number>();
    for (const l of logs) byType.set(l.search_type, (byType.get(l.search_type) ?? 0) + 1);

    return {
      profile: profileRes.data,
      suspension: suspensionRes.data,
      roles: (rolesRes.data ?? []).map((r) => r.role),
      dossiers: dossiersRes.data?.length ?? 0,
      totalSearches: logs.length,
      usedToday: logs.filter((l) => new Date(l.created_at) >= startOfDay).length,
      last7: logs.filter((l) => new Date(l.created_at) >= new Date(Date.now() - 7 * 86400000)).length,
      zeroResults: logs.filter((l) => (l.result_count ?? 0) === 0).length,
      topTypes: [...byType.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([type, count]) => ({ type, count })),
      recent: logs.slice(0, 20).map((l) => ({
        id: l.id,
        at: l.created_at,
        type: l.search_type,
        query: l.query,
        results: l.result_count ?? 0,
      })),
    };
  });
