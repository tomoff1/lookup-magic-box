import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireActiveAccount as requireSupabaseAuth } from "@/lib/account-auth";
import { assertBanTarget, assertNotSelfGrant } from "./account-access";
import { suspensionInput } from "./suspension";

export const getAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Accès refusé.");

    const [users, logs, sources, currentAdmin, usersCount, logsCount, bannedCount] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(200),
      supabase.from("search_logs").select("*").order("created_at", { ascending: false }).limit(100),
      supabase.from("data_sources").select("*").order("category"),
      supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle(),
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase.from("search_logs").select("id", { count: "exact", head: true }),
      supabase.from("profiles").select("id", { count: "exact", head: true }).eq("banned", true),
    ]);

    const allLogs = logs.data ?? [];
    const allUsers = users.data ?? [];
    const totalSearches = logsCount.count ?? allLogs.length;
    return {
      currentAdmin: currentAdmin.data,
      users: allUsers,
      logs: allLogs.map((log) => {
        const actor = allUsers.find((user) => user.id === log.user_id);
        return { ...log, actorName: actor?.display_name ?? "Utilisateur", actorEmail: actor?.email ?? null };
      }),
      sources: sources.data ?? [],
      stats: {
        totalUsers: usersCount.count ?? allUsers.length,
        totalSearches,
        banned: bannedCount.count ?? allUsers.filter((u) => u.banned).length,
        // 1 crédit par recherche
        creditsSpent: totalSearches,
      },
    };
  });

export const setUserBanned = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    suspensionInput.parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (!isAdmin) throw new Error("Accès refusé.");

    assertBanTarget(userId, data.userId, data.banned);
    // Profile security fields deliberately have no authenticated UPDATE grant.
    // Authorize as the caller before using the server-only writer.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("admin_set_account_suspension", {
      _actor: userId, _user_id: data.userId, _banned: data.banned, _reason: data.reason ?? "",
    });
    if (error) throw new Error(error.message);
    const { data: updated, error: readError } = await supabase.from("profiles")
      .select("banned").eq("id", data.userId).maybeSingle();
    if (readError || !updated || updated.banned !== data.banned) throw new Error("La suspension n’a pas été enregistrée.");
    return { ok: true };
  });

export const setUserCredits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ userId: z.string().uuid(), credits: z.number().int().min(0).max(1000000) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (!isAdmin) throw new Error("Accès refusé.");
    assertNotSelfGrant(userId, data.userId);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("admin_update_profile", {
      _user_id: data.userId,
      _credits: data.credits,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });


export const toggleSource = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid(), active: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (!isAdmin) throw new Error("Accès refusé.");

    const { error } = await supabase
      .from("data_sources")
      .update({ active: data.active })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listConnectors = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Accès refusé.");
    const { data } = await context.supabase
      .from("api_connectors")
      .select("*")
      .order("created_at", { ascending: false });
    return (data ?? []).map((c) => ({
      ...c,
      api_key: c.api_key ? `••••${c.api_key.slice(-4)}` : null,
      has_key: Boolean(c.api_key),
    }));
  });

export const saveConnector = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid().optional(), name: z.string().trim().min(2).max(80), category: z.string().trim().min(2).max(40), method: z.enum(["GET", "POST"]).default("GET"), url_template: z.string().trim().url().max(1000).refine((value) => value.startsWith("https://"), "Une URL HTTPS est obligatoire"), api_key: z.string().trim().max(500).optional().nullable(), key_location: z.enum(["query", "header", "bearer", "none"]).default("query"), key_param: z.string().trim().regex(/^[A-Za-z0-9_-]{1,60}$/, "Nom de paramètre invalide").default("key"), body_template: z.string().trim().max(2000).optional().nullable(), results_path: z.string().trim().regex(/^[A-Za-z0-9_.-]{0,120}$/, "Chemin de résultat invalide").optional().nullable(), active: z.boolean().default(true) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Accès refusé.");
    const payload: Record<string, unknown> = { ...data };
    if (!data.api_key) delete payload.api_key;
    if (data.id) {
      const { id, ...rest } = payload as { id: string } & Record<string, unknown>;
      const { error } = await context.supabase
        .from("api_connectors")
        .update(rest as any)
        .eq("id", id);
      if (error) throw new Error(error.message);
      return { ok: true, id };
    }
    delete payload.id;
    const { error } = await context.supabase.from("api_connectors").insert(payload as any);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteConnector = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Accès refusé.");
    const { error } = await context.supabase.from("api_connectors").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const testConnector = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid(), query: z.string().trim().min(1).max(200) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Accès refusé.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: connector } = await supabaseAdmin
      .from("api_connectors")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (!connector) throw new Error("Connecteur introuvable.");
    const { callConnector } = await import("./connector-runtime");
    const res = await callConnector(connector as never, data.query);
    await supabaseAdmin
      .from("api_connectors")
      .update({ last_status: res.status, last_called_at: new Date().toISOString() })
      .eq("id", data.id);
    return { status: res.status, ok: res.ok, latencyMs: res.latencyMs, sample: res.records.slice(0, 3) };
  });

// ============================================================
// Extensions console admin
// ============================================================

const requireAdmin = async (context: any) => {
  const { data: isAdmin } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (!isAdmin) throw new Error("Accès refusé.");
};

export const getAdminAnalytics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const { supabase } = context;

    const since = new Date(Date.now() - 29 * 86400000).toISOString();
    const [logsRes, usersRes, rolesRes, connRes] = await Promise.all([
      supabase.from("search_logs").select("*").gte("created_at", since).order("created_at", { ascending: false }).limit(5000),
      supabase.from("profiles").select("*"),
      supabase.from("user_roles").select("*"),
      supabase.from("api_connectors").select("id, name, category, active, last_status, last_called_at"),
    ]);

    const logs = logsRes.data ?? [];
    const users = usersRes.data ?? [];
    const roles = rolesRes.data ?? [];
    const connectors = connRes.data ?? [];

    const dayKey = (iso: string) => new Date(iso).toISOString().slice(0, 10);
    const days: { day: string; count: number }[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
      days.push({ day: d, count: 0 });
    }
    const dayIndex = new Map(days.map((d, i) => [d.day, i]));
    const byType = new Map<string, number>();
    const byUser = new Map<string, number>();
    let zeroResults = 0;

    for (const log of logs) {
      const idx = dayIndex.get(dayKey(log.created_at));
      if (idx !== undefined) days[idx]!.count += 1;
      byType.set(log.search_type, (byType.get(log.search_type) ?? 0) + 1);
      byUser.set(log.user_id, (byUser.get(log.user_id) ?? 0) + 1);
      if ((log.result_count ?? 0) === 0) zeroResults += 1;
    }

    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const today = logs.filter((l) => new Date(l.created_at) >= startOfDay).length;
    const last7 = logs.filter((l) => new Date(l.created_at) >= new Date(Date.now() - 7 * 86400000)).length;
    const prev7 = logs.filter((l) => {
      const t = new Date(l.created_at).getTime();
      return t < Date.now() - 7 * 86400000 && t >= Date.now() - 14 * 86400000;
    }).length;

    const topUsers = [...byUser.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([id, count]) => {
        const u = users.find((x) => x.id === id);
        return { id, count, name: u?.display_name ?? "Utilisateur", email: u?.email ?? null };
      });

    const planCounts = users.reduce<Record<string, number>>((acc, u) => {
      acc[u.plan] = (acc[u.plan] ?? 0) + 1;
      return acc;
    }, {});

    return {
      days,
      today,
      last7,
      prev7,
      growth: prev7 === 0 ? (last7 > 0 ? 100 : 0) : Math.round(((last7 - prev7) / prev7) * 100),
      zeroResults,
      successRate: logs.length ? Math.round(((logs.length - zeroResults) / logs.length) * 100) : 0,
      topTypes: [...byType.entries()].sort((a, b) => b[1] - a[1]).map(([type, count]) => ({ type, count })),
      topUsers,
      planCounts,
      admins: roles.filter((r) => r.role === "admin").length,
      newUsers7: users.filter((u) => new Date(u.created_at) >= new Date(Date.now() - 7 * 86400000)).length,
      creditsInCirculation: users.reduce((acc, u) => acc + (u.credits ?? 0), 0),
      connectors: {
        total: connectors.length,
        active: connectors.filter((c) => c.active).length,
        degraded: connectors.filter((c) => c.active && c.last_status && !/ok|200|succ/i.test(c.last_status)).length,
        list: connectors,
      },
    };
  });

export const listUserRoles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const { data } = await context.supabase.from("user_roles").select("*");
    return data ?? [];
  });

export const setUserRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ userId: z.string().uuid(), role: z.enum(["admin", "user"]), grant: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    if (data.userId === context.userId && data.role === "admin" && !data.grant) {
      throw new Error("Impossible de retirer votre propre accès administrateur.");
    }
    if (data.grant) {
      const { error } = await context.supabase
        .from("user_roles")
        .upsert({ user_id: data.userId, role: data.role }, { onConflict: "user_id,role" });
      if (error) throw new Error(error.message);
    } else {
      const { error } = await context.supabase
        .from("user_roles")
        .delete()
        .eq("user_id", data.userId)
        .eq("role", data.role);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const updateUserPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        userId: z.string().uuid(),
        plan: z.enum(["decouverte", "starter", "pro", "illimite"]).optional(),
        dailyLimit: z.number().int().min(0).max(100000).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    if (!data.plan && typeof data.dailyLimit !== "number") return { ok: true };
    assertNotSelfGrant(context.userId, data.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("admin_update_profile", {
      _user_id: data.userId,
      ...(data.plan ? { _plan: data.plan } : {}),
      ...(typeof data.dailyLimit === "number" ? { _daily_limit: data.dailyLimit } : {}),
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });


export const bulkCreditAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        amount: z.number().int().min(-100000).max(100000),
        mode: z.enum(["add", "set"]).default("add"),
        target: z.enum(["all", "active"]).default("all"),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // L'administrateur qui lance l'action est exclu : il ne peut pas se créditer lui-même.
    let query = supabaseAdmin.from("profiles").select("id, credits").neq("id", context.userId);
    if (data.target === "active") query = query.eq("banned", false);
    const { data: rows, error } = await query;
    if (error) throw new Error(error.message);
    const updates = (rows ?? []).map((r) => ({
      id: r.id,
      credits: data.mode === "set" ? data.amount : Math.max(0, (r.credits ?? 0) + data.amount),
    }));
    for (const chunkStart of [...Array(Math.ceil(updates.length / 100)).keys()]) {
      const chunk = updates.slice(chunkStart * 100, chunkStart * 100 + 100);
      await Promise.all(
        chunk.map((u) => supabaseAdmin.from("profiles").update({ credits: u.credits }).eq("id", u.id)),
      );
    }
    return { ok: true, affected: updates.length };
  });

export const purgeSearchLogs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ olderThanDays: z.number().int().min(0).max(3650) }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const cutoff = new Date(Date.now() - data.olderThanDays * 86400000).toISOString();
    const { error, count } = await supabaseAdmin
      .from("search_logs")
      .delete({ count: "exact" })
      .lt("created_at", cutoff);
    if (error) throw new Error(error.message);
    return { ok: true, deleted: count ?? 0 };
  });

export const exportData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ kind: z.enum(["users", "logs"]) }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    // Neutralise l'injection de formules (CSV injection) en préfixant les cellules
    // commençant par =, +, -, @, TAB ou CR d'une apostrophe, puis échappe les guillemets.
    const esc = (v: unknown) => {
      let s = String(v ?? "");
      if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
      return `"${s.replace(/"/g, '""')}"`;
    };
    if (data.kind === "users") {
      const { data: rows } = await context.supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false });
      const header = "email,nom,plan,credits,limite_jour,suspendu,cree_le";
      const lines = (rows ?? []).map((r) =>
        [r.email, r.display_name, r.plan, r.credits, r.daily_limit, r.banned ? "oui" : "non", r.created_at]
          .map(esc)
          .join(","),
      );
      return { filename: "utilisateurs.csv", csv: [header, ...lines].join("\n") };
    }
    const { data: rows } = await context.supabase
      .from("search_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(5000);
    const header = "date,type,requete,resultats,credits,utilisateur";
    const lines = (rows ?? []).map((r) =>
      [r.created_at, r.search_type, r.query, r.result_count, r.credits_used, r.user_id].map(esc).join(","),
    );
    return { filename: "journaux.csv", csv: [header, ...lines].join("\n") };
  });

export const toggleAllConnectors = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ active: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { error } = await context.supabase
      .from("api_connectors")
      .update({ active: data.active })
      .not("id", "is", null);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const healthCheckAll = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ query: z.string().trim().min(1).max(200) }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: connectors } = await supabaseAdmin.from("api_connectors").select("*").eq("active", true);
    const { callConnector } = await import("./connector-runtime");
    const results: { id: string; name: string; ok: boolean; status: string; latencyMs: number }[] = [];
    for (const c of connectors ?? []) {
      const res = await callConnector(c as never, data.query);
      await supabaseAdmin
        .from("api_connectors")
        .update({ last_status: res.status, last_called_at: new Date().toISOString() })
        .eq("id", c.id);
      results.push({ id: c.id, name: c.name, ok: res.ok, status: res.status, latencyMs: res.latencyMs });
    }
    return { results };
  });
