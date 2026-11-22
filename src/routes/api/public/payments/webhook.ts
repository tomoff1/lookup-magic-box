import { createFileRoute } from "@tanstack/react-router";
import { type StripeEnv, fulfillStripeSession, verifyWebhook } from "@/lib/stripe.server";

async function handleWebhook(req: Request, env: StripeEnv) {
  const event = await verifyWebhook(req, env);
  const obj = event.data.object as {
    id?: string;
    payment_status?: string | null;
    amount_total?: number | null;
    metadata?: Record<string, string> | null;
  };

  switch (event.type) {
    case "checkout.session.completed": {
      if (obj.id && obj.payment_status !== "unpaid") {
        await fulfillStripeSession(
          {
            id: obj.id,
            payment_status: obj.payment_status ?? null,
            amount_total: obj.amount_total ?? null,
            metadata: obj.metadata ?? null,
          },
          env,
        );
      }
      break;
    }
    case "checkout.session.async_payment_succeeded": {
      if (obj.id) {
        await fulfillStripeSession(
          {
            id: obj.id,
            payment_status: "paid",
            amount_total: obj.amount_total ?? null,
            metadata: obj.metadata ?? null,
          },
          env,
        );
      }
      break;
    }
    default:
      break;
  }
}

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rawEnv = new URL(request.url).searchParams.get("env");
        if (rawEnv !== "sandbox" && rawEnv !== "live") {
          return Response.json({ received: true, ignored: "invalid env" });
        }
        try {
          await handleWebhook(request, rawEnv);
          return Response.json({ received: true });
        } catch (err) {
          console.error("Payments webhook error:", err);
          return new Response("Webhook error", { status: 400 });
        }
      },
    },
  },
});