import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireActiveAccount } from "./account-auth";

export const getMyReferralInfo = createServerFn({ method: "GET" })
  .middleware([requireActiveAccount])
  .handler(async ({ context }) => {
    const [{ data: profile }, { data: rows }] = await Promise.all([
      context.supabase.from("profiles").select("referral_code").eq("id", context.userId).maybeSingle(),
      context.supabase
        .from("referrals")
        .select("id, referrer_bonus, created_at")
        .eq("referrer_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(50),
    ]);
    const list = rows ?? [];
    return {
      code: profile?.referral_code ?? "",
      count: list.length,
      totalEarned: list.reduce((sum, r) => sum + r.referrer_bonus, 0),
      recent: list.slice(0, 10),
    };
  });

const postSignupSchema = z.object({
  referralCode: z.string().max(32).optional().default(""),
});

export const finalizeNewSignup = createServerFn({ method: "POST" })
  .middleware([requireActiveAccount])
  .inputValidator((input: unknown) => postSignupSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("display_name, username, created_at")
      .eq("id", context.userId)
      .maybeSingle();

    let referralClaimed = false;
    const code = data.referralCode.trim().toUpperCase();
    if (code.length >= 4) {
      const { data: ok } = await supabaseAdmin.rpc("claim_referral", {
        _referred_id: context.userId,
        _code: code,
      });
      referralClaimed = !!ok;
    }

    const createdAt = profile?.created_at ? new Date(profile.created_at).getTime() : 0;
    if (Date.now() - createdAt < 5 * 60 * 1000) {
      const { sendAdminTelegramAlert, escapeHtml } = await import("./telegram-alerts.server");
      const who = escapeHtml(profile?.display_name || profile?.username || "Nouveau membre");
      const refLine = referralClaimed ? `\n🎁 Parrainé avec le code <code>${escapeHtml(code)}</code> (+15/+10 crédits)` : "";
      await sendAdminTelegramAlert("signup", `🆕 <b>Nouvelle inscription</b>\n\n👤 Compte : <b>${who}</b>${refLine}`);
    }

    return { referralClaimed };
  });