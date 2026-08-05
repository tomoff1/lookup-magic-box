import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Accès refusé.");

    const [users, logs, sources, currentAdmin] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(200),
      supabase.from("search_logs").select("*").order("created_at", { ascending: false }).limit(100),
      supabase.from("data_sources").select("*").order("category"),
      supabase.from("profiles").select("display_name, email").eq("id", userId).maybeSingle(),
    ]);

    const allLogs = logs.data ?? [];
    const allUsers = users.data ?? [];
    return {
      currentAdmin: currentAdmin.data,
      users: allUsers,
      logs: allLogs.map((log) => {
        const actor = allUsers.find((user) => user.id === log.user_id);
        return { ...log, actorName: actor?.display_name ?? "Utilisateur", actorEmail: actor?.email ?? null };
      }),
      sources: sources.data ?? [],
      stats: {
        totalUsers: allUsers.length,
        totalSearches: allLogs.length,
        banned: allUsers.filter((u) => u.banned).length,
        creditsSpent: allLogs.reduce((acc, l) => acc + (l.credits_used ?? 0), 0),
      },
    };
  });

export const setUserBanned = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ userId: z.string().uuid(), banned: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (!isAdmin) throw new Error("Accès refusé.");

    const { error } = await supabase
      .from("profiles")
      .update({ banned: data.banned })
      .eq("id", data.userId);
    if (error) throw new Error(error.message);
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

    const { error } = await supabase
      .from("profiles")
      .update({ credits: data.credits })
      .eq("id", data.userId);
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
