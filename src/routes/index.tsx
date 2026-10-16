import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteFooter, SiteHeader, DISCORD_URL, DiscordIcon } from "@/components/site/SiteHeader";
import { ReturnCountdown } from "@/components/site/ReturnCountdown";
import brandLogo from "@/assets/lookupdb-logo.png.asset.json";

const description = "LookupDB revient le 5 novembre 2026. Compte à rebours officiel, annonces sur notre serveur Discord et accès à votre compte.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "LookupDB — Retour le 5 novembre 2026" },
      { name: "description", content: description },
      { property: "og:title", content: "LookupDB — Retour le 5 novembre 2026" },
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
    <div className="archive-home min-h-screen font-mono">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-4">
        <section className="border-b border-border pb-8 pt-8 text-center sm:pt-10">
          <h1 className="sr-only">LookupDB</h1>
          <pre aria-hidden="true" className="archive-wordmark mx-auto w-fit max-w-full select-none text-left text-foreground">{`██╗      ██████╗  ██████╗ ██╗  ██╗██╗   ██╗██████╗ ██████╗ ██████╗ 
██║     ██╔═══██╗██╔═══██╗██║ ██╔╝██║   ██║██╔══██╗██╔══██╗██╔══██╗
██║     ██║   ██║██║   ██║█████╔╝ ██║   ██║██████╔╝██║  ██║██████╔╝
██║     ██║   ██║██║   ██║██╔═██╗ ██║   ██║██╔═══╝ ██║  ██║██╔══██╗
███████╗╚██████╔╝╚██████╔╝██║  ██╗╚██████╔╝██║     ██████╔╝██████╔╝
╚══════╝ ╚═════╝  ╚═════╝ ╚═╝  ╚═╝ ╚═════╝ ╚═╝     ╚═════╝ ╚═════╝ `}</pre>
          <p className="mt-5 text-xs text-muted-foreground">[ communauté officielle · LookupDB ]</p>
          <nav aria-label="Accès rapides" className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs">
            <Button asChild variant="link" className="h-auto p-0 text-xs"><Link to="/recherche">[ Recherche ]</Link></Button>
            <Button asChild variant="link" className="h-auto p-0 text-xs"><Link to="/compte">[ Mon compte ]</Link></Button>
            <Button asChild variant="link" className="h-auto p-0 text-xs"><a href={DISCORD_URL} target="_blank" rel="noreferrer noopener">[ Discord ↗ ]</a></Button>
          </nav>
          <h2 className="mt-7 text-lg font-bold text-destructive sm:text-xl">Le retour arrive bientôt.</h2>
          <p className="mx-auto mt-3 max-w-lg text-xs leading-6 text-muted-foreground">Les annonces du retour seront publiées sur le serveur officiel.<br />Retour prévu le <span className="font-semibold text-foreground">5 novembre 2026</span>.</p>
          <ReturnCountdown />
          <Button asChild variant="link" className="mt-3 h-auto p-0 text-xs text-foreground"><a href={DISCORD_URL} target="_blank" rel="noreferrer noopener"><DiscordIcon className="size-3.5" /> Rejoindre le Discord <ArrowUpRight className="size-3" /></a></Button>
        </section>

        <section className="py-5" aria-labelledby="news-title">
          <div className="mb-3 flex items-center justify-between gap-4">
            <h2 id="news-title" className="font-mono text-xs font-semibold uppercase">Dernières annonces</h2>
            <span className="font-mono text-[10px] text-muted-foreground">01 ANNONCE</span>
          </div>
          <div className="border-y border-border">
            <div className="hidden grid-cols-[110px_1fr_160px] gap-5 bg-surface px-4 py-3 font-mono text-[10px] uppercase text-muted-foreground sm:grid">
              <span>Statut</span><span>Annonce</span><span className="text-right">Canal officiel</span>
            </div>
            <a href={DISCORD_URL} target="_blank" rel="noreferrer noopener" className="group grid items-center gap-3 px-4 py-3 transition-colors hover:bg-surface sm:grid-cols-[110px_1fr_160px] sm:gap-5">
              <span className="flex items-center gap-2 font-mono text-[11px] text-destructive"><span className="size-1.5 rounded-full bg-destructive" /> À VENIR</span>
              <div><h3 className="text-sm font-semibold">Le retour de LookupDB</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Suivez les nouvelles et restez en contact avec la communauté.</p></div>
              <span className="flex items-center gap-2 text-xs text-muted-foreground group-hover:text-foreground sm:justify-end">Discord <ArrowUpRight className="size-3.5" /></span>
            </a>
          </div>
        </section>

        <section className="grid gap-5 border-t border-border py-5 sm:grid-cols-2 sm:gap-10">
          <div><h2 className="font-mono text-xs font-semibold uppercase">Votre espace</h2><p className="mt-3 text-xs leading-6 text-muted-foreground">Votre compte et vos dossiers restent accessibles.</p>
            <Button asChild variant="link" className="mt-2 h-auto px-0"><Link to="/compte">Accéder à mon espace <ArrowRight className="size-3.5" /></Link></Button>
          </div>
          <div><h2 className="flex items-center gap-2 font-mono text-xs font-semibold uppercase"><ShieldCheck className="size-3.5" /> Cadre d’usage</h2><p className="mt-3 text-xs leading-6 text-muted-foreground">Usage légal uniquement. Aucune publication de données personnelles ni de contenu de harcèlement.</p></div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
