import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type Stripe from "stripe";
import { requireActiveAccount } from "@/lib/account-auth";
import { getCreditPack } from "@/lib/payments";
import {
  type StripeEnv,
  createStripeClient,
  fulfillStripeSession,
  getStripeErrorMessage,
} from "@/lib/stripe.server";

type CheckoutSessionResult = { clientSecret: string } | { error: string };

async function resolveOrCreateCustomer(
  stripe: ReturnType<typeof createStripeClient>,
  options: { email?: string; userId?: string },
): Promise<string> {
  if (options.userId && !/^[a-zA-Z0-9_-]+$/.test(options.userId)) {
    throw new Error("Invalid userId");
  }
  if (options.userId) {
    const found = await stripe.customers.search({
      query: `metadata['userId']:'${options.userId}'`,
      limit: 1,
    });
    if (found.data[0]) return found.data[0].id;
  }
  if (options.email) {
    const existing = await stripe.customers.list({ email: options.email, limit: 1 });
    if (existing.data[0]) {
      const customer = existing.data[0];
      if (options.userId && customer.metadata?.["userId"] !== options.userId) {
        await stripe.customers.update(customer.id, {
          metadata: { ...customer.metadata, userId: options.userId },
        });
      }
      return customer.id;
    }
  }
  const created = await stripe.customers.create({
    ...(options.email && { email: options.email }),
    ...(options.userId && { metadata: { userId: options.userId } }),
  });
  return created.id;
}

const createCheckoutSchema = z.object({
  packId: z.string().min(1).max(40),
  returnUrl: z.string().url().max(500),
  environment: z.enum(["sandbox", "live"]),
});

/** Crée une session Stripe Embedded Checkout pour un pack de crédits. */
export const createCreditCheckoutSession = createServerFn({ method: "POST" })
  .middleware([requireActiveAccount])
  .inputValidator((input: unknown) => createCheckoutSchema.parse(input))
  .handler(async ({ data, context }): Promise<CheckoutSessionResult> => {
    try {
      const pack = getCreditPack(data.packId);
      if (!pack) return { error: "Pack introuvable." };

      const stripe = createStripeClient(data.environment);
      const prices = await stripe.prices.list({ lookup_keys: [pack.stripePriceId] });
      const stripePrice = prices.data[0];
      if (!stripePrice) return { error: "Tarif introuvable dans le système de paiement." };

      const { data: userRes } = await context.supabase.auth.getUser();
      const rawEmail = userRes.user?.email;
      const customerEmail = rawEmail && !rawEmail.endsWith("@lookupdb.local") ? rawEmail : undefined;

      const customerId = await resolveOrCreateCustomer(stripe, {
        ...(customerEmail ? { email: customerEmail } : {}),
        userId: context.userId,
      });

      const productId =
        typeof stripePrice.product === "string" ? stripePrice.product : stripePrice.product.id;
      const product = await stripe.products.retrieve(productId);
      const productDescription = product.name;

      const session = await stripe.checkout.sessions.create({
        line_items: [{ price: stripePrice.id, quantity: 1 }],
        mode: "payment",
        ui_mode: "embedded_page",
        return_url: data.returnUrl,
        customer: customerId,
        payment_intent_data: { description: productDescription },
        managed_payments: { enabled: true },
        metadata: {
          userId: context.userId,
          packId: pack.id,
          credits: String(pack.credits),
          managed_payments: "true",
        },
      } as Stripe.Checkout.SessionCreateParams);

      return { clientSecret: session.client_secret ?? "" };
    } catch (error) {
      return { error: getStripeErrorMessage(error) };
    }
  });

const confirmSchema = z.object({
  sessionId: z.string().min(6).max(200),
  environment: z.enum(["sandbox", "live"]),
});

/** Vérifie une session Stripe au retour et crédite instantanément si payée (idempotent). */
export const confirmCreditCheckoutSession = createServerFn({ method: "POST" })
  .middleware([requireActiveAccount])
  .inputValidator((input: unknown) => confirmSchema.parse(input))
  .handler(async ({ data, context }) => {
    try {
      const stripe = createStripeClient(data.environment as StripeEnv);
      const session = await stripe.checkout.sessions.retrieve(data.sessionId);
      if (session.metadata?.["userId"] !== context.userId) {
        return { error: "Cette commande n'appartient pas à votre compte." };
      }
      const paid = session.payment_status !== "unpaid";
      if (!paid) {
        return {
          paid: false as const,
          status: session.payment_status ?? "unpaid",
          credits: 0,
          packName: "",
          amountEur: 0,
        };
      }
      const result = await fulfillStripeSession(session, data.environment);
      return {
        paid: true as const,
        status: session.payment_status ?? "paid",
        credits: result.credits,
        packName: result.packName,
        amountEur: result.amountEur,
      };
    } catch (error) {
      return { error: getStripeErrorMessage(error) };
    }
  });