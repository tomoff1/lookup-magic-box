import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Gift, Search, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteFooter, SiteHeader, DISCORD_URL, DiscordIcon } from "@/components/site/SiteHeader";
import { useAccountSession } from "@/components/site/AccountSessionBoundary";
import { getSiteOrigin } from "@/lib/site-origin.functions";
import brandLogo from "@/assets/lookupdb-logo.png.asset.json";

const description =
  "Guide rapide LookupDB en 3 étapes : lancer une recherche, récupérer 5 crédits Discord offerts et gagner des crédits avec le parrainage.";

export const Route = createFileRoute("/guide")({
  loader: () => getSiteOrigin(),
  head: ({ loaderData }) => {
    const SITE = loaderData ?? "https://lookupdb.org";
    const ogImage = `${SITE}${brandLogo.url}`;
    return {
      meta: [
        { title: "Guide rapide en 3 étapes — LookupDB" },
        { name: "description", content: description },
        { property: "og:title", content: "Guide rapide en 3 étapes — LookupDB" },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: SITE + "/guide" },
        { property: "og:image", content: ogImage },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:image", content: ogImage },
      ],
      links: [{ rel: "canonical", href: SITE + "/guide" }],
    };
  },
  component: GuidePage,
});

function GuidePage() {
  const { user } = useAccountSession();

  const steps = [
    {
      num: "01",
      icon: Search,
      title: "Lancer votre première recherche",
      summary: "25 crédits gratuits par jour + 5 bonus à 20h, sans carte bancaire.",
      points: [
        "Créez un compte par pseudo, e-mail ou Google et ouvrez la console de recherche.",
        "Choisissez un module (Discord, Roblox, Steam, Snapchat, Email, Téléphone, IP, IBAN, VIN ou Recherche ALL).",
        "Sauvegardez vos résultats dans vos dossiers privés ou exportez-les en TXT, CSV ou JSON.",
      ],
      cta: user ? (
        <Button asChild variant="hero" size="sm">
          <Link to="/recherche">
            Ouvrir la recherche <ArrowRight className="size-3.5" />
          </Link>
        </Button>
      ) : (
        <Button asChild variant="hero" size="sm">
          <Link to="/auth" search={{ mode: "signup" }}>
            Créer un compte gratuit <ArrowRight className="size-3.5" />
          </Link>
        </Button>
      ),
    },
    {
      num: "02",
      icon: Gift,
      title: "Prendre vos 5 crédits Discord offerts",
      summary: "Une récompense unique créditée automatiquement après vérification.",
      points: [
        "Allez dans Mon compte → onglet Discord & Telegram, puis cliquez sur Relier Discord.",
        "Rejoignez le serveur officiel LookupDB (et le serveur de secours si besoin).",
        "Cliquez sur Vérifier mon adhésion : +5 crédits sont ajoutés immédiatement à votre solde.",
      ],
      cta: (
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="surface" size="sm">
            <Link to="/compte">
              Relier mon Discord <ArrowRight className="size-3.5" />
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <a href={DISCORD_URL} target="_blank" rel="noreferrer noopener">
              <DiscordIcon className="size-3.5" /> Serveur officiel <ArrowUpRight className="size-3.5" />
            </a>
          </Button>
        </div>
      ),
    },
    {
      num: "03",
      icon: Share2,
      title: "Parrainer et gagner des crédits",
      summary: "+15 crédits pour vous et +10 crédits pour chaque ami inscrit.",
      points: [
        "Ouvrez Mon compte et copiez votre lien de parrainage personnel en un clic.",
        "Partagez-le à vos contacts ou sur vos groupes : l'inscription via votre lien crédite automatiquement les deux comptes.",
        "Suivez vos filleuls et vos crédits gagnés directement depuis votre espace membre.",
      ],
      cta: (
        <Button asChild variant="surface" size="sm">
          <Link to="/compte">
            Copier mon lien de parrainage <ArrowRight className="size-3.5" />
          </Link>
        </Button>
      ),
    },
  ];

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-5 py-14">
        <div className="max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-widest text-success">Démarrage rapide</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-5xl">
            Bien démarrer sur LookupDB en 3 étapes
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Tout ce qu'il faut pour lancer vos premières vérifications, débloquer vos 5 crédits Discord et cumuler des crédits avec le parrainage.
          </p>
        </div>

        <div className="mt-10 space-y-5">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <section key={step.num} className="panel p-6 sm:p-7">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex size-10 items-center justify-center rounded-lg border border-border bg-surface font-mono text-sm font-bold text-success">
                      {step.num}
                    </span>
                    <div>
                      <h2 className="text-lg font-semibold sm:text-xl">{step.title}</h2>
                      <p className="text-xs text-muted-foreground sm:text-sm">{step.summary}</p>
                    </div>
                  </div>
                  <Icon className="hidden size-5 text-muted-foreground sm:block" />
                </div>
                <ul className="mt-5 space-y-2.5 text-sm text-muted-foreground">
                  {step.points.map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <span className="mt-1 font-mono text-xs text-success">▸</span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-6">{step.cta}</div>
              </section>
            );
          })}
        </div>

        <div className="panel mt-10 flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold">Besoin de plus de volume ou d'une clé API ?</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Les packs sans expiration commencent à 2 €, avec accès API dès le pack Pro.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="surface" size="sm">
              <Link to="/tarifs">Voir les packs</Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to="/faq">Questions fréquentes</Link>
            </Button>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}