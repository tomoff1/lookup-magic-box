import { createServerFn } from "@tanstack/react-start";
import { requireActiveAccount as requireSupabaseAuth } from "@/lib/account-auth";
import { summarizeReferrers } from "./referral-abuse";

/** Centre d'actions administrateur : ce qui attend une décision + suivi anti-abus des parrainages. */
export const getAdminActionCenter = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Accès refusé.");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const since24 = new Date(Date.now() - 864e5).toISOString();

    const [payCount, payRows, ticketCount, reviewCount, referrals, signups] = await Promise.all([
      db.from("payment_orders").select("id", { count: "exact", head: true }).eq("status", "pending").neq("method", "oxapay"),
      db.from("payment_orders").select("id,pack_name,amount_eur,method,created_at").eq("status", "pending").neq("method", "oxapay").order("created_at", { ascending: true }).limit(5),
      db.from("support_tickets").select("id", { count: "exact", head: true }).not("status", "in", "(answered,closed)"),
      db.from("member_reviews").select("id", { count: "exact", head: true }).eq("is_approved", false),
      db.from("referrals").select("referrer_id,created_at,referrer_bonus").order("created_at", { ascending: false }).limit(5000),
      db.from("signup_attempts").select("blocked").gte("created_at", since24).limit(5000),
    ]);
    const failed = [payCount, payRows, ticketCount, reviewCount, referrals, signups].find((r) => r.error);
    if (failed?.error) {
      console.error("getAdminActionCenter", failed.error.message);
      throw new Error("Impossible de charger le centre d'actions.");
    }

    const top = summarizeReferrers(referrals.data ?? []).slice(0, 20);
    const { data: profs } = top.length
      ? await db.from("profiles").select("id,username,display_name,credits,banned,created_at").in("id", top.map((t) => t.referrerId))
      : { data: [] as { id: string; username: string | null; display_name: string | null; credits: number; banned: boolean; created_at: string }[] };

    const attempts = signups.data ?? [];
    return {
      pendingPayments: payCount.count ?? 0,
      oldestPayments: (payRows.data ?? []).map((p) => ({ id: p.id, pack: p.pack_name, amount: Number(p.amount_eur), method: p.method, createdAt: p.created_at })),
      openTickets: ticketCount.count ?? 0,
      pendingReviews: reviewCount.count ?? 0,
      signups24: { total: attempts.length, blocked: attempts.filter((a) => a.blocked).length },
      referrers: top.map((t) => {
        const p = profs?.find((x) => x.id === t.referrerId);
        return {
          ...t,
          name: p?.username || p?.display_name || "Compte supprimé",
          credits: p?.credits ?? 0,
          banned: p?.banned ?? false,
          exists: !!p,
          isSelf: t.referrerId === context.userId,
        };
      }),
    };
  });
