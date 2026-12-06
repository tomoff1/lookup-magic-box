import { z } from "zod";
import { evaluateOxapayPayment, formatEur, type CreditPack } from "./payments";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/udc_oxapay";
const CALLBACK_URL = "https://lookupdb.org/api/public/oxapay/callback";
const INVOICE_LIFETIME_MIN = 60;

export function isOxapayConfigured(): boolean {
  return !!process.env["LOVABLE_API_KEY"] && !!process.env["UDC_OXAPAY_API_KEY"];
}

async function oxapayRequest(path: string, init?: { method?: string; body?: unknown }): Promise<unknown> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const connectionKey = process.env["UDC_OXAPAY_API_KEY"];
  if (!lovableKey || !connectionKey) throw new Error("OxaPay n'est pas configuré.");
  const response = await fetch(`${GATEWAY_URL}${path}`, {
    method: init?.method ?? "GET",
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": connectionKey,
      "Content-Type": "application/json",
    },
    body: init?.body ? JSON.stringify(init.body) : undefined,
  });
  if (!response.ok) {
    const errorBody = await response.text();
    console.error(`OxaPay request failed [${response.status}]: ${errorBody}`);
    throw new Error(`OxaPay a refusé la demande (${response.status}).`);
  }
  return response.json();
}

const invoiceSchema = z.object({
  data: z.object({ track_id: z.coerce.string().min(1).max(64), payment_url: z.string().url() }),
});

const paymentSchema = z.object({
  data: z.object({
    track_id: z.coerce.string(),
    order_id: z.coerce.string(),
    status: z.string(),
    amount: z.coerce.number(),
    currency: z.string(),
  }),
});

export async function createOxapayInvoice(input: { orderId: string; pack: CreditPack; amountEur: number; returnUrl: string }) {
  const json = await oxapayRequest("/v1/payment/invoice", {
    method: "POST",
    body: {
      amount: input.amountEur,
      currency: "EUR",
      lifetime: INVOICE_LIFETIME_MIN,
      fee_paid_by_payer: 0,
      under_paid_coverage: 0,
      order_id: input.orderId,
      description: `LookupDB · ${input.pack.name} (${input.pack.credits} crédits)`,
      callback_url: CALLBACK_URL,
      return_url: input.returnUrl,
    },
  });
  const parsed = invoiceSchema.parse(json);
  return { trackId: parsed.data.track_id, paymentUrl: parsed.data.payment_url };
}

export type OxapaySettleStatus = "approved" | "pending" | "rejected" | "unknown";

/**
 * Relit la facture directement chez OxaPay puis crédite la commande si elle est payée.
 * Ne fait jamais confiance au contenu reçu : seul le numéro de suivi sert à retrouver la commande.
 */
export async function settleOxapayOrder(trackId: string): Promise<OxapaySettleStatus> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: order } = await supabaseAdmin
    .from("payment_orders")
    .select("id, user_id, pack_name, credits, amount_eur, method, status")
    .eq("provider_track_id", trackId)
    .eq("method", "oxapay")
    .maybeSingle();
  if (!order) return "unknown";
  if (order.status !== "pending") return order.status === "approved" ? "approved" : "rejected";

  const payment = paymentSchema.parse(await oxapayRequest(`/v1/payment/${encodeURIComponent(trackId)}`)).data;
  const outcome = evaluateOxapayPayment({ ...order, amount_eur: Number(order.amount_eur) }, payment);

  if (outcome === "waiting") return "pending";
  if (outcome === "mismatch") {
    console.error(`OxaPay order ${order.id}: invoice does not match the order.`);
    return "pending";
  }
  if (outcome === "expired") {
    await supabaseAdmin
      .from("payment_orders")
      .update({ status: "rejected", reviewed_at: new Date().toISOString(), admin_note: "Facture OxaPay expirée sans paiement" })
      .eq("id", order.id)
      .eq("status", "pending");
    return "rejected";
  }

  const { error } = await supabaseAdmin.rpc("approve_payment_order", {
    _order_id: order.id,
    _admin_id: null as unknown as string,
    _note: `Paiement OxaPay confirmé automatiquement (suivi ${trackId})`,
  });
  if (error) {
    // Deux confirmations simultanées : la première a déjà crédité.
    if (/déjà traitée/.test(error.message)) return "approved";
    console.error(`OxaPay order ${order.id}: approval failed: ${error.message}`);
    return "pending";
  }

  const { sendAdminTelegramAlert, escapeHtml } = await import("./telegram-alerts.server");
  await sendAdminTelegramAlert(
    "order",
    `✅ <b>Paiement OxaPay reçu</b>\n\n📦 Pack : <b>${escapeHtml(order.pack_name)}</b> (+${order.credits} crédits)\n💶 Montant : <b>${formatEur(Number(order.amount_eur))}</b>\n\nCrédits ajoutés automatiquement.`,
  );
  return "approved";
}

/** Rattrape les commandes OxaPay dont la confirmation ne serait jamais arrivée. */
export async function sweepStaleOxapayOrders(): Promise<void> {
  if (!isOxapayConfigured()) return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const before = new Date(Date.now() - (INVOICE_LIFETIME_MIN + 5) * 60_000).toISOString();
  const { data } = await supabaseAdmin
    .from("payment_orders")
    .select("provider_track_id")
    .eq("method", "oxapay")
    .eq("status", "pending")
    .not("provider_track_id", "is", null)
    .lt("created_at", before)
    .order("created_at", { ascending: true })
    .limit(5);
  for (const row of data ?? []) {
    if (!row.provider_track_id) continue;
    try {
      await settleOxapayOrder(row.provider_track_id);
    } catch (error) {
      console.error("OxaPay sweep failed", error);
    }
  }
}
