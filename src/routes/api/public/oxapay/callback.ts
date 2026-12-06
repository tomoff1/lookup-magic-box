import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const bodySchema = z.object({ track_id: z.coerce.string().regex(/^[A-Za-z0-9_-]{1,64}$/) });

/**
 * Avis de paiement OxaPay. Le contenu reçu n'est jamais cru : il ne sert qu'à
 * savoir quelle facture relire chez OxaPay, qui seul décide si elle est payée.
 */
export const Route = createFileRoute("/api/public/oxapay/callback")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let trackId: string;
        try {
          trackId = bodySchema.parse(JSON.parse((await request.text()).slice(0, 20_000))).track_id;
        } catch {
          return new Response("invalid", { status: 400 });
        }
        try {
          const { settleOxapayOrder } = await import("@/lib/payments-oxapay.server");
          await settleOxapayOrder(trackId);
        } catch (error) {
          console.error("OxaPay callback failed", error);
          return new Response("retry", { status: 503 });
        }
        return new Response("ok");
      },
    },
  },
});
