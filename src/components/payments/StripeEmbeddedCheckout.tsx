import { useCallback, useMemo, useState } from "react";
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle } from "lucide-react";
import { getStripe, getStripeEnvironment } from "@/lib/stripe";
import { createCreditCheckoutSession } from "@/lib/stripe-checkout.functions";

interface StripeEmbeddedCheckoutProps {
  packId: string;
}

export function StripeEmbeddedCheckout({ packId }: StripeEmbeddedCheckoutProps) {
  const createSession = useServerFn(createCreditCheckoutSession);
  const [error, setError] = useState<string | null>(null);

  const fetchClientSecret = useCallback(async (): Promise<string> => {
    try {
      const environment = getStripeEnvironment();
      const returnUrl = `${window.location.origin}/checkout/return?session_id={CHECKOUT_SESSION_ID}`;
      const result = await createSession({
        data: { packId, returnUrl, environment },
      });
      if ("error" in result) {
        setError(result.error);
        throw new Error(result.error);
      }
      if (!result.clientSecret) {
        const msg = "Impossible d'initialiser la session de paiement.";
        setError(msg);
        throw new Error(msg);
      }
      return result.clientSecret;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erreur de paiement.";
      setError(msg);
      throw err;
    }
  }, [createSession, packId]);

  const stripePromise = useMemo(() => {
    try {
      return getStripe();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Paiement par carte indisponible.");
      return null;
    }
  }, []);

  const options = useMemo(() => ({ fetchClientSecret }), [fetchClientSecret]);

  if (error || !stripePromise) {
    return (
      <div className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-xs text-destructive">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
        <span>{error ?? "Le paiement par carte n'est pas disponible pour le moment."}</span>
      </div>
    );
  }

  return (
    <div id="checkout" className="min-h-[380px] overflow-hidden rounded-xl border border-border bg-card">
      <EmbeddedCheckoutProvider stripe={stripePromise} options={options}>
        <EmbeddedCheckout />
      </EmbeddedCheckoutProvider>
    </div>
  );
}