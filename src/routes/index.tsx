import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  FileJson,
  Fingerprint,
  Lock,
  Scale,
  Search,
  ServerCog,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap,
} from "lucide-react";
import orb from "@/assets/orb.png";
import { Button } from "@/components/ui/button";
import { SiteFooter, SiteHeader } from "@/components/site/SiteHeader";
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

const STATS = [
  { value: "19Md", label: "Entrées indexées" },
  { value: "2,4k", label: "Sources connectées" },
  { value: "<2s", label: "Temps moyen de dossier" },
  { value: "99,9%", label: "Disponibilité" },
];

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



function LandingPage() {
  return (
    <div className="relative min-h-screen">
      <SiteHeader />

      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 grid-backdrop" />
        <div className="pointer-events-none absolute left-1/2 top-40 -z-0 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-primary/25 blur-[140px]" />

        <div className="relative mx-auto max-w-6xl px-5 pb-24 pt-16 text-center sm:pt-24">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/70 px-3 py-1 text-xs text-muted-foreground backdrop-blur">
            <span className="size-1.5 rounded-full bg-success animate-pulse-dot" />
            Base mise à jour il y a 4 minutes
          </div>

          <h1 className="mx-auto mt-6 max-w-3xl text-balance text-5xl font-bold leading-[1.05] tracking-tight sm:text-6xl md:text-7xl">
            Le moteur OSINT
            <br />
            <span className="text-brand-gradient">tout-en-un</span>
          </h1>

          <p className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground">
            Identité, téléphone, email, ULP, Discord ID, IP, plaques — LookupDB agrège les meilleures
            sources publiques et privées en un dossier unique.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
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
          </div>

          {/* ORB */}
          <div className="relative mx-auto mt-16 flex h-[380px] max-w-lg items-center justify-center sm:h-[460px]">
            <div className="absolute inset-0 rounded-full bg-primary/20 blur-3xl glow-soft" />
            <img
              src={orb}
              alt="Sphère de recherche OSINT LookupDB"
              width={520}
              height={520}
              className="relative z-10 animate-orb select-none"
              draggable={false}
            />
          </div>

          {/* STATS */}
          <div className="relative -mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {STATS.map((s) => (
              <div
                key={s.label}
                className="panel px-4 py-5 text-left"
              >
                <div className="text-2xl font-bold tracking-tight sm:text-3xl">{s.value}</div>
                <div className="mt-1 text-xs uppercase tracking-wider text-muted-foreground">
                  {s.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SEARCH TYPES */}
      <section className="border-t border-border/60 bg-surface/30 py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-widest text-primary">Types de recherche</div>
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
                <div
                  key={t.id}
                  className="panel group relative overflow-hidden p-5 transition-colors hover:border-primary/50"
                >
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

      {/* FEATURES */}
      <section className="py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mb-10 max-w-2xl">
            <div className="text-xs uppercase tracking-widest text-primary">Plateforme</div>
            <h2 className="mt-2 text-3xl font-bold sm:text-4xl">Pensée pour les investigateurs</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="panel p-6">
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
            <div className="text-xs uppercase tracking-widest text-primary">Méthodologie</div>
            <h2 className="mt-2 text-3xl font-bold sm:text-4xl">De la requête au dossier</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {WORKFLOW.map((w) => {
              const Icon = w.icon;
              return (
                <div key={w.step} className="panel relative overflow-hidden p-6">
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

      {/* COMPLIANCE */}
      <section className="py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mb-10 max-w-2xl">
            <div className="text-xs uppercase tracking-widest text-primary">Conformité</div>
            <h2 className="mt-2 text-3xl font-bold sm:text-4xl">Un cadre d'usage maîtrisé</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {COMPLIANCE.map((c) => {
              const Icon = c.icon;
              return (
                <div key={c.title} className="panel p-6">
                  <Icon className="mb-4 size-5 text-primary-glow" />
                  <h3 className="text-base font-semibold">{c.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{c.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-border/60 bg-surface/30 py-20">
        <div className="mx-auto max-w-4xl px-5">
          <div className="mb-10">
            <div className="text-xs uppercase tracking-widest text-primary">FAQ</div>
            <h2 className="mt-2 text-3xl font-bold sm:text-4xl">Questions fréquentes</h2>
          </div>
          <div className="grid gap-3">
            {FAQ.map((f) => (
              <details key={f.q} className="panel group p-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer items-center justify-between gap-4 text-base font-semibold">
                  {f.q}
                  <CheckCircle2 className="size-4 shrink-0 text-primary-glow transition-transform group-open:rotate-90" />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>


      {/* CTA */}
      <section className="pb-24">
        <div className="mx-auto max-w-4xl px-5">
          <div className="panel relative overflow-hidden px-8 py-14 text-center">
            <div className="pointer-events-none absolute inset-0 opacity-40 grid-backdrop" />
            <Sparkles className="mx-auto mb-4 size-8 text-primary-glow" />
            <h2 className="text-3xl font-bold sm:text-4xl">25 crédits offerts à l'inscription</h2>
            <p className="mx-auto mt-3 max-w-md text-muted-foreground">
              Testez toutes les catégories de recherche sans engagement. Aucune carte requise.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link to="/auth" search={{ mode: "signup" }}>
                <Button variant="hero" size="lg">
                  Créer un compte <ArrowRight />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
