import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteFooter, SiteHeader, DISCORD_URL, DiscordIcon } from "@/components/site/SiteHeader";
import { useOnlineCount } from "@/hooks/useOnlineCount";
import { useEffect, useState } from "react";
import brandLogo from "@/assets/lookupdb-logo.png.asset.json";
import { getSiteOrigin } from "@/lib/site-origin.functions";

const description = "LookupDB : moteur de recherche OSINT en français. Discord, Roblox, Steam, Snapchat, IBAN, VIN et plus — 25 recherches gratuites par jour, site web et bot Telegram.";

export const Route = createFileRoute("/")({
  loader: () => getSiteOrigin(),
  head: ({ loaderData }) => {
    const SITE = loaderData ?? "https://lookupdb.org";
    const ogImage = `${SITE}${brandLogo.url}`;
    return {
    meta: [
      { title: "LookupDB — Recherche OSINT gratuite : Discord, Roblox, Steam & plus" },
      { name: "description", content: description },
      { property: "og:title", content: "LookupDB — Recherche OSINT gratuite, 25 crédits par jour" },
      { property: "og:url", content: SITE + "/" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: ogImage },
      { name: "twitter:image", content: ogImage },
      { name: "twitter:title", content: "LookupDB — Recherche OSINT gratuite" },
      { name: "twitter:description", content: description },
    ],
    links: [{ rel: "canonical", href: SITE + "/" }],
    scripts: [
      { type: "application/ld+json", children: JSON.stringify({ "@context": "https://schema.org", "@graph": [
        { "@type": "Organization", name: "LookupDB", url: SITE, logo: ogImage, sameAs: ["https://discord.gg/lookupdb", "https://t.me/Lookupdb1obot"] },
        { "@type": "WebSite", name: "LookupDB", url: SITE, inLanguage: "fr" },
      ] }) },
    ],
    };
  },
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
          <LiveBadge />
          <h2 className="mt-4 text-lg font-bold text-success sm:text-xl"><TypeLine text="LookupDB est de retour." /></h2>
          <p className="mx-auto mt-3 max-w-lg text-xs leading-6 text-muted-foreground">Le site est ouvert. Connectez-vous et lancez vos recherches dès maintenant.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Button asChild size="sm"><Link to="/recherche">Lancer une recherche <ArrowRight className="size-3.5" /></Link></Button>
            <Button asChild size="sm" variant="surface"><a href={DISCORD_URL} target="_blank" rel="noreferrer noopener"><DiscordIcon className="size-3.5" /> Rejoindre le Discord <ArrowUpRight className="size-3" /></a></Button>
          </div>
        </section>

        <ModuleTicker />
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
              <span className="flex items-center gap-2 font-mono text-[11px] text-success"><span className="size-1.5 rounded-full bg-success" /> EN LIGNE</span>
              <div><h3 className="text-sm font-semibold">LookupDB est ouvert</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Nouveaux modules de recherche : Discord, Roblox, Steam, Twitch, IBAN, VIN et plus.</p></div>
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

function LiveBadge() {
  const online = useOnlineCount();
  return (
    <div className="mx-auto mt-6 inline-flex items-center gap-2 border border-success/40 bg-success/10 px-3 py-1 text-[11px] text-success">
      <span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-success/70" /><span className="relative inline-flex size-2 rounded-full bg-success" /></span>
      {Math.max(online, 1)} personne{Math.max(online, 1) > 1 ? "s" : ""} en ligne maintenant
    </div>
  );
}

function TypeLine({ text }: { text: string }) {
  const [n, setN] = useState(text.length);
  useEffect(() => {
    setN(0);
    const id = setInterval(() => setN((v) => (v >= text.length ? (clearInterval(id), v) : v + 1)), 55);
    return () => clearInterval(id);
  }, [text]);
  return <>{text.slice(0, n)}<span className="animate-pulse">▌</span></>;
}

const MODULES = ["Discord", "Roblox", "Steam", "Twitch", "Snapchat", "IBAN", "VIN", "Email", "Téléphone", "IP", "Pseudo", "Recherche ALL", "Telegram bot"];

function ModuleTicker() {
  const items = [...MODULES, ...MODULES];
  return (
    <div className="relative overflow-hidden border-b border-border py-3" aria-label="Modules disponibles">
      <div className="lookup-marquee flex w-max gap-8 whitespace-nowrap text-[11px] uppercase text-muted-foreground">
        {items.map((m, i) => (<span key={i}><span className="text-success">▸</span> {m}</span>))}
      </div>
    </div>
  );
}
