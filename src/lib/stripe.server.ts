import Stripe from "stripe";
import { getCreditPack } from "@/lib/payments";
import { sendAdminTelegramAlert } from "@/lib/telegram-alerts.server";

const getEnv = (key: string): string => {
  const value = process.env[key];
  if (!value) throw new Error(`${key} is not configured`);
  return value;
};

export type StripeEnv = "sandbox" | "live";

const GATEWAY_STRIPE_BASE = "https://connector-gateway.lovable.dev/stripe";

export function getConnectionApiKey(env: StripeEnv): string {
  return env === "sandbox"
    ? getEnv("STRIPE_SANDBOX_API_KEY")
    : getEnv("STRIPE_LIVE_API_KEY");
}

// Routes api.stripe.com requests through the connector gateway.
// Only api.stripe.com is proxied (not files.stripe.com or connect.stripe.com).
export function createStripeClient(env: StripeEnv): Stripe {
  const connectionApiKey = getConnectionApiKey(env);
  const lovableApiKey = getEnv("LOVABLE_API_KEY");

  return new Stripe(connectionApiKey, {
    apiVersion: "2026-03-25.dahlia",
    httpClient: Stripe.createFetchHttpClient((input, init) => {
      const stripeUrl = input instanceof Request ? input.url : input.toString();
      const gatewayUrl = stripeUrl.replace("https://api.stripe.com", GATEWAY_STRIPE_BASE);
      return fetch(gatewayUrl, {
        ...init,
        headers: {
          ...Object.fromEntries(
            new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined)).entries(),
          ),
          "X-Connection-Api-Key": connectionApiKey,
          "Lovable-API-Key": lovableApiKey,
        },
      });
    }),
  });
}

export function getStripeErrorMessage(error: unknown): string {
  if (error && typeof error === "object") {
    const stripeError = error as {
      message?: string;
      type?: string;
      code?: string;
      decline_code?: string;
      param?: string;
      requestId?: string;
      raw?: {
        message?: string;
        type?: string;
        code?: string;
        decline_code?: string;
        param?: string;
        requestId?: string;
      };
    };

    const message = stripeError.raw?.message ?? stripeError.message;
    if (message) {
      const details = [
        stripeError.raw?.type ?? stripeError.type,
        stripeError.raw?.code ?? stripeError.code,
        stripeError.raw?.decline_code ?? stripeError.decline_code,
        stripeError.raw?.param ?? stripeError.param,
        stripeError.raw?.requestId ?? stripeError.requestId,
      ].filter(Boolean);
      return details.length ? `${message} (${details.join(", ")})` : message;
    }
  }

  return "Stripe request failed";
}

export async function verifyWebhook(
  req: Request,
  env: StripeEnv,
): Promise<{ type: string; data: { object: Record<string, unknown> } }> {
  const signature = req.headers.get("stripe-signature");
  const body = await req.text();
  const secret =
    env === "sandbox"
      ? getEnv("PAYMENTS_SANDBOX_WEBHOOK_SECRET")
      : getEnv("PAYMENTS_LIVE_WEBHOOK_SECRET");

  if (!signature || !body) {
    throw new Error("Missing signature or body");
  }

  let timestamp: string | undefined;
  const v1Signatures: string[] = [];
  for (const part of signature.split(",")) {
    const [key, value] = part.split("=", 2);
    if (key === "t" && value) timestamp = value;
    if (key === "v1" && value) v1Signatures.push(value);
  }

  if (!timestamp || v1Signatures.length === 0) {
    throw new Error("Invalid signature format");
  }

  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (age > 300) {
    throw new Error("Webhook timestamp too old");
  }

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signed = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${timestamp}.${body}`),
  );
  const expected = Array.from(new Uint8Array(signed))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  if (!v1Signatures.includes(expected)) {
    throw new Error("Invalid webhook signature");
  }

  return JSON.parse(body) as { type: string; data: { object: Record<string, unknown> } };
}

/** Crédite le compte de manière idempotente après un paiement Stripe confirmé. */
export async function fulfillStripeSession(
  session: {
    id: string;
    payment_status?: string | null;
    amount_total?: number | null;
    metadata?: Record<string, string> | null;
  },
  env: StripeEnv,
): Promise<{ fulfilled: boolean; credits: number; packName: string; amountEur: number }> {
  const userId = session.metadata?.["userId"];
  const packId = session.metadata?.["packId"];
  if (!userId || !packId) {
    throw new Error("Métadonnées de commande manquantes");
  }
  const pack = getCreditPack(packId);
  if (!pack) {
    throw new Error("Pack introuvable");
  }
  if (session.payment_status === "unpaid") {
    return { fulfilled: false, credits: pack.credits, packName: pack.name, amountEur: pack.priceEur };
  }

  const amountEur =
    typeof session.amount_total === "number" && session.amount_total > 0
      ? Math.round(session.amount_total) / 100
      : pack.priceEur;

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: newlyFulfilled, error } = await supabaseAdmin.rpc("fulfill_stripe_credit_order", {
    _session_id: session.id,
    _user_id: userId,
    _pack_id: pack.id,
    _pack_name: pack.name,
    _credits: pack.credits,
    _amount_eur: amountEur,
    _environment: env,
  });
  if (error) throw new Error(error.message);

  if (newlyFulfilled) {
    const tag = env === "live" ? "PAIEMENT AUTO" : "PAIEMENT TEST";
    await sendAdminTelegramAlert(
      "order",
      `💳 <b>${tag} — Crédité automatiquement</b>\nPack : <b>${pack.name}</b> (+${pack.credits} crédits)\nMontant : <b>${amountEur.toFixed(2).replace(".", ",")} €</b>\nAucune action requise.`,
    ).catch(() => null);
  }

  return { fulfilled: !!newlyFulfilled, credits: pack.credits, packName: pack.name, amountEur };
}