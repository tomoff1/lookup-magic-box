import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Radio, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteFooter, SiteHeader, DISCORD_URL, DiscordIcon } from "@/components/site/SiteHeader";
import brandLogo from "@/assets/lookupdb-logo.png.asset.json";

const description = "LookupDB prépare son retour. Retrouvez les annonces officielles sur notre serveur Discord et accédez à votre compte.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "LookupDB — Le retour arrive bientôt" },
      { name: "description", content: description },
      { property: "og:title", content: "LookupDB — Le retour arrive bientôt" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: brandLogo.url },
      { name: "twitter:image", content: brandLogo.url },
    ],
  }),
  component: LandingPage,
});

function LandingPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5">
        <section className="comeback-intro relative border-b border-border py-12 text-center sm:py-16">
          <div className="flex items-center justify-center gap-2 font-mono text-[11px] text-muted-foreground">
            <Radio className="size-3.5 text-warning" />
            <span>ANNONCE OFFICIELLE</span>
            <span className="text-border">/</span>
            <span>LOOKUPDB</span>
          </div>
          <img src={brandLogo.url} alt="" width={64} height={64} className="mx-auto mt-7 size-16 object-contain grayscale sm:size-20" />
          <h1 className="mt-4 font-mono text-5xl font-bold leading-tight sm:text-7xl">LookupDB<span className="text-warning">.</span></h1>
          <div className="mx-auto mt-6 h-px w-12 bg-border" />
          <h2 className="mt-6 text-2xl font-semibold leading-tight sm:text-4xl">Le retour arrive bientôt<span className="text-warning">.</span></h2>
          <p className="mx-auto mt-4 max-w-md text-sm leading-7 text-muted-foreground">
            Un nouveau chapitre se prépare.<br />
            Les prochaines annonces seront publiées sur notre serveur Discord officiel.
          </p>
          <div className="mt-7 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <Button asChild variant="hero" size="lg">
              <a href={DISCORD_URL} target="_blank" rel="noreferrer noopener"><DiscordIcon className="size-4" /> Rejoindre le Discord <ArrowUpRight className="size-4" /></a>
            </Button>
            <Button asChild variant="surface" size="lg">
              <Link to="/auth" search={{ mode: "login" }}>Mon compte <ArrowRight className="size-4" /></Link>
            </Button>
          </div>
          <p className="mt-5 font-mono text-[11px] text-muted-foreground">Aucune date de retour annoncée pour le moment.</p>
        </section>

        <section className="py-8 sm:py-10" aria-labelledby="news-title">
          <div className="mb-5 flex items-center justify-between gap-4">
            <h2 id="news-title" className="font-mono text-xs font-semibold uppercase">Dernières annonces</h2>
            <span className="font-mono text-[10px] text-muted-foreground">01 ANNONCE</span>
          </div>
          <div className="border-y border-border">
            <div className="hidden grid-cols-[110px_1fr_160px] gap-5 bg-surface px-4 py-3 font-mono text-[10px] uppercase text-muted-foreground sm:grid">
              <span>Statut</span><span>Annonce</span><span className="text-right">Canal officiel</span>
            </div>
            <a href={DISCORD_URL} target="_blank" rel="noreferrer noopener" className="group grid items-center gap-3 px-4 py-5 transition-colors hover:bg-surface sm:grid-cols-[110px_1fr_160px] sm:gap-5">
              <span className="flex items-center gap-2 font-mono text-[11px] text-warning"><span className="size-1.5 rounded-full bg-warning" /> À VENIR</span>
              <div><h3 className="text-sm font-semibold">Le retour de LookupDB</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Suivez les nouvelles et restez en contact avec la communauté.</p></div>
              <span className="flex items-center gap-2 text-xs text-muted-foreground group-hover:text-foreground sm:justify-end">Discord <ArrowUpRight className="size-3.5" /></span>
            </a>
          </div>
        </section>

        <section className="grid gap-7 border-t border-border py-8 sm:grid-cols-2 sm:gap-14">
          <div><h2 className="font-mono text-xs font-semibold uppercase">Votre espace</h2><p className="mt-3 text-sm leading-6 text-muted-foreground">Votre compte et vos dossiers restent accessibles.</p>
            <Button asChild variant="link" className="mt-2 h-auto px-0"><Link to="/compte">Accéder à mon espace <ArrowRight className="size-3.5" /></Link></Button>
          </div>
          <div><h2 className="flex items-center gap-2 font-mono text-xs font-semibold uppercase"><ShieldCheck className="size-3.5" /> Cadre d’usage</h2><p className="mt-3 text-sm leading-6 text-muted-foreground">Usage légal uniquement. Aucune publication de données personnelles ni de contenu de harcèlement.</p></div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
