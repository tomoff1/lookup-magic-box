import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const visitSchema = z.object({
  visitorId: z.string().min(6).max(64),
  sessionId: z.string().min(6).max(64),
  path: z.string().min(1).max(300),
  referrer: z.string().max(300).optional().nullable(),
  device: z.enum(["mobile", "tablet", "desktop"]).optional().nullable(),
});

/** Enregistre une visite anonyme (aucune donnée personnelle). */
export const trackVisit = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => visitSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("site_visits").insert({
      visitor_id: data.visitorId,
      session_id: data.sessionId,
      path: data.path.slice(0, 300),
      referrer: data.referrer ? data.referrer.slice(0, 300) : null,
      device: data.device ?? null,
    });
    return { ok: true };
  });

async function requireAdmin(context: { supabase: any; userId: string }) {
  const { data: isAdmin } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (!isAdmin) throw new Error("Accès refusé.");
}

/** Statistiques d'audience du site pour l'espace administrateur. */
export const getTrafficStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context as never);
    const since = new Date(Date.now() - 29 * 86400000).toISOString();
    const { data } = await context.supabase
      .from("site_visits")
      .select("visitor_id, session_id, path, referrer, device, created_at")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(20000);

    const visits = (data ?? []) as {
      visitor_id: string;
      session_id: string | null;
      path: string;
      referrer: string | null;
      device: string | null;
      created_at: string;
    }[];

    const days: { day: string; views: number; visitors: number }[] = [];
    const perDayVisitors = new Map<string, Set<string>>();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
      days.push({ day: d, views: 0, visitors: 0 });
      perDayVisitors.set(d, new Set());
    }
    const dayIndex = new Map(days.map((d, i) => [d.day, i]));

    const paths = new Map<string, number>();
    const referrers = new Map<string, number>();
    const devices = new Map<string, number>();
    const uniqueAll = new Set<string>();
    const uniqueToday = new Set<string>();
    const unique7 = new Set<string>();
    const unique30 = new Set<string>();
    const sessions = new Set<string>();
    let viewsToday = 0;
    let views7 = 0;
    let viewsPrev7 = 0;

    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const now = Date.now();

    for (const v of visits) {
      const t = new Date(v.created_at).getTime();
      const day = v.created_at.slice(0, 10);
      const idx = dayIndex.get(day);
      if (idx !== undefined) {
        days[idx]!.views += 1;
        perDayVisitors.get(day)!.add(v.visitor_id);
      }
      paths.set(v.path, (paths.get(v.path) ?? 0) + 1);
      const ref = v.referrer && v.referrer.length > 0 ? hostOf(v.referrer) : "Direct";
      referrers.set(ref, (referrers.get(ref) ?? 0) + 1);
      devices.set(v.device ?? "inconnu", (devices.get(v.device ?? "inconnu") ?? 0) + 1);
      uniqueAll.add(v.visitor_id);
      unique30.add(v.visitor_id);
      if (v.session_id) sessions.add(v.session_id);
      if (t >= startOfDay.getTime()) {
        viewsToday += 1;
        uniqueToday.add(v.visitor_id);
      }
      if (t >= now - 7 * 86400000) {
        views7 += 1;
        unique7.add(v.visitor_id);
      } else if (t >= now - 14 * 86400000) {
        viewsPrev7 += 1;
      }
    }

    for (const d of days) d.visitors = perDayVisitors.get(d.day)!.size;

    const sorted = (m: Map<string, number>) =>
      [...m.entries()].sort((a, b) => b[1] - a[1]).map(([label, count]) => ({ label, count }));

    return {
      viewsToday,
      visitorsToday: uniqueToday.size,
      views7,
      visitors7: unique7.size,
      views30: visits.length,
      visitors30: unique30.size,
      sessions: sessions.size,
      growth: viewsPrev7 === 0 ? (views7 > 0 ? 100 : 0) : Math.round(((views7 - viewsPrev7) / viewsPrev7) * 100),
      pagesPerSession: sessions.size === 0 ? 0 : Math.round((visits.length / sessions.size) * 10) / 10,
      days,
      topPages: sorted(paths).slice(0, 10),
      topReferrers: sorted(referrers).slice(0, 8),
      devices: sorted(devices),
      recent: visits.slice(0, 25).map((v) => ({
        path: v.path,
        device: v.device,
        referrer: v.referrer ? hostOf(v.referrer) : "Direct",
        at: v.created_at,
      })),
    };
  });

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url.slice(0, 60);
  }
}
