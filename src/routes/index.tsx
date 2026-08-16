import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  FileJson,
  Fingerprint,
  Lock,
  Plus,
  Quote,
  Scale,
  Search,
  ServerCog,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap,
} from "lucide-react";
import brandVisual from "@/assets/lookup-ip-exe-brand.png.asset.json";
import { Button } from "@/components/ui/button";
import { SiteFooter, SiteHeader, DISCORD_URL, DiscordIcon } from "@/components/site/SiteHeader";
import { DiscordSection } from "@/components/site/DiscordPromo";
import { ConsoleDemo } from "@/components/site/ConsoleDemo";
import { LiveOpsDeck } from "@/components/site/LiveOpsDeck";
import { useOnlineCount } from "@/hooks/useOnlineCount";


import { SEARCH_TYPES } from "@/lib/search-types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "LookupDB — Moteur de recherche OSINT multi-sources" },
      {
        name: "description",
        content:
          "Interrogez identité, téléphone, email, ULP, Discord ID, IP et plaques sur des milliards d'entrées indexées. Dossiers structurés en quelques secondes.",
      },
      { property: "og:title", content: "LookupDB — Moteur OSINT" },
      {
        property: "og:description",
        content:
          "Milliards d'entrées OSINT indexées. Recherche par identité, téléphone, email, ULP, Discord, IP et plus.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LandingPage,
});


const FEATURES = [
  {
    icon: Search,
    title: "Recherche unifiée",
    body: "Une seule requête interroge simultanément identité, télécoms, leaks, réseaux sociaux et registres publics.",
  },
  {
    icon: Database,
    title: "Sources vérifiées",
    body: "Combolists, ULP, breach databases, registres officiels, APIs OSINT — cataloguées et surveillées.",
  },
  {
    icon: Zap,
    title: "Dossiers instantanés",
    body: "Résultats consolidés, dédupliqués et scorés par niveau de confiance. Export JSON en un clic.",
  },
  {
    icon: Lock,
    title: "Confidentiel",
    body: "Requêtes chiffrées bout-en-bout. Historique privé, purge à la demande, aucun tiers.",
  },
];

const WORKFLOW = [
  {
    step: "01",
    icon: Terminal,
    title: "Sélectionnez le vecteur",
    body: "Identité, ULP, Discord ID, IP, plaque… neuf vecteurs d'entrée, chacun routé vers ses sources dédiées.",
  },
  {
    step: "02",
    icon: ServerCog,
    title: "Corrélation multi-sources",
    body: "Le moteur interroge les connecteurs en parallèle, déduplique et pondère chaque champ.",
  },
  {
    step: "03",
    icon: FileJson,
    title: "Dossier exploitable",
    body: "Un rapport structuré avec score de confiance par enregistrement, exportable en JSON.",
  },
];

const COMPLIANCE = [
  {
    icon: Scale,
    title: "Cadre légal",
    body: "Chaque requête est journalisée et attribuée. L'usage est réservé aux finalités licites.",
  },
  {
    icon: ShieldCheck,
    title: "Contrôle d'accès",
    body: "Rôles séparés, quotas par compte, suspension immédiate en cas d'abus détecté.",
  },
  {
    icon: Fingerprint,
    title: "Traçabilité",
    body: "Historique complet côté utilisateur et côté administration, consultable à tout moment.",
  },
];

const FAQ = [
  {
    q: "Quelles sources sont interrogées ?",
    a: "Registres publics, annuaires télécoms, bases de fuites (ULP, combolists), APIs OSINT réseaux sociaux et renseignement réseau. Le catalogue complet est visible sur la page Sources.",
  },
  {
    q: "Comment fonctionnent les crédits ?",
    a: "Une requête consomme un crédit, quel que soit le nombre de sources interrogées. Les crédits ne sont pas décomptés si aucun connecteur ne répond.",
  },
  {
    q: "Puis-je brancher mes propres API ?",
    a: "Oui. Chaque source du catalogue est un connecteur : on ajoute votre clé API côté serveur et la source devient interrogeable depuis la console.",
  },
  {
    q: "Mes recherches sont-elles visibles par d'autres ?",
    a: "Non. Votre historique est strictement privé ; seule l'administration dispose d'un journal d'audit agrégé pour la conformité.",
  },
];



const TRUST = [
  "Cabinets d'investigation",
  "Services conformité",
  "Recouvrement de créances",
  "Cyber threat intel",
  "Journalisme d'enquête",
  "Assurance & fraude",
  "Due diligence",
  "Sûreté d'entreprise",
];

const TESTIMONIALS = [
  {
    quote:
      "On a remplacé cinq abonnements par une seule console. Le dossier consolidé nous fait gagner une heure par dossier.",
    author: "M. Renaud",
    role: "Directeur d'agence d'enquête",
  },
  {
    quote:
      "La traçabilité par requête était notre condition d'entrée. Le journal d'audit répond exactement à nos obligations.",
    author: "S. Berthier",
    role: "Responsable conformité",
  },
  {
    quote:
      "Brancher nos propres clés API en quelques minutes, sans développeur : c'est ce qui a fait la différence.",
    author: "K. Almeida",
    role: "Analyste CTI",
  },
];

const USE_CASES = [
  {
    tag: "Enquête",
    title: "Retrouver une personne",
    body: "Croisez état civil, téléphonie, adresses et alias en une requête. Le dossier remonte les liens entre identités.",
    bullets: ["Identité + téléphone + adresse", "Alias & pseudos corrélés", "Historique daté"],
  },
  {
    tag: "Cyber",
    title: "Évaluer une exposition",
    body: "Vérifiez la présence d'un email ou d'un domaine dans les fuites ULP et combolists indexées.",
    bullets: ["Fuites ULP & combolists", "Score de fraîcheur", "Export JSON"],
  },
  {
    tag: "Fraude",
    title: "Vérifier un contact",
    body: "Confirmez la cohérence entre un numéro, un email, une IP et un compte avant d'engager une relation.",
    bullets: ["Réputation IP", "Opérateur & portabilité", "Faisceau d'indices"],
  },
  {
    tag: "Conformité",
    title: "Documenter un dossier",
    body: "Chaque requête est journalisée, attribuée et exportable pour constituer une piste d'audit défendable.",
    bullets: ["Journal d'audit", "Attribution nominative", "Rapport exportable"],
  },
];

const COMPARISON = [
  { feature: "Sources interrogées en une requête", us: "9 vecteurs, N connecteurs", them: "1 outil = 1 source" },
  { feature: "Vos propres clés API", us: "Branchées en 2 minutes", them: "Développement requis" },
  { feature: "Dossier consolidé & dédupliqué", us: "Automatique", them: "Copier-coller manuel" },
  { feature: "Score de confiance", us: "Par enregistrement", them: "Absent" },
  { feature: "Journal d'audit", us: "Intégré", them: "À reconstituer" },
  { feature: "Coût", us: "1 crédit / requête", them: "Abonnements cumulés" },
];

const SECURITY = [
  { title: "Clés côté serveur", body: "Vos clés API sont stockées chiffrées et ne transitent jamais par le navigateur." },
  { title: "Isolation par compte", body: "RLS stricte : chaque utilisateur ne voit que ses propres requêtes et son historique." },
  { title: "Quotas & anti-abus", body: "Crédits, limitation de débit et suspension immédiate en cas d'usage anormal." },
  { title: "Journalisation intégrale", body: "Type de requête, horodatage, volume de résultats et coût, conservés pour audit." },
];

const CONNECTORS = [
  "Registres publics",
  "Annuaires télécoms",
  "Bases ULP",
  "Combolists",
  "Réputation IP",
  "Discord API",
  "Réseaux sociaux",
  "Immatriculations",
  "Géocodage",
  "Vos API privées",
];


function LandingPage() {
  const online = useOnlineCount();

  return (
    <div className="relative min-h-screen">
      <SiteHeader />

      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 grid-backdrop" />
        <div className="pointer-events-none absolute left-1/2 top-40 -z-0 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-primary/25 blur-[140px]" />

        <div className="relative mx-auto max-w-6xl px-5 pb-20 pt-14 sm:pt-20">
          <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_1fr]">
            <div className="text-center lg:text-left">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 font-mono text-xs text-foreground backdrop-blur">
                <span className="size-1.5 rounded-full bg-success animate-pulse-dot" />
                <span className="font-semibold tabular-nums">{Math.max(online, 1)}</span>
                <span className="text-muted-foreground">analyste{online > 1 ? "s" : ""} en ligne · moteur actif</span>
              </div>


              <h1 className="mt-6 text-balance text-5xl font-bold leading-[1.03] tracking-tight sm:text-6xl lg:text-[4.25rem]">
                Le moteur OSINT
                <br />
                <span className="text-brand-gradient">tout-en-un</span>
              </h1>

              <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground lg:mx-0">
                Identité, téléphone, email, ULP, Discord ID, IP, plaques — LookupDB agrège vos
                sources publiques, privées et vos propres API en un dossier unique, scoré et
                exportable.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
                <Link to="/recherche">
                  <Button variant="hero" size="lg">
                    Onglet Recherche <ArrowRight />
                  </Button>
                </Link>
                <Link to="/tarifs">
                  <Button variant="surface" size="lg">
                    Voir les tarifs
                  </Button>
                </Link>
                <a href={DISCORD_URL} target="_blank" rel="noreferrer noopener">
                  <Button variant="surface" size="lg">
                    <DiscordIcon className="size-4" /> Discord
                  </Button>
                </a>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-mono text-xs text-muted-foreground lg:justify-start">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="size-3.5 text-success" /> 25 crédits offerts
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="size-3.5 text-success" /> sans carte bancaire
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="size-3.5 text-success" /> historique privé
                </span>
              </div>
            </div>

            {/* CONSOLE + BRAND VISUAL */}
            <div className="relative">
              <div className="pointer-events-none absolute -inset-10 rounded-full bg-primary/15 blur-3xl" />
              <div className="relative z-10">
                <ConsoleDemo />
              </div>
              <img
                src={brandVisual.url}
                alt="Identité visuelle LookupDB"
                width={852}
                height={1847}
                loading="lazy"
                className="pointer-events-none absolute -bottom-28 right-0 z-0 hidden h-96 w-auto select-none object-contain opacity-25 mix-blend-screen lg:block"
                draggable={false}
              />
            </div>
          </div>

          {/* LIVE COMMAND CENTER */}
          <div className="relative mt-14">
            <LiveOpsDeck />
          </div>

        </div>
      </section>

      {/* NOUVEAUTÉS V2 */}
      <section className="relative border-y border-border/60 bg-surface/20 py-14">
        <div className="pointer-events-none absolute inset-0 aurora opacity-60" />
        <div className="relative mx-auto max-w-6xl px-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.18em] text-primary-glow">
                Nouveau · v2
              </span>
              <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
                L'espace analyste
              </h2>
              <p className="mt-2 max-w-xl text-muted-foreground">
                Historique complet, dossiers sauvegardés, exports et statistiques — tout votre
                travail d'investigation reste au même endroit.
              </p>
            </div>
            <Link to="/compte">
              <Button variant="surface" size="lg">
                Ouvrir mon espace <ArrowRight />
              </Button>
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                title: "Historique relançable",
                desc: "Chaque recherche est rejouable en un clic, filtrable par module et par date.",
              },
              {
                title: "Dossiers sauvegardés",
                desc: "Archivez un résultat complet et retrouvez-le intact plus tard.",
              },
              {
                title: "Exports CSV & JSON",
                desc: "Sortez vos dossiers dans le format attendu par vos outils d'analyse.",
              },
              {
                title: "Connexion protégée",
                desc: "Blocage temporaire après tentatives échouées et mots de passe vérifiés.",
              },
            ].map((f) => (
              <div
                key={f.title}
                className="rounded-xl border border-border/70 bg-card/60 p-5 backdrop-blur transition-colors hover:border-primary/40"
              >
                <h3 className="text-sm font-semibold text-foreground">{f.title}</h3>
                <div className="my-3 divider-glow" />
                <p className="text-sm leading-relaxed text-muted-foreground">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>


      {/* TRUST MARQUEE */}
      <section className="border-y border-border/60 bg-surface/20 py-6">
        <p className="mb-4 text-center font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
          Utilisé par des équipes en
        </p>
        <div className="marquee-mask overflow-hidden">
          <div className="flex w-max animate-marquee gap-10 pr-10">
            {[...TRUST, ...TRUST].map((t, i) => (
              <span
                key={`${t}-${i}`}
                className="whitespace-nowrap text-sm font-semibold text-muted-foreground/70"
              >
                {t}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* SEARCH TYPES */}
      <section className="bg-surface/30 py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="section-label">Types de recherche</div>
              <h2 className="mt-2 text-3xl font-bold sm:text-4xl">Neuf pistes d'investigation</h2>
            </div>
            <p className="max-w-md text-sm text-muted-foreground">
              Chaque type croise les sources spécialisées et retourne un dossier structuré avec score
              de confiance.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-3">
            {SEARCH_TYPES.map((t) => {
              const Icon = t.icon;
              return (
                <div key={t.id} className="panel lift group relative overflow-hidden p-5">
                  <div className="mb-3 inline-flex size-10 items-center justify-center rounded-lg bg-primary/15 text-primary-glow ring-1 ring-primary/30">
                    <Icon className="size-5" />
                  </div>
                  <div className="text-base font-semibold">{t.label}</div>
                  <div className="mt-1 font-mono text-xs text-muted-foreground">{t.hint}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>


      {/* CONNECTORS */}
      <section className="border-t border-border/60 py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:items-center">
            <div>
              <div className="section-label">Connecteurs</div>
              <h2 className="mt-2 text-3xl font-bold sm:text-4xl">Branchez vos propres API</h2>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                Vous avez un lien et une clé ? Collez-les dans l'espace admin, choisissez la
                catégorie et l'emplacement de la clé (paramètre, en-tête ou Bearer), testez en un
                clic. La source devient interrogeable immédiatement depuis la console.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                {CONNECTORS.map((c) => (
                  <span
                    key={c}
                    className="rounded-full border border-border bg-surface/70 px-3 py-1 text-xs text-muted-foreground"
                  >
                    {c}
                  </span>
                ))}
              </div>
            </div>
            <div className="panel hairline-top overflow-hidden p-0">
              <div className="flex items-center gap-2 border-b border-border/60 px-4 py-2.5">
                <span className="size-2.5 rounded-full bg-destructive/70" />
                <span className="size-2.5 rounded-full bg-warning/70" />
                <span className="size-2.5 rounded-full bg-success/70" />
                <span className="ml-2 font-mono text-[11px] text-muted-foreground">
                  connector.config
                </span>
              </div>
              <pre className="overflow-x-auto px-4 py-4 font-mono text-[11px] leading-relaxed text-muted-foreground sm:text-xs">
{`{
  "name": "Ma source ULP",
  "category": "ulp",
  "method": "GET",
  "url": "https://api.exemple.io/search?q={query}",
  "key_location": "header",
  "key_param": "X-API-Key",
  "results_path": "data.results"
}`}
              </pre>
              <div className="border-t border-border/60 px-4 py-3 font-mono text-[11px] text-success">
                ✓ test réussi — 34 enregistrements en 412 ms
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES */}

      <section className="py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mb-10 max-w-2xl">
            <div className="section-label">Plateforme</div>
            <h2 className="mt-2 text-3xl font-bold sm:text-4xl">Pensée pour les investigateurs</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="panel lift hairline-top relative p-6">
                  <div className="mb-4 inline-flex size-11 items-center justify-center rounded-lg bg-primary/15 text-primary-glow ring-1 ring-primary/30">
                    <Icon className="size-5" />
                  </div>
                  <h3 className="text-lg font-semibold">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* WORKFLOW */}
      <section className="border-y border-border/60 bg-surface/30 py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mb-10 max-w-2xl">
            <div className="section-label">Méthodologie</div>
            <h2 className="mt-2 text-3xl font-bold sm:text-4xl">De la requête au dossier</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {WORKFLOW.map((w) => {
              const Icon = w.icon;
              return (
                <div key={w.step} className="panel lift relative overflow-hidden p-6">
                  <div className="absolute right-4 top-3 font-mono text-4xl font-bold text-primary/15">
                    {w.step}
                  </div>
                  <div className="mb-4 inline-flex size-11 items-center justify-center rounded-lg bg-primary/15 text-primary-glow ring-1 ring-primary/30">
                    <Icon className="size-5" />
                  </div>
                  <h3 className="text-lg font-semibold">{w.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{w.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mb-10 max-w-2xl">
            <div className="section-label">Terrain</div>
            <h2 className="mt-2 text-3xl font-bold sm:text-4xl">Ce qu'en disent les équipes</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {TESTIMONIALS.map((t) => (
              <figure key={t.author} className="panel lift relative flex h-full flex-col p-6">
                <Quote className="mb-4 size-6 text-primary/40" />
                <blockquote className="flex-1 text-sm leading-relaxed text-foreground/90">
                  « {t.quote} »
                </blockquote>
                <figcaption className="mt-5 border-t border-border/60 pt-4">
                  <div className="text-sm font-semibold">{t.author}</div>
                  <div className="font-mono text-xs text-muted-foreground">{t.role}</div>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* USE CASES */}
      <section className="border-t border-border/60 py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mb-10 max-w-2xl">
            <div className="section-label">Cas d'usage</div>
            <h2 className="mt-2 text-3xl font-bold sm:text-4xl">Ce que vous en faites concrètement</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {USE_CASES.map((u) => (
              <div key={u.title} className="panel lift hairline-top relative p-6">
                <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-primary-glow">
                  {u.tag}
                </span>
                <h3 className="mt-2 text-lg font-semibold">{u.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{u.body}</p>
                <ul className="mt-4 space-y-1.5">
                  {u.bullets.map((b) => (
                    <li key={b} className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
                      <CheckCircle2 className="size-3.5 shrink-0 text-success" /> {b}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* COMPARISON */}
      <section className="border-t border-border/60 bg-surface/30 py-20">
        <div className="mx-auto max-w-5xl px-5">
          <div className="mb-10 max-w-2xl">
            <div className="section-label">Comparatif</div>
            <h2 className="mt-2 text-3xl font-bold sm:text-4xl">Une console plutôt que dix onglets</h2>
          </div>
          <div className="panel overflow-hidden p-0">
            <div className="grid grid-cols-[1.4fr_1fr_1fr] border-b border-border/60 bg-surface/50 px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground sm:px-6">
              <span>Critère</span>
              <span className="text-primary-glow">LookupDB</span>
              <span>Outils isolés</span>
            </div>
            {COMPARISON.map((c) => (
              <div
                key={c.feature}
                className="grid grid-cols-[1.4fr_1fr_1fr] items-start gap-2 border-b border-border/40 px-4 py-3.5 text-xs last:border-0 sm:px-6 sm:text-sm"
              >
                <span className="text-muted-foreground">{c.feature}</span>
                <span className="font-medium text-foreground">{c.us}</span>
                <span className="text-muted-foreground/70">{c.them}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* COMPLIANCE */}

      <section className="border-y border-border/60 bg-surface/30 py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mb-10 max-w-2xl">
            <div className="section-label">Conformité</div>
            <h2 className="mt-2 text-3xl font-bold sm:text-4xl">Un cadre d'usage maîtrisé</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {COMPLIANCE.map((c) => {
              const Icon = c.icon;
              return (
                <div key={c.title} className="panel lift p-6">
                  <Icon className="mb-4 size-5 text-primary-glow" />
                  <h3 className="text-base font-semibold">{c.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{c.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECURITY */}
      <section className="py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <div>
              <div className="section-label">Sécurité</div>
              <h2 className="mt-2 text-3xl font-bold sm:text-4xl">
                Vos clés, vos données, sous contrôle
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                L'architecture sépare strictement le navigateur du moteur : aucune clé API, aucun
                secret et aucune requête d'un autre compte n'est accessible côté client.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                {["RLS", "Clés chiffrées", "TLS 1.3", "Audit log", "2FA-ready"].map((b) => (
                  <span
                    key={b}
                    className="rounded-md border border-border bg-surface/70 px-2.5 py-1 font-mono text-[11px] text-muted-foreground"
                  >
                    {b}
                  </span>
                ))}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {SECURITY.map((s) => (
                <div key={s.title} className="panel lift p-5">
                  <ShieldCheck className="mb-3 size-5 text-primary-glow" />
                  <h3 className="text-sm font-semibold">{s.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{s.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}

      <section className="py-20">
        <div className="mx-auto max-w-4xl px-5">
          <div className="mb-10">
            <div className="section-label">FAQ</div>
            <h2 className="mt-2 text-3xl font-bold sm:text-4xl">Questions fréquentes</h2>
          </div>
          <div className="grid gap-3">
            {FAQ.map((f) => (
              <details
                key={f.q}
                className="panel group p-5 [&_summary::-webkit-details-marker]:hidden"
              >
                <summary className="flex cursor-pointer items-center justify-between gap-4 text-base font-semibold">
                  {f.q}
                  <Plus className="size-4 shrink-0 text-primary-glow transition-transform duration-300 group-open:rotate-45" />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <DiscordSection />

      {/* CTA */}
      <section className="pb-24">
        <div className="mx-auto max-w-5xl px-5">
          <div className="panel hairline-top relative overflow-hidden px-8 py-14 text-center">
            <div className="pointer-events-none absolute inset-0 opacity-40 grid-backdrop" />
            <div className="pointer-events-none absolute left-1/2 top-full h-64 w-[420px] -translate-x-1/2 -translate-y-24 rounded-full bg-primary/25 blur-[120px]" />
            <div className="relative">
              <Sparkles className="mx-auto mb-4 size-8 text-primary-glow" />
              <h2 className="text-3xl font-bold sm:text-4xl">25 crédits offerts à l'inscription</h2>
              <p className="mx-auto mt-3 max-w-md text-muted-foreground">
                Testez toutes les catégories de recherche sans engagement. Aucune carte requise.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link to="/auth" search={{ mode: "signup" }}>
                  <Button variant="hero" size="lg">
                    Créer un compte <ArrowRight />
                  </Button>
                </Link>
                <a href={DISCORD_URL} target="_blank" rel="noreferrer noopener">
                  <Button variant="surface" size="lg">
                    <DiscordIcon className="size-4" /> Rejoindre la communauté
                  </Button>
                </a>
              </div>
              <p className="mt-4 font-mono text-xs text-muted-foreground">
                Support, annonces et nouvelles sources sur discord.gg/kJEa2k2f4A — nouveau serveur officiel
              </p>
            </div>
          </div>
        </div>
      </section>


      <SiteFooter />
    </div>
  );
}
