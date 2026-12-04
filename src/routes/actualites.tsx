import { getSiteOrigin } from "@/lib/site-origin.functions";
import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink, Megaphone } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site/SiteHeader";
import { getPublicNewsFeed } from "@/lib/community.functions";

export const Route = createFileRoute("/actualites")({
  loader: async () => { const [feed, site] = await Promise.all([getPublicNewsFeed(), getSiteOrigin()]); return { ...feed, site }; },
  head: ({ loaderData }) => ({
    meta: [
      { property: "og:url", content: (loaderData?.site ?? "https://lookupdb.org") + "/actualites" },
      { title: "Actualités & annonces — LookupDB" },
      {
        name: "description",
        content: "Toutes les annonces officielles, mises à jour de modules et nouveautés de la plateforme LookupDB.",
      },
      { property: "og:title", content: "Actualités & annonces — LookupDB" },
      { property: "og:description", content: "Fil d'actualité officiel et mises à jour de LookupDB." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: (loaderData?.site ?? "https://lookupdb.org") + "/actualites" }],
  }),
  component: NewsFeedPage,
});

const VARIANT_STYLE: Record<string, { label: string; badge: string }> = {
  info: { label: "Info", badge: "border-primary/40 bg-primary/10 text-primary-glow" },
  success: { label: "Nouveauté", badge: "border-success/40 bg-success/10 text-success" },
  warning: { label: "Important", badge: "border-warning/40 bg-warning/10 text-warning" },
  discord: { label: "Communauté", badge: "border-primary/40 bg-primary/15 text-primary-glow" },
};

function NewsFeedPage() {
  const { items } = Route.useLoaderData();

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="relative">
        <div className="pointer-events-none absolute inset-0 grid-backdrop" />
        <section className="relative mx-auto max-w-4xl px-5 py-14">
          <div className="section-label">Journal officiel</div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
            Fil d'actualité
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Retrouvez toutes les annonces officielles, nouveaux modules et mises à jour publiés par l'équipe LookupDB.
          </p>

          {items.length === 0 ? (
            <div className="panel mt-10 p-12 text-center text-sm text-muted-foreground">
              Aucune annonce publiée pour le moment.
            </div>
          ) : (
            <div className="mt-8 space-y-4">
              {items.map((item) => {
                const style = VARIANT_STYLE[item.variant] ?? VARIANT_STYLE.info!;
                return (
                  <article
                    key={item.id}
                    className={`panel lift p-6 ${item.active ? "border-primary/50" : ""}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${style.badge}`}>
                          <Megaphone className="size-3" /> {style.label}
                        </span>
                        {item.active && (
                          <span className="rounded-full bg-success/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-success">
                            À la une
                          </span>
                        )}
                      </div>
                      <time className="font-mono text-xs text-muted-foreground">
                        {new Date(item.created_at).toLocaleDateString("fr-FR", {
                          day: "2-digit",
                          month: "long",
                          year: "numeric",
                        })}
                      </time>
                    </div>

                    <h2 className="mt-3 text-lg font-bold tracking-tight">{item.title}</h2>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                      {item.message}
                    </p>

                    {item.cta_url && (
                      <div className="mt-4">
                        <a
                          href={item.cta_url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3.5 py-1.5 text-xs font-semibold text-primary-glow transition-colors hover:bg-primary/20"
                        >
                          {item.cta_label || "En savoir plus"} <ExternalLink className="size-3.5" />
                        </a>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
      <SiteFooter />
    </div>
  );
}