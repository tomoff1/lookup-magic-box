import { getSiteOrigin } from "@/lib/site-origin.functions";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Award, Crown, Flame, Search, Shield, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteFooter, SiteHeader } from "@/components/site/SiteHeader";
import { getPublicLeaderboard } from "@/lib/community.functions";
import { getUserLevel } from "@/lib/loyalty";

export const Route = createFileRoute("/classement")({
  loader: async () => { const [board, site] = await Promise.all([getPublicLeaderboard(), getSiteOrigin()]); return { ...board, site }; },
  head: ({ loaderData }) => ({
    meta: [
      { property: "og:url", content: (loaderData?.site ?? "https://lookupdb.org") + "/classement" },
      { title: "Classement hebdomadaire — LookupDB" },
      {
        name: "description",
        content: "Découvrez les analystes les plus actifs de la semaine sur LookupDB. Classement public anonyme par pseudo uniquement.",
      },
      { property: "og:title", content: "Classement hebdomadaire — LookupDB" },
      { property: "og:description", content: "Top chercheurs de la semaine sur LookupDB (pseudo uniquement)." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: (loaderData?.site ?? "https://lookupdb.org") + "/classement" }],
  }),
  component: LeaderboardPage,
});

function LeaderboardPage() {
  const { entries } = Route.useLoaderData();
  const podium = entries.slice(0, 3);

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="relative">
        <div className="pointer-events-none absolute inset-0 grid-backdrop" />
        <section className="relative mx-auto max-w-5xl px-5 py-14">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="section-label">Communauté · 7 derniers jours</div>
              <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
                Classement des chercheurs
              </h1>
              <p className="mt-2 max-w-xl text-sm text-muted-foreground">
                Top 20 des membres les plus actifs cette semaine. Seul le pseudo public et le niveau sont affichés — aucune donnée privée n'est visible.
              </p>
            </div>
            <Link to="/recherche">
              <Button variant="hero" size="sm">
                <Search className="size-4" /> Lancer une recherche
              </Button>
            </Link>
          </div>

          {entries.length === 0 ? (
            <div className="panel mt-10 p-12 text-center text-sm text-muted-foreground">
              Aucune recherche enregistrée cette semaine pour le moment. Lance la première pour prendre la tête du classement !
            </div>
          ) : (
            <>
              <div className="mt-8 grid gap-4 sm:grid-cols-3">
                {podium.map((entry, idx) => {
                  const level = getUserLevel(entry.total_searches);
                  const medalTone =
                    idx === 0
                      ? "border-warning/50 bg-warning/5 text-warning"
                      : idx === 1
                        ? "border-primary/40 bg-primary/5 text-primary-glow"
                        : "border-border bg-surface/60 text-foreground";
                  return (
                    <article key={`${entry.rank}-${entry.handle}`} className={`panel lift p-5 ${idx === 0 ? "border-warning/40" : ""}`}>
                      <div className="flex items-center justify-between">
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-xs font-semibold ${medalTone}`}>
                          {idx === 0 ? <Crown className="size-3.5" /> : <Trophy className="size-3.5" />}
                          #{entry.rank}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-surface px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                          <Award className="size-3 text-primary-glow" /> {level.name}
                        </span>
                      </div>
                      <h2 className="mt-4 truncate text-lg font-bold">{entry.handle}</h2>
                      <div className="mt-3 flex items-baseline justify-between border-t border-border/60 pt-3">
                        <div>
                          <span className="font-mono text-2xl font-bold text-primary-glow">
                            {entry.weekly_searches}
                          </span>
                          <span className="ml-1.5 text-xs text-muted-foreground">recherches / 7 j</span>
                        </div>
                        {entry.best_streak >= 2 && (
                          <span className="inline-flex items-center gap-1 font-mono text-xs text-warning">
                            <Flame className="size-3.5" /> {entry.best_streak} j
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="panel mt-6 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border/70 text-[11px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="px-5 py-3">Rang</th>
                      <th className="px-5 py-3">Analyste</th>
                      <th className="px-5 py-3">Niveau</th>
                      <th className="px-5 py-3 text-right">7 jours</th>
                      <th className="hidden px-5 py-3 text-right sm:table-cell">Total</th>
                      <th className="hidden px-5 py-3 text-right md:table-cell">Meilleure série</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {entries.map((entry) => {
                      const level = getUserLevel(entry.total_searches);
                      return (
                        <tr key={`${entry.rank}-${entry.handle}`} className="transition-colors hover:bg-surface/60">
                          <td className="px-5 py-3.5 font-mono text-xs font-semibold text-muted-foreground">
                            #{entry.rank}
                          </td>
                          <td className="px-5 py-3.5 font-medium">{entry.handle}</td>
                          <td className="px-5 py-3.5">
                            <span className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-surface/60 px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                              Niv. {level.tier} · {level.name}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono font-semibold text-primary-glow">
                            {entry.weekly_searches}
                          </td>
                          <td className="hidden px-5 py-3.5 text-right font-mono text-muted-foreground sm:table-cell">
                            {entry.total_searches}
                          </td>
                          <td className="hidden px-5 py-3.5 text-right font-mono text-xs text-muted-foreground md:table-cell">
                            {entry.best_streak > 0 ? `${entry.best_streak} j` : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          <p className="mt-6 flex items-center gap-2 text-xs text-muted-foreground">
            <Shield className="size-3.5 shrink-0 text-primary-glow" />
            Confidentialité garantie : les requêtes, adresses e-mail et historiques personnels restent strictement privés.
          </p>
        </section>
      </div>
      <SiteFooter />
    </div>
  );
}