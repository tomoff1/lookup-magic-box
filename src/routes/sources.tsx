import { createFileRoute } from "@tanstack/react-router";
import { Database, Radar } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site/SiteHeader";
import brandLogo from "@/assets/lookupdb-logo.png.asset.json";
import { getSiteOrigin } from "@/lib/site-origin.functions";

const CATALOG: Record<string, string[]> = {
  Identité: ["Registre civil FR", "Cadastre FR", "INSEE Sirene", "Registres officiels UE"],
  Téléphone: ["Annuaire téléphonique FR", "Truecaller reverse", "HLR lookup"],
  "Email & Leaks": ["ULP Combolists", "BreachDB", "HIBP", "Snusbase", "LeakCheck"],
  OSINT: ["Discord Registry", "Telegram", "Twitter/X", "Instagram", "GitHub", "IPinfo", "Shodan", "Steam"],
};

export const Route = createFileRoute("/sources")({
  loader: () => getSiteOrigin(),
  head: ({ loaderData }) => {
    const SITE = loaderData ?? "https://lookupdb.org";
    const ogImage = `${SITE}${brandLogo.url}`;
    return {
    meta: [
      { title: "Sources — LookupDB" },
      {
        name: "description",
        content:
          "Catalogue des sources LookupDB : registres publics, télécom, combolists ULP, breach databases et APIs OSINT.",
      },
      { property: "og:title", content: "Sources — LookupDB" },
      {
        property: "og:description",
        content: "Registres publics, télécom, ULP, breach databases et APIs OSINT indexés en continu.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:url", content: SITE + "/sources" },
      { property: "og:image", content: ogImage },
      { name: "twitter:image", content: ogImage },
    ],
    links: [{ rel: "canonical", href: SITE + "/sources" }],
    };
  },
  component: SourcesPage,
});

function SourcesPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <section className="relative overflow-hidden py-20">
        <div className="pointer-events-none absolute inset-0 grid-backdrop" />
        <div className="relative mx-auto max-w-6xl px-5">
          <div className="max-w-2xl">
            <div className="text-xs uppercase tracking-widest text-primary">Catalogue</div>
            <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">
              Sources connectées en continu
            </h1>
            <p className="mt-4 text-muted-foreground">
              LookupDB agrège des sources publiques, semi-publiques et des jeux de données de fuites
              indexés en interne. Chaque source dispose d'un score de fiabilité et d'une fenêtre de
              fraîcheur.
            </p>
          </div>

          <div className="mt-12 grid gap-4 md:grid-cols-2">
            {Object.entries(CATALOG).map(([cat, items]) => (
              <div key={cat} className="panel p-6">
                <div className="mb-4 flex items-center gap-2.5">
                  <span className="grid size-9 place-items-center rounded-lg bg-primary/15 text-primary-glow ring-1 ring-primary/30">
                    {cat === "OSINT" ? <Radar className="size-4.5" /> : <Database className="size-4.5" />}
                  </span>
                  <h2 className="text-lg font-semibold">{cat}</h2>
                </div>
                <ul className="grid grid-cols-2 gap-2 font-mono text-xs text-muted-foreground">
                  {items.map((s) => (
                    <li key={s} className="rounded-md border border-border bg-surface/60 px-2.5 py-1.5">
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}
