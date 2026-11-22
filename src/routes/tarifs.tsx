import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, CreditCard, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteFooter, SiteHeader } from "@/components/site/SiteHeader";
import { useAccountSession } from "@/components/site/AccountSessionBoundary";
import { CheckoutModal } from "@/components/payments/CheckoutModal";
import brandLogo from "@/assets/lookupdb-logo.png.asset.json";
import { getSiteOrigin } from "@/lib/site-origin.functions";
import { CREDIT_PACKS, formatEur, formatPricePerCredit, type CreditPack } from "@/lib/payments";
import { listMyPaymentOrders } from "@/lib/payments.functions";
import { privateQueryKey } from "@/lib/account-access";

export const Route = createFileRoute("/tarifs")({
  loader: () => getSiteOrigin(),
  head: ({ loaderData }) => {
    const SITE = loaderData ?? "https://lookupdb.org";
    const ogImage = `${SITE}${brandLogo.url}`;
    return {
    meta: [
      { title: "Tarifs — LookupDB" },
      {
        name: "description",
        content:
          "Formules LookupDB : Découverte gratuite, Analyste et Agence. Crédits de recherche OSINT, export et accès API.",
      },
      { property: "og:title", content: "Tarifs LookupDB" },
      {
        property: "og:description",
        content: "Crédits de recherche OSINT à partir de 0 € — formules Analyste et Agence disponibles.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:url", content: SITE + "/tarifs" },
      { property: "og:image", content: ogImage },
      { name: "twitter:image", content: ogImage },
    ],
    links: [{ rel: "canonical", href: SITE + "/tarifs" }],
    };
  },
  component: PricingPage,
});

function PricingPage() {
  const { user } = useAccountSession();
  const navigate = useNavigate();
  const [selectedPack, setSelectedPack] = useState<CreditPack | null>(null);
  const ordersFn = useServerFn(listMyPaymentOrders);
  const myOrders = useQuery({
    queryKey: privateQueryKey("my-payment-orders", user?.id ?? ""),
    queryFn: () => ordersFn({}),
    enabled: !!user,
  });

  function openCheckout(pack: CreditPack) {
    if (!user) {
      navigate({ to: "/auth", search: { mode: "signup" } });
      return;
    }
    setSelectedPack(pack);
  }

  const userLabel =
    (user?.user_metadata?.["username"] as string | undefined) ||
    (user?.user_metadata?.["display_name"] as string | undefined) ||
    user?.email?.split("@")[0] ||
    "membre";

  return (
    <div className="min-h-screen">
      <SiteHeader />

      <section className="relative overflow-hidden py-20">
        <div className="pointer-events-none absolute inset-0 grid-backdrop" />
        <div className="relative mx-auto max-w-6xl px-5">
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-xs uppercase tracking-widest text-primary">Tarifs</div>
            <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">
              Payez à la recherche, pas à l'abonnement inutile
            </h1>
            <p className="mt-4 text-muted-foreground">
              Une recherche = un crédit. Paiement par Litecoin (-10%), PayPal ou Carte — les crédits achetés n'expirent jamais.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-warning/40 bg-warning/10 px-3 py-1 font-mono text-warning">
                <Zap className="size-3.5" /> Litecoin (-10 %)
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 font-mono text-foreground">
                <CreditCard className="size-3.5 text-success" /> PayPal & Carte
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 font-mono text-muted-foreground">
                <ShieldCheck className="size-3.5 text-success" /> Crédits sans expiration
              </span>
            </div>
          </div>

          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="panel relative flex flex-col p-7">
              <h2 className="text-lg font-semibold">Découverte</h2>
              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="text-4xl font-bold tracking-tight">0 €</span>
                <span className="text-sm text-muted-foreground">à vie</span>
              </div>
              <div className="mt-2 font-mono text-sm text-primary-glow">25 crédits / jour + 5 bonus à 20h</div>
              <ul className="mt-6 flex-1 space-y-3 text-sm">
                {["Tous les types de recherche", "25 recherches / jour", "+5 crédits offerts chaque jour à 20h"].map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-muted-foreground">
                    <Check className="mt-0.5 size-4 shrink-0 text-success" />
                    {f}
                  </li>
                ))}
              </ul>
              <Link to={user ? "/recherche" : "/auth"} search={user ? undefined : { mode: "signup" }} className="mt-7">
                <Button variant="surface" size="lg" className="w-full">
                  {user ? "Ouvrir la recherche" : "Créer un compte gratuit"}
                </Button>
              </Link>
            </div>

            {CREDIT_PACKS.map((p) => (
              <div
                key={p.id}
                className={
                  "panel relative flex flex-col p-7 " +
                  (p.highlight ? "border-primary/60 glow-ring" : "")
                }
              >
                {p.highlight && (
                  <span className="absolute -top-3 left-7 inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
                    <Sparkles className="size-3" /> {p.badge ?? "Populaire"}
                  </span>
                )}
                <h2 className="text-lg font-semibold">{p.name}</h2>
                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="text-4xl font-bold tracking-tight">{formatEur(p.priceEur)}</span>
                  <span className="text-sm text-muted-foreground">
                    ({formatPricePerCredit(p.priceEur, p.credits)}/cr)
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between font-mono text-sm text-primary-glow">
                  <span>{p.credits} crédits</span>
                  <span className="inline-flex items-center gap-1 text-xs text-warning">
                    <Zap className="size-3" /> -10% en LTC
                  </span>
                </div>

                <ul className="mt-6 flex-1 space-y-3 text-sm">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-muted-foreground">
                      <Check className="mt-0.5 size-4 shrink-0 text-success" />
                      {f}
                    </li>
                  ))}
                </ul>

                <Button
                  type="button"
                  variant={p.highlight ? "hero" : "surface"}
                  size="lg"
                  className="mt-7 w-full"
                  onClick={() => openCheckout(p)}
                >
                  Acheter {p.credits} crédits
                </Button>
              </div>
            ))}
          </div>

          {user && (myOrders.data?.length ?? 0) > 0 && (
            <div className="panel mt-12 overflow-hidden">
              <div className="border-b border-border/60 px-5 py-3.5 text-sm font-semibold">Mes commandes récentes</div>
              <div className="divide-y divide-border/50">
                {(myOrders.data ?? []).slice(0, 5).map((o) => (
                  <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs">
                    <span className="font-mono">
                      {o.pack_name} (+{o.credits} cr) · {formatEur(Number(o.amount_eur))} · {o.method}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono ${
                        o.status === "approved"
                          ? "bg-success/15 text-success"
                          : o.status === "rejected"
                            ? "bg-destructive/15 text-destructive"
                            : "bg-warning/15 text-warning"
                      }`}
                    >
                      {o.status === "approved" ? "Validée" : o.status === "rejected" ? "Refusée" : "En attente"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {selectedPack && (
        <CheckoutModal pack={selectedPack} userLabel={userLabel} onClose={() => setSelectedPack(null)} />
      )}

      <SiteFooter />
    </div>
  );
}
