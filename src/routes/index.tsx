import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  CreditCard,
  Database,
  KeyRound,
  Search,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteFooter, SiteHeader, DISCORD_URL, DiscordIcon } from "@/components/site/SiteHeader";
import { MemberReviewsSection } from "@/components/reviews/MemberReviewsSection";
import { useQuery } from "@tanstack/react-query";
import { getModuleStatus } from "@/lib/module-status.functions";
import { useOnlineCount } from "@/hooks/useOnlineCount";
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
    <div className="min-h-screen">
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden border-b border-border/70 py-16 sm:py-24">
          <div className="pointer-events-none absolute inset-0 grid-backdrop" />
          <div className="relative mx-auto max-w-6xl px-5">
            <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
              <div className="text-center lg:text-left">
                <LiveBadge />
                <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-6xl">
                  Moteur OSINT rapide, complet et structuré
                </h1>
                <p className="mt-5 max-w-2xl text-base text-muted-foreground sm:text-lg lg:mx-0">
                  Interrogez plus de 25 modules publics en un clic : Discord, Roblox, Steam, Snapchat, IBAN, VIN, Email, Téléphone et IP. 25 crédits offerts chaque jour + 5 bonus à 20h.
                </p>
                <div className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
                  <Button asChild variant="hero" size="lg">
                    <Link to="/recherche">
                      <Search className="size-4" /> Lancer une recherche <ArrowRight className="size-4" />
                    </Link>
                  </Button>
                  <Button asChild variant="surface" size="lg">
                    <Link to="/tarifs">
                      <CreditCard className="size-4 text-success" /> Voir les packs & API
                    </Link>
                  </Button>
                  <Button asChild variant="ghost" size="lg">
                    <a href={DISCORD_URL} target="_blank" rel="noreferrer noopener">
                      <DiscordIcon className="size-4" /> Discord <ArrowUpRight className="size-3.5" />
                    </a>
                  </Button>
                </div>
              </div>

              <div className="panel overflow-hidden border-border/80">
                <div className="flex items-center justify-between border-b border-border/70 bg-surface/70 px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-2 text-foreground">
                    <Terminal className="size-3.5 text-success" /> lookupdb://console
                  </span>
                  <LiveModulesSummary />
                </div>
                <div className="space-y-3 p-5 font-mono text-xs">
                  <div className="rounded-lg border border-border/70 bg-background/80 px-3.5 py-2.5 text-muted-foreground">
                    <span className="text-success">$</span> query --module=<span className="text-foreground">all</span> --target=<span className="text-foreground">discord_id / email / ip</span>
                  </div>
                  <LiveModulesList />
                  <div className="flex items-center justify-between border-t border-border/60 pt-3 text-[11px] text-muted-foreground">
                    <span>Web + Bot Telegram + API</span>
                    <Link to="/statut" className="text-foreground hover:underline">
                      Statut en direct →
                    </Link>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { value: "25+", label: "Modules OSINT actifs" },
                { value: "25 / jour", label: "Crédits gratuits" },
                { value: "+5 à 20h", label: "Bonus quotidien" },
                { value: "Web & Bot", label: "Site, Telegram & API" },
              ].map((kpi) => (
                <div key={kpi.label} className="panel px-4 py-4 text-left">
                  <div className="font-mono text-xl font-bold text-foreground sm:text-2xl">{kpi.value}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{kpi.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <ModuleTicker />

        <section className="mx-auto max-w-6xl px-5 py-14" aria-labelledby="modules-title">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-success">Plateforme complète</p>
              <h2 id="modules-title" className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                Tout ce dont vous avez besoin pour vos vérifications
              </h2>
            </div>
            <Button asChild variant="link" className="px-0 text-xs">
              <Link to="/statut">
                Voir le statut des modules en direct <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Database,
                title: "Multi-sources OSINT",
                desc: "Discord, Roblox, Steam, Twitch, Snapchat, IBAN, VIN, Email, IP et Recherche ALL.",
              },
              {
                icon: Bot,
                title: "Bot Telegram intégré",
                desc: "Lancez vos recherches directement depuis @Lookupdb1obot en français ou en anglais.",
              },
              {
                icon: KeyRound,
                title: "Accès & Sécurité",
                desc: "Inscription rapide par pseudo, e-mail ou Google, avec double authentification 2FA.",
              },
              {
                icon: Sparkles,
                title: "Dossiers & Export",
                desc: "Sauvegardez vos résultats dans votre espace privé et exportez-les en JSON ou CSV.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="panel lift p-6">
                  <div className="inline-flex size-10 items-center justify-center rounded-lg border border-border bg-surface text-foreground">
                    <Icon className="size-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="border-y border-border/70 bg-surface/35 py-14" aria-labelledby="credits-title">
          <div className="mx-auto max-w-6xl px-5">
            <div className="panel flex flex-col items-start justify-between gap-6 p-7 sm:flex-row sm:items-center sm:p-9">
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-widest text-warning">
                  <Zap className="size-3.5" /> Crédits sans expiration
                </div>
                <h2 id="credits-title" className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                  Packs crédits & accès API selon votre volume
                </h2>
                <p className="mt-2.5 text-sm text-muted-foreground">
                  Packs dès 2,00 € (sans API) jusqu’à 5 000 crédits avec <strong className="text-foreground">clé API incluse dès le pack Pro</strong>. Paiement par <strong className="text-foreground">Litecoin (-10 %)</strong> ou <strong className="text-foreground">PayPal</strong>.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button asChild variant="hero" size="lg">
                  <Link to="/tarifs">
                    <CreditCard className="size-4" /> Voir les packs <ArrowRight className="size-4" />
                  </Link>
                </Button>
                <Button asChild variant="surface" size="lg">
                  <Link to="/auth" search={{ mode: "signup" }}>
                    Créer un compte
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-14" aria-labelledby="api-title">
          <div className="grid items-center gap-8 lg:grid-cols-2">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-success">Pour les développeurs</p>
              <h2 id="api-title" className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Une API claire, avec des limites que tu vois</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Branche LookupDB sur ton bot ou ton outil. Tu paies 1 crédit par recherche lancée, jamais pour une erreur.
              </p>
              <ul className="mt-5 space-y-2 text-sm text-muted-foreground">
                {[
                  "Solde et appels des 7 derniers jours consultables à tout moment",
                  "Limite par minute, types autorisés et adresses IP réglés clé par clé",
                  "Erreurs avec un code précis et un identifiant de requête",
                  "Résultats paginés, regroupés par base d'origine",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /> <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button asChild variant="hero">
                  <Link to="/docs">
                    <KeyRound className="size-4" /> Documentation de l'API
                  </Link>
                </Button>
                <Button asChild variant="surface">
                  <Link to="/docs" hash="tester">Vérifier ma clé</Link>
                </Button>
              </div>
            </div>
            <div className="panel overflow-hidden">
              <div className="border-b border-border/70 bg-surface/70 px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
                GET /api/public/v1/search
              </div>
              <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-muted-foreground">{`curl -H "Authorization: Bearer ldb_..." \\
  "https://lookupdb.org/api/public/v1/search?type=email&query=..."

{
  "success": true,
  "total": 34, "has_more": false,
  "credits_left": 249,
  "sources": { "ok": 1, "failed": 0 },
  "results": [ { "dataset": "...", "data": { } } ]
}`}</pre>
            </div>
          </div>
        </section>

        <MemberReviewsSection limit={6} />

        <section className="mx-auto grid max-w-6xl gap-6 px-5 py-12 sm:grid-cols-2">
          <div className="panel p-6">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Dernière annonce
            </h2>
            <h3 className="mt-3 text-base font-semibold">LookupDB est ouvert — Inscription par pseudo réactivée</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Créez votre compte par pseudo, e-mail ou Google et profitez de 25 crédits quotidiens + 5 crédits bonus chaque jour à 20h.
            </p>
            <div className="mt-4 flex flex-wrap gap-4 text-xs">
              <Link to="/compte" className="inline-flex items-center gap-1 font-medium text-foreground hover:underline">
                Accéder à mon espace <ArrowRight className="size-3.5" />
              </Link>
              <Link to="/guide" className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground">
                Guide en 3 étapes <ArrowRight className="size-3.5" />
              </Link>
              <a href={DISCORD_URL} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground">
                Discord officiel <ArrowUpRight className="size-3.5" />
              </a>
            </div>
          </div>
          <div className="panel p-6">
            <h2 className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <ShieldCheck className="size-3.5 text-success" /> Cadre d’usage
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Usage strictement légal uniquement. Vos recherches et dossiers restent privés sur votre compte. Aucune publication de données personnelles ni de contenu de harcèlement.
            </p>
            <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted-foreground">
              <Link to="/faq" className="hover:text-foreground">Questions fréquentes</Link>
              <Link to="/conditions" className="hover:text-foreground">Conditions d'utilisation</Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

const liveModulesQuery = { queryKey: ["public-module-stats"], queryFn: () => getModuleStatus(), refetchInterval: 60000, staleTime: 30000 };
const STATE_LABEL = { ok: "OK", degraded: "PERTURBÉ", down: "PANNE", unknown: "INCONNU" } as const;
const STATE_TONE = { ok: "bg-success/15 text-success", degraded: "bg-warning/15 text-warning", down: "bg-destructive/15 text-destructive", unknown: "bg-muted text-muted-foreground" } as const;

function LiveModulesSummary() {
  const q = useQuery(liveModulesQuery);
  if (!q.data) return <span className="text-muted-foreground">{q.isError ? "Statut indisponible" : "Vérification…"}</span>;
  const ok = q.data.modules.filter((m) => m.state === "ok").length;
  return (
    <span className="inline-flex items-center gap-1.5 text-success">
      <CheckCircle2 className="size-3" /> {ok}/{q.data.modules.length} en ligne
    </span>
  );
}

function LiveModulesList() {
  const q = useQuery(liveModulesQuery);
  if (q.isError) return <p className="rounded-md border border-border/50 bg-surface/40 px-3 py-2 text-muted-foreground">Statut des modules indisponible pour le moment.</p>;
  if (!q.data) {
    return (
      <div className="space-y-2" aria-hidden>
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-9 animate-pulse rounded-md border border-border/50 bg-surface/40" />)}
      </div>
    );
  }
  const rows = q.data.modules.slice(0, 5);
  return (
    <div className="space-y-2">
      {rows.map((row) => (
        <div key={row.category} className="flex items-center justify-between gap-3 rounded-md border border-border/50 bg-surface/40 px-3 py-2">
          <span className="min-w-0 truncate capitalize text-foreground">{row.category}</span>
          <span className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] ${STATE_TONE[row.state]}`}>{STATE_LABEL[row.state]}</span>
        </div>
      ))}
      {q.data.modules.length > rows.length && (
        <p className="text-[11px] text-muted-foreground">+ {q.data.modules.length - rows.length} autres modules suivis en direct</p>
      )}
    </div>
  );
}

function LiveBadge() {
  const online = useOnlineCount();
  return (
    <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-success/35 bg-success/10 px-3.5 py-1.5 font-mono text-xs text-success">
      <span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-success/70" /><span className="relative inline-flex size-2 rounded-full bg-success" /></span>
      {Math.max(online, 1)} personne{Math.max(online, 1) > 1 ? "s" : ""} en ligne maintenant
    </div>
  );
}

const MODULES = ["Discord", "Roblox", "Steam", "Twitch", "Snapchat", "IBAN", "VIN", "Email", "Téléphone", "IP", "Pseudo", "Recherche ALL", "Telegram bot"];

function ModuleTicker() {
  const items = [...MODULES, ...MODULES];
  return (
    <div className="relative overflow-hidden border-b border-border/70 bg-surface/40 py-3" aria-label="Modules disponibles">
      <div className="lookup-marquee flex w-max gap-8 whitespace-nowrap font-mono text-[11px] uppercase text-muted-foreground">
        {items.map((m, i) => (<span key={i}><span className="text-success">▸</span> {m}</span>))}
      </div>
    </div>
  );
}
