import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteFooter, SiteHeader } from "@/components/site/SiteHeader";
import brandLogo from "@/assets/lookupdb-logo.png.asset.json";
import { getSiteOrigin } from "@/lib/site-origin.functions";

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

const PLANS = [
  {
    name: "Découverte",
    price: "0 €",
    period: "à vie",
    credits: "25 crédits offerts",
    features: ["Tous les types de recherche", "25 recherches / jour", "Historique 7 jours"],
    highlight: false,
  },
  {
    name: "Starter",
    price: "2,99 €",
    period: "/ mois",
    credits: "100 crédits / mois",
    features: ["Toutes les sources actives", "100 recherches / jour", "Historique 30 jours", "Export JSON"],
    highlight: false,
  },
  {
    name: "Pro",
    price: "7,99 €",
    period: "/ mois",
    credits: "400 crédits / mois",
    features: [
      "Toutes les sources actives",
      "400 recherches / jour",
      "Historique illimité",
      "Export JSON & CSV",
      "Support prioritaire",
    ],
    highlight: true,
  },
  {
    name: "Analyste",
    price: "19,99 €",
    period: "/ mois",
    credits: "1 500 crédits / mois",
    features: [
      "Toutes les sources actives",
      "1 500 recherches / jour",
      "Recherches en lot",
      "Export JSON & CSV",
      "Support prioritaire",
    ],
    highlight: false,
  },
  {
    name: "Agence",
    price: "49 €",
    period: "/ mois",
    credits: "10 000 crédits / mois",
    features: [
      "Accès API complet",
      "Quota journalier étendu",
      "Comptes multi-utilisateurs",
      "Recherches en lot",
      "Account manager dédié",
    ],
    highlight: false,
  },
];


function PricingPage() {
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
              Une recherche = un crédit. Les crédits non consommés sont reportés le mois suivant.
            </p>
          </div>

          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PLANS.map((p) => (
              <div
                key={p.name}
                className={
                  "panel relative flex flex-col p-7 " +
                  (p.highlight ? "border-primary/60 glow-ring" : "")
                }
              >
                {p.highlight && (
                  <span className="absolute -top-3 left-7 inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
                    <Sparkles className="size-3" /> Populaire
                  </span>
                )}
                <h2 className="text-lg font-semibold">{p.name}</h2>
                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="text-4xl font-bold tracking-tight">{p.price}</span>
                  <span className="text-sm text-muted-foreground">{p.period}</span>
                </div>
                <div className="mt-2 font-mono text-sm text-primary-glow">{p.credits}</div>

                <ul className="mt-6 flex-1 space-y-3 text-sm">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-muted-foreground">
                      <Check className="mt-0.5 size-4 shrink-0 text-success" />
                      {f}
                    </li>
                  ))}
                </ul>

                <Link to="/auth" search={{ mode: "signup" }} className="mt-7">
                  <Button variant={p.highlight ? "hero" : "surface"} size="lg" className="w-full">
                    Commencer
                  </Button>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
