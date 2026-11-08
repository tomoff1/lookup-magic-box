import { createServerFn } from "@tanstack/react-start";
import { requireActiveAccount as requireSupabaseAuth } from "@/lib/account-auth";

/** Journal des inscriptions et connexions (admin uniquement). */
export const getSignupLogs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Accès refusé.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    type U = {
      id: string;
      email: string | null;
      created_at: string;
      last_sign_in_at: string | null;
      email_confirmed_at: string | null;
      provider: string;
    };
    const users: U[] = [];
    for (let page = 1; page <= 50; page++) {
      const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw new Error("Impossible de lire les comptes.");
      for (const u of data.users) {
        users.push({
          id: u.id,
          email: u.email ?? null,
          created_at: u.created_at,
          last_sign_in_at: u.last_sign_in_at ?? null,
          email_confirmed_at: u.email_confirmed_at ?? null,
          provider: (u.app_metadata?.provider as string) ?? "email",
        });
      }
      if (data.users.length < 1000) break;
    }

    // Profils + nombre de recherches
    const profiles = new Map<string, { username: string | null; display_name: string | null; plan: string; banned: boolean; credits: number }>();
    for (let from = 0; from < 500000; from += 1000) {
      const { data } = await supabaseAdmin
        .from("profiles")
        .select("id, username, display_name, plan, banned, credits")
        .range(from, from + 999);
      for (const p of data ?? []) profiles.set(p.id, p);
      if (!data || data.length < 1000) break;
    }
    const searches = new Map<string, number>();
    for (let from = 0; from < 2000000; from += 1000) {
      const { data } = await supabaseAdmin.from("search_logs").select("user_id").range(from, from + 999);
      for (const s of data ?? []) searches.set(s.user_id, (searches.get(s.user_id) ?? 0) + 1);
      if (!data || data.length < 1000) break;
    }

    users.sort((a, b) => b.created_at.localeCompare(a.created_at));
    const now = Date.now();
    const day = 86400000;
    const rows = users.map((u) => {
      const p = profiles.get(u.id);
      const pseudoOnly = !!u.email?.endsWith("@lookupdb.local");
      return {
        id: u.id,
        name: p?.username || p?.display_name || u.email?.split("@")[0] || "—",
        email: pseudoOnly ? null : u.email,
        method: u.provider === "discord" ? "Discord" : u.provider === "google" ? "Google" : pseudoOnly ? "Pseudo" : "Email",
        created_at: u.created_at,
        last_sign_in_at: u.last_sign_in_at,
        confirmed: !!u.email_confirmed_at,
        plan: p?.plan ?? "decouverte",
        banned: p?.banned ?? false,
        credits: p?.credits ?? 0,
        searches: searches.get(u.id) ?? 0,
      };
    });

    const since = (ms: number) => rows.filter((r) => now - new Date(r.created_at).getTime() < ms).length;
    const methods: Record<string, number> = {};
    for (const r of rows) methods[r.method] = (methods[r.method] ?? 0) + 1;

    return {
      total: rows.length,
      today: since(day),
      week: since(7 * day),
      month: since(30 * day),
      neverSearched: rows.filter((r) => r.searches === 0).length,
      active7: rows.filter((r) => r.last_sign_in_at && now - new Date(r.last_sign_in_at).getTime() < 7 * day).length,
      methods,
      rows: rows.slice(0, 2000),
    };
  });
