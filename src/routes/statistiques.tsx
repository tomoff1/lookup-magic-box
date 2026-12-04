import { getSiteOrigin } from "@/lib/site-origin.functions";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Activity, ArrowUpRight, Search, Users } from "lucide-react";
import { getPlatformStats } from "@/lib/member-tools.functions";
import { getModuleStatus } from "@/lib/module-status.functions";
import { SiteHeader, SiteFooter } from "@/components/site/SiteHeader";
import { Button } from "@/components/ui/button";
const statsOptions = queryOptions({ queryKey: ["public-platform-stats"], queryFn: () => getPlatformStats(), refetchInterval: 30000, staleTime: 10000 });
const moduleOptions = queryOptions({ queryKey: ["public-module-stats"], queryFn: () => getModuleStatus(), refetchInterval: 60000 });
export const Route = createFileRoute("/statistiques")({
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(statsOptions), context.queryClient.ensureQueryData(moduleOptions), getSiteOrigin()]),
  head: ({ loaderData }) => ({
    meta: [
      { property: "og:url", content: (loaderData?.[2] ?? "https://lookupdb.org") + "/statistiques" },{ title: "Statistiques en direct — LookupDB" }, { name: "description", content: "Comptes actifs, recherches du jour et disponibilité des modules LookupDB, sans données personnelles." }, { property: "og:title", content: "LookupDB — Statistiques en direct" }, { property: "og:description", content: "L’activité réelle de LookupDB, en chiffres anonymes." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }],
    links: [{ rel: "canonical", href: (loaderData?.[2] ?? "https://lookupdb.org") + "/statistiques" }],
  }),
  component: StatisticsPage,
});
function StatisticsPage() {
  const { data } = useSuspenseQuery(statsOptions), { data: modules } = useSuspenseQuery(moduleOptions);
  const online = modules.modules.filter(m => m.state === "ok").length;
  return <div className="min-h-screen"><SiteHeader /><main className="mx-auto max-w-6xl px-5 py-12"><div className="flex flex-wrap items-end justify-between gap-5 border-b border-border pb-8"><div><p className="mb-3 flex items-center gap-2 text-xs text-success"><span className="size-2 animate-pulse rounded-full bg-success" />ACTIVITÉ EN DIRECT</p><h1 className="text-3xl font-bold">Statistiques LookupDB</h1><p className="mt-3 text-sm text-muted-foreground">Chiffres agrégés · aucune recherche ni identité personnelle affichée.</p></div><Button variant="surface" asChild><Link to="/statut">Statut des modules<ArrowUpRight className="size-4" /></Link></Button></div><div className="grid grid-cols-1 gap-4 py-8 sm:grid-cols-2 lg:grid-cols-4">{[{ label: "Comptes non suspendus", value: data.members, icon: Users }, { label: "Recherches aujourd’hui", value: data.searches_today, icon: Search }, { label: "Recherches au total", value: data.searches_total, icon: Activity }, { label: "Modules opérationnels", value: `${online} / ${modules.modules.length}`, icon: Activity }].map(s => <article key={s.label} className="rounded-lg border border-border bg-card p-5"><s.icon className="size-5 text-success" /><p className="my-4 break-words font-mono text-3xl font-semibold">{typeof s.value === "number" ? s.value.toLocaleString("fr-FR") : s.value}</p><h2 className="text-xs text-muted-foreground">{s.label}</h2></article>)}</div><div className="flex flex-wrap justify-between gap-4 border-t border-border py-5 text-xs text-muted-foreground"><time>Actualisé à {new Date(data.generatedAt).toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris" })} (Paris)</time><p>Journée de recherche : heure de Paris</p></div></main><SiteFooter /></div>;
}