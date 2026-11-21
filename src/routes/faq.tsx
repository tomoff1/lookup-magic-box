import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteFooter, SiteHeader } from "@/components/site/SiteHeader";
import { getSiteOrigin } from "@/lib/site-origin.functions";

export const Route = createFileRoute("/faq")({
  loader: () => getSiteOrigin(),
  head: ({ loaderData }) => {
    const SITE = loaderData ?? "https://lookupdb.org";
    return {
      meta: [
        { title: "FAQ — LookupDB" },
        {
          name: "description",
          content: "Réponses aux questions fréquentes sur LookupDB : crédits, bonus quotidien, paiements, parrainage et sécurité 2FA.",
        },
        { property: "og:title", content: "FAQ — LookupDB" },
        { property: "og:description", content: "Questions fréquentes sur les crédits, paiements et modules OSINT de LookupDB." },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        { property: "og:url", content: SITE + "/faq" },
      ],
      links: [{ rel: "canonical", href: SITE + "/faq" }],
    };
  },
  component: FaqPage,
});

const ITEMS = [
  {
    q: "Comment fonctionnent les crédits ?",
    a: "Chaque recherche coûte 1 crédit. Chaque compte gratuit reçoit 25 crédits par jour, plus 5 crédits bonus offerts automatiquement chaque jour à 20h (heure de Paris). Les packs de crédits achetés n'expirent jamais.",
  },
  {
    q: "Quels moyens de paiement sont acceptés ?",
    a: "Tu peux acheter des packs de crédits par Litecoin (-10% de réduction automatique), par PayPal ou par carte bancaire. Après paiement, indique la note obligatoire et valide ta commande pour que l'équipe ajoute tes crédits rapidement.",
  },
  {
    q: "Comment fonctionne le parrainage ?",
    a: "Dans Mon compte → Parrainage & 2FA, copie ton lien personnel. Quand un ami crée son compte via ton lien, tu reçois +15 crédits et il reçoit +10 crédits bonus automatiquement.",
  },
  {
    q: "Comment protéger mon compte avec la 2FA ?",
    a: "Dans Mon compte → Parrainage & 2FA, active la double vérification en scannant le QR code avec Google Authenticator, Authy ou Apple Mots de passe. Un code à 6 chiffres te sera demandé à chaque connexion.",
  },
  {
    q: "Comment savoir si un module fonctionne ?",
    a: "La page Statut des modules affiche en direct l'état de chaque source (opérationnel, perturbé ou indisponible) avec l'heure de la dernière vérification.",
  },
  {
    q: "Mon historique de recherche est-il privé ?",
    a: "Oui. Ton historique et tes dossiers sauvegardés sont strictement liés à ton compte et invisibles pour les autres membres.",
  },
];

function FaqPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-5 py-16">
        <div className="text-xs uppercase tracking-widest text-primary">Aide</div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Questions fréquentes</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Tout ce qu'il faut savoir sur les crédits, les paiements, le parrainage et la sécurité sur LookupDB.
        </p>

        <div className="mt-10 divide-y divide-border/60 rounded-xl border border-border bg-card">
          {ITEMS.map((item) => (
            <details key={item.q} className="group p-5" open={item === ITEMS[0]}>
              <summary className="cursor-pointer list-none text-sm font-semibold text-foreground">
                {item.q}
              </summary>
              <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
            </details>
          ))}
        </div>

        <p className="mt-8 text-xs text-muted-foreground">
          Besoin d'aide supplémentaire ? Consulte nos{" "}
          <Link to="/conditions" className="text-primary hover:underline">
            Conditions d'utilisation
          </Link>{" "}
          ou rejoins notre Discord.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}