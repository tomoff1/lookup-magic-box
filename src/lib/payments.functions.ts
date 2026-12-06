import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireActiveAccount } from "./account-auth";
import { computeFinalPrice, formatEur, formatReferenceCode, getCreditPack, isOrderConsistentWithCatalog } from "./payments";

async function fetchLtcEurRate(): Promise<number> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=litecoin&vs_currencies=eur", {
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return 75;
    const json = (await res.json()) as { litecoin?: { eur?: number } };
    const rate = json.litecoin?.eur;
    return typeof rate === "number" && rate > 1 ? rate : 75;
  } catch {
    return 75;
  }
}

async function assertAdmin(supabase: Parameters<typeof Object>[0], userId: string) {
  const { data } = await (supabase as { rpc: Function }).rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (!data) throw new Error("Accès administrateur requis.");
}

export const getPublicPaymentConfig = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [{ data }, ltcEurRate] = await Promise.all([
    supabaseAdmin
      .from("payment_settings")
      .select("ltc_address, ltc_discount_pct, paypal_url, card_url")
      .eq("id", 1)
      .maybeSingle(),
    fetchLtcEurRate(),
  ]);
  return {
    ltcAddress: data?.ltc_address ?? "",
    ltcDiscountPct: data?.ltc_discount_pct ?? 10,
    paypalUrl: data?.paypal_url ?? "",
    cardUrl: data?.card_url ?? "",
    ltcEurRate,
    oxapayEnabled: !!process.env["LOVABLE_API_KEY"] && !!process.env["UDC_OXAPAY_API_KEY"],
  };
});

const createOrderSchema = z.object({
  packId: z.string().min(1).max(40),
  method: z.enum(["litecoin", "paypal"]),
  txid: z.string().max(180).optional().default(""),
});

export const createPaymentOrder = createServerFn({ method: "POST" })
  .middleware([requireActiveAccount])
  .inputValidator((input: unknown) => createOrderSchema.parse(input))
  .handler(async ({ data, context }) => {
    const pack = getCreditPack(data.packId);
    if (!pack) throw new Error("Pack de crédits introuvable.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: settings }, { data: profile }] = await Promise.all([
      supabaseAdmin
        .from("payment_settings")
        .select("ltc_address, ltc_discount_pct, paypal_url, card_url")
        .eq("id", 1)
        .maybeSingle(),
      supabaseAdmin.from("profiles").select("username, display_name").eq("id", context.userId).maybeSingle(),
    ]);

    // Un administrateur règle la remise : ses propres commandes sont donc au tarif plein.
    const { data: buyerIsAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    const discount = buyerIsAdmin ? 0 : (settings?.ltc_discount_pct ?? 10);
    const amountEur = computeFinalPrice(pack.priceEur, data.method, discount);
    const refCode = formatReferenceCode(profile?.username || profile?.display_name);

    const { data: order, error } = await context.supabase
      .from("payment_orders")
      .insert({
        user_id: context.userId,
        pack_name: pack.name,
        credits: pack.credits,
        amount_eur: amountEur,
        method: data.method,
        reference_code: refCode,
        txid: data.txid.trim(),
        status: "pending",
      })
      .select("id, pack_name, credits, amount_eur, method, reference_code, status, created_at")
      .single();

    if (error || !order) throw new Error("Impossible d'enregistrer la commande.");

    const { sendAdminTelegramAlert, escapeHtml } = await import("./telegram-alerts.server");
    const methodLabel = data.method === "litecoin" ? "⚡ Litecoin" : "💳 PayPal";
    const who = escapeHtml(profile?.display_name || profile?.username || "Membre");
    const txLine = data.txid.trim() ? `\n🧾 TXID / Note : <code>${escapeHtml(data.txid.trim())}</code>` : "";
    await sendAdminTelegramAlert(
      "order",
      `💰 <b>Nouvelle commande en attente</b>\n\n👤 Compte : <b>${who}</b>\n📦 Pack : <b>${escapeHtml(pack.name)}</b> (+${pack.credits} crédits)\n💶 Montant : <b>${formatEur(amountEur)}</b> (${methodLabel})\n🏷️ Note : <code>${escapeHtml(refCode)}</code>${txLine}\n\n👉 Valide dans Administration → Paiements.`,
    );

    return order;
  });

const RETURN_HOSTS = ["lookupdb.org", "breachscan.bio"];

export const createOxapayCheckout = createServerFn({ method: "POST" })
  .middleware([requireActiveAccount])
  .inputValidator((input: unknown) => z.object({ packId: z.string().min(1).max(40) }).parse(input))
  .handler(async ({ data, context }) => {
    const pack = getCreditPack(data.packId);
    if (!pack) throw new Error("Pack de crédits introuvable.");
    const { isOxapayConfigured, createOxapayInvoice } = await import("./payments-oxapay.server");
    if (!isOxapayConfigured()) throw new Error("Le paiement OxaPay est indisponible pour le moment.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - 60 * 60_000).toISOString();
    const { count } = await supabaseAdmin
      .from("payment_orders")
      .select("id", { count: "exact", head: true })
      .eq("user_id", context.userId)
      .eq("method", "oxapay")
      .gte("created_at", since);
    if ((count ?? 0) >= 6) throw new Error("Trop de paiements créés. Réessaie dans une heure.");

    const { data: profile } = await supabaseAdmin.from("profiles").select("username, display_name").eq("id", context.userId).maybeSingle();
    const { data: order, error } = await supabaseAdmin
      .from("payment_orders")
      .insert({
        user_id: context.userId,
        pack_name: pack.name,
        credits: pack.credits,
        amount_eur: pack.priceEur,
        method: "oxapay",
        reference_code: formatReferenceCode(profile?.username || profile?.display_name),
        status: "pending",
      })
      .select("id")
      .single();
    if (error || !order) throw new Error("Impossible d'enregistrer la commande.");

    const { getRequest } = await import("@tanstack/react-start/server");
    const host = (getRequest().headers.get("x-forwarded-host") || new URL(getRequest().url).host).replace(/^www\./i, "").toLowerCase();
    const returnUrl = `https://${RETURN_HOSTS.includes(host) ? host : RETURN_HOSTS[0]}/tarifs`;

    try {
      const invoice = await createOxapayInvoice({ orderId: order.id, pack, amountEur: pack.priceEur, returnUrl });
      const { error: saveError } = await supabaseAdmin
        .from("payment_orders")
        .update({ provider_track_id: invoice.trackId, provider_payment_url: invoice.paymentUrl })
        .eq("id", order.id);
      if (saveError) throw new Error(saveError.message);
      return { orderId: order.id, paymentUrl: invoice.paymentUrl };
    } catch (cause) {
      console.error("OxaPay checkout failed", cause);
      await supabaseAdmin
        .from("payment_orders")
        .update({ status: "rejected", reviewed_at: new Date().toISOString(), admin_note: "Facture OxaPay non créée" })
        .eq("id", order.id);
      throw new Error("Le paiement OxaPay n'a pas pu être créé. Réessaie ou choisis un autre moyen.");
    }
  });

export const checkOxapayOrder = createServerFn({ method: "POST" })
  .middleware([requireActiveAccount])
  .inputValidator((input: unknown) => z.object({ orderId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order } = await supabaseAdmin
      .from("payment_orders")
      .select("status, provider_track_id")
      .eq("id", data.orderId)
      .eq("user_id", context.userId)
      .eq("method", "oxapay")
      .maybeSingle();
    if (!order?.provider_track_id) throw new Error("Commande introuvable.");
    if (order.status !== "pending") return { status: order.status === "approved" ? ("approved" as const) : ("rejected" as const) };
    const { settleOxapayOrder } = await import("./payments-oxapay.server");
    try {
      const status = await settleOxapayOrder(order.provider_track_id);
      return { status: status === "unknown" ? ("pending" as const) : status };
    } catch (cause) {
      console.error("OxaPay check failed", cause);
      throw new Error("Vérification indisponible pour le moment. Réessaie dans un instant.");
    }
  });

export const listMyPaymentOrders = createServerFn({ method: "GET" })
  .middleware([requireActiveAccount])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("payment_orders")
      .select("id, pack_name, credits, amount_eur, method, reference_code, txid, status, created_at, provider_payment_url")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(20);
    return data ?? [];
  });

export const getAdminPaymentData = createServerFn({ method: "GET" })
  .middleware([requireActiveAccount])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sweepStaleOxapayOrders } = await import("./payments-oxapay.server");
    await sweepStaleOxapayOrders();
    const [{ data: settings }, { data: orders }, { data: discordAlerts }] = await Promise.all([
      supabaseAdmin.from("payment_settings").select("*").eq("id", 1).maybeSingle(),
      supabaseAdmin
        .from("payment_orders")
        .select("id, user_id, pack_name, credits, amount_eur, method, reference_code, txid, status, admin_note, created_at, reviewed_at")
        .order("created_at", { ascending: false })
        .limit(80),
      supabaseAdmin
        .from("discord_new_account_alerts")
        .select("id, discord_user_id, username, display_name, account_created_at, joined_at, account_age_hours, notified_telegram, notified_discord, created_at")
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    const userIds = [...new Set((orders ?? []).map((o) => o.user_id))];
    const { data: profiles } = userIds.length
      ? await supabaseAdmin.from("profiles").select("id, display_name, username").in("id", userIds)
      : { data: [] };
    const byId = new Map((profiles ?? []).map((p) => [p.id, p]));

    return {
      settings: settings ?? {
        ltc_address: "",
        ltc_discount_pct: 10,
        paypal_url: "",
        card_url: "",
        alert_on_order: true,
        alert_on_signup: true,
        alert_on_module_down: true,
        last_down_modules: [] as string[],
        discord_guard_enabled: true,
        discord_guard_min_age_days: 7,
        discord_guard_channel_id: "",
        discord_guard_last_check_at: null,
        discord_guard_last_error: "",
      },
      orders: (orders ?? []).map((o) => ({
        ...o,
        user_label: byId.get(o.user_id)?.display_name || byId.get(o.user_id)?.username || "Membre",
      })),
      discordAlerts: discordAlerts ?? [],
    };
  });

const saveSettingsSchema = z.object({
  ltcAddress: z.string().max(120),
  ltcDiscountPct: z.number().int().min(0).max(50),
  paypalUrl: z.string().max(240),
  cardUrl: z.string().max(300),
  alertOnOrder: z.boolean(),
  alertOnSignup: z.boolean(),
  alertOnModuleDown: z.boolean(),
  discordGuardEnabled: z.boolean(),
  discordGuardMinAgeDays: z.number().int().min(1).max(365),
  discordGuardChannelId: z.string().trim().refine((v) => v === "" || /^\d{17,20}$/.test(v), {
    message: "L'identifiant du salon Discord doit contenir 17 à 20 chiffres (ou rester vide).",
  }),
});

export const saveAdminPaymentSettings = createServerFn({ method: "POST" })
  .middleware([requireActiveAccount])
  .inputValidator((input: unknown) => saveSettingsSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("payment_settings")
      .update({
        ltc_address: data.ltcAddress.trim(),
        ltc_discount_pct: data.ltcDiscountPct,
        paypal_url: data.paypalUrl.trim(),
        card_url: data.cardUrl.trim(),
        alert_on_order: data.alertOnOrder,
        alert_on_signup: data.alertOnSignup,
        alert_on_module_down: data.alertOnModuleDown,
        discord_guard_enabled: data.discordGuardEnabled,
        discord_guard_min_age_days: data.discordGuardMinAgeDays,
        discord_guard_channel_id: data.discordGuardChannelId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);
    if (error) throw new Error("Impossible d'enregistrer les réglages.");
    return { ok: true };
  });

export const runDiscordGuardNow = createServerFn({ method: "POST" })
  .middleware([requireActiveAccount])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { runDiscordNewAccountScan } = await import("./discord-guard.server");
    return runDiscordNewAccountScan({ force: true });
  });

const reviewOrderSchema = z.object({
  orderId: z.string().uuid(),
  action: z.enum(["approve", "reject"]),
  note: z.string().max(300).optional().default(""),
});

export const reviewPaymentOrder = createServerFn({ method: "POST" })
  .middleware([requireActiveAccount])
  .inputValidator((input: unknown) => reviewOrderSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order } = await supabaseAdmin
      .from("payment_orders")
      .select("user_id, status, pack_name, credits, amount_eur, method")
      .eq("id", data.orderId)
      .maybeSingle();
    if (!order) throw new Error("Commande introuvable.");
    if (data.action === "approve") {
      if (order.user_id === context.userId) {
        throw new Error("Un administrateur ne peut pas valider sa propre commande.");
      }
      if (!isOrderConsistentWithCatalog(order)) {
        throw new Error("Commande incohérente avec le catalogue : crédits ou montant modifiés. Refuse-la.");
      }
      const { error } = await supabaseAdmin.rpc("approve_payment_order", {
        _order_id: data.orderId,
        _admin_id: context.userId,
        _note: data.note,
      });
      if (error) throw new Error(error.message || "Validation impossible.");
      return { ok: true, status: "approved" as const };
    }
    const { error } = await supabaseAdmin
      .from("payment_orders")
      .update({
        status: "rejected",
        reviewed_by: context.userId,
        reviewed_at: new Date().toISOString(),
        admin_note: data.note,
      })
      .eq("id", data.orderId)
      .eq("status", "pending");
    if (error) throw new Error("Refus impossible.");
    return { ok: true, status: "rejected" as const };
  });

export const checkModulesHealthNow = createServerFn({ method: "POST" })
  .middleware([requireActiveAccount])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { monitorModuleHealth } = await import("./module-health.server");
    const { dispatchMemberNotifications } = await import("./member-notifications.server");
    const result = await monitorModuleHealth();
    await dispatchMemberNotifications();
    return result;
  });