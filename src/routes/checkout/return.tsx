import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, ArrowRight, CheckCircle2, Loader2, Search, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteFooter, SiteHeader } from "@/components/site/SiteHeader";
import { confirmCreditCheckoutSession } from "@/lib/stripe-checkout.functions";
import { getStripeEnvironment } from "@/lib/stripe";
import { formatEur } from "@/lib/payments";

export const Route = createFileRoute("/checkout/return")({
  validateSearch: (search: Record<string, unknown>): { session_id?: string } => ({
    session_id: typeof search["session_id"] === "string" ? search["session_id"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Confirmation de paiement — LookupDB" },
      { name: "description", content: "Confirmation de votre achat de crédits LookupDB." },
      { property: "og:title", content: "Confirmation de paiement — LookupDB" },
      { property: "og:description", content: "Vos crédits LookupDB sont crédités automatiquement." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CheckoutReturnPage,
});

function CheckoutReturnPage() {
  const { session_id: sessionId } = Route.useSearch();
  const queryClient = useQueryClient();
  const confirmFn = useServerFn(confirmCreditCheckoutSession);

  const [state, setState] = useState<
    | { kind: "loading" }
    | { kind: "paid"; credits: number; packName: string; amountEur: number }
    | { kind: "pending" }
    | { kind: "error"; message: string }
  >({ kind: "loading" });

  useEffect(() => {
    let alive = true;
    if (!sessionId) {
      setState({ kind: "error", message: "Aucune session de paiement trouvée." });
      return;
    }
    (async () => {
      try {
        const env = getStripeEnvironment();
        const res = await confirmFn({ data: { sessionId, environment: env } });
        if (!alive) return;
        if ("error" in res) {
          setState({ kind: "error", message: res.error ?? "Impossible de vérifier le paiement." });
          return;
        }
        if (res.paid) {
          setState({
            kind: "paid",
            credits: res.credits,
            packName: res.packName,
            amountEur: res.amountEur,
          });
          queryClient.invalidateQueries();
        } else {
          setState({ kind: "pending" });
        }
      } catch (err) {
        if (!alive) return;
        setState({
          kind: "error",
          message: err instanceof Error ? err.message : "Impossible de vérifier le paiement.",
        });
      }
    })();
    return () => {
      alive = false;
    };
  }, [sessionId, confirmFn, queryClient]);

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-lg px-5 py-20">
        <div className="panel p-8 text-center">
          {state.kind === "loading" && (
            <>
              <Loader2 className="mx-auto size-10 animate-spin text-primary" />
              <h1 className="mt-4 text-xl font-bold">Vérification du paiement…</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Nous ajoutons tes crédits automatiquement sur ton compte.
              </p>
            </>
          )}

          {state.kind === "paid" && (
            <>
              <div className="mx-auto grid size-14 place-items-center rounded-full bg-success/15 text-success">
                <CheckCircle2 className="size-8" />
              </div>
              <h1 className="mt-4 text-2xl font-bold">Paiement validé !</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Ton pack <strong className="text-foreground">{state.packName}</strong> ({formatEur(state.amountEur)}) a été crédité automatiquement.
              </p>
              <div className="mt-5 rounded-xl border border-success/35 bg-success/10 px-4 py-3 font-mono text-lg font-bold text-success">
                +{state.credits} crédits ajoutés
              </div>
              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                <Button asChild variant="hero" size="lg" className="flex-1">
                  <Link to="/recherche">
                    <Search className="size-4" /> Lancer une recherche <ArrowRight className="size-4" />
                  </Link>
                </Button>
                <Button asChild variant="surface" size="lg" className="flex-1">
                  <Link to="/compte">
                    <Wallet className="size-4" /> Mon compte
                  </Link>
                </Button>
              </div>
            </>
          )}

          {state.kind === "pending" && (
            <>
              <Loader2 className="mx-auto size-10 animate-spin text-warning" />
              <h1 className="mt-4 text-xl font-bold">Paiement en cours de confirmation</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Dès que le règlement sera confirmé par ta banque, tes crédits seront ajoutés automatiquement sur ton compte.
              </p>
              <Button asChild variant="surface" className="mt-6 w-full">
                <Link to="/tarifs">Retour aux tarifs</Link>
              </Button>
            </>
          )}

          {state.kind === "error" && (
            <>
              <div className="mx-auto grid size-14 place-items-center rounded-full bg-destructive/15 text-destructive">
                <AlertTriangle className="size-7" />
              </div>
              <h1 className="mt-4 text-xl font-bold">Vérification impossible</h1>
              <p className="mt-2 text-sm text-muted-foreground">{state.message}</p>
              <Button asChild variant="surface" className="mt-6 w-full">
                <Link to="/tarifs">Retour aux tarifs</Link>
              </Button>
            </>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}