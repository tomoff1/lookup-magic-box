import { createFileRoute } from "@tanstack/react-router";
import { SiteFooter, SiteHeader } from "@/components/site/SiteHeader";
import { getSiteOrigin } from "@/lib/site-origin.functions";

export const Route = createFileRoute("/conditions")({
  loader: () => getSiteOrigin(),
  head: ({ loaderData }) => {
    const SITE = loaderData ?? "https://lookupdb.org";
    return {
      meta: [
        { title: "Conditions d'utilisation — LookupDB" },
        {
          name: "description",
          content: "Conditions générales d'utilisation de LookupDB : usage OSINT autorisé, comptes, crédits, paiements et confidentialité.",
        },
        { property: "og:title", content: "Conditions d'utilisation — LookupDB" },
        { property: "og:description", content: "Règles d'utilisation de la plateforme OSINT LookupDB." },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        { property: "og:url", content: SITE + "/conditions" },
      ],
      links: [{ rel: "canonical", href: SITE + "/conditions" }],
    };
  },
  component: TermsPage,
});

const SECTIONS = [
  {
    title: "1. Objet du service",
    body: "LookupDB est un moteur de recherche OSINT permettant d'interroger des sources publiques et des services tiers connectés. L'utilisation de la plateforme implique l'acceptation pleine et entière des présentes conditions.",
  },
  {
    title: "2. Usage licite uniquement",
    body: "Tu t'engages à utiliser LookupDB uniquement dans un cadre légal (cybersécurité défensive, vérification de ta propre exposition, recherche autorisée). Tout harcèlement, doxing, usurpation d'identité ou usage illégal entraîne la suspension immédiate du compte.",
  },
  {
    title: "3. Comptes et sécurité",
    body: "Chaque utilisateur est responsable de la confidentialité de ses identifiants et de l'activation éventuelle de la double vérification (2FA). L'abus de multi-comptes ou de parrainage frauduleux peut entraîner l'annulation des crédits et la suspension.",
  },
  {
    title: "4. Crédits et paiements",
    body: "Les crédits achetés sont ajoutés après vérification du paiement (Litecoin, PayPal ou carte). En raison de la nature numérique du service, les crédits déjà livrés ou consommés ne sont pas remboursables, sauf erreur technique avérée.",
  },
  {
    title: "5. Disponibilité des modules",
    body: "Certains modules dépendent de fournisseurs externes. LookupDB s'efforce de maintenir la meilleure disponibilité possible, visible en temps réel sur la page Statut, sans garantie de disponibilité ininterrompue.",
  },
  {
    title: "6. Confidentialité",
    body: "Ton historique de recherche et tes dossiers sauvegardés restent privés et associés uniquement à ton compte. Pour toute demande de suppression de compte, contacte l'équipe sur le Discord officiel LookupDB.",
  },
];

function TermsPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-5 py-16">
        <div className="text-xs uppercase tracking-widest text-primary">Légal</div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Conditions d'utilisation</h1>
        <p className="mt-3 text-sm text-muted-foreground">Dernière mise à jour : novembre 2026.</p>

        <div className="mt-10 space-y-6">
          {SECTIONS.map((s) => (
            <section key={s.title} className="panel p-5">
              <h2 className="text-base font-semibold text-foreground">{s.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
            </section>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}