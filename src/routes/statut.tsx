import { getSiteOrigin } from "@/lib/site-origin.functions";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { SiteFooter, SiteHeader } from "@/components/site/SiteHeader";
import { getModuleStatus } from "@/lib/module-status.functions";
import type { ModuleState } from "@/lib/module-status";

const LABELS: Record<string, string> = {
  all: "Recherche ALL", advanced: "Recherche avancée", identite: "Identité", email: "Email",
  discord: "Discord", fivem: "FiveM", ip: "Adresse IP", domain: "Domaine", adresse: "Adresse",
  iban: "IBAN", bic: "BIC", imei: "IMEI", crypto: "Crypto", github: "GitHub", intelx: "IntelX",
  medal: "Medal", snapchat: "Snapchat", phone: "Téléphone", telephone: "Téléphone",
};

const STATE: Record<ModuleState, { text: string; dot: string; badge: string }> = {
  ok: { text: "Opérationnel", dot: "bg-primary", badge: "text-primary border-primary/40" },
  degraded: { text: "Perturbé", dot: "bg-accent", badge: "text-accent-foreground border-accent" },
  down: { text: "Indisponible", dot: "bg-destructive", badge: "text-destructive border-destructive/40" },
  unknown: { text: "État inconnu", dot: "bg-muted-foreground", badge: "text-muted-foreground border-border" },
};

export const Route = createFileRoute("/statut")({
  loader: async () => { const [status, site] = await Promise.all([getModuleStatus(), getSiteOrigin()]); return { ...status, site }; },
  head: ({ loaderData }) => ({
    meta: [
      { property: "og:url", content: (loaderData?.site ?? "https://lookupdb.org") + "/statut" },
      { title: "Statut des modules — LookupDB" },
      { name: "description", content: "État en direct de chaque module de recherche LookupDB : opérationnel, perturbé ou indisponible." },
      { property: "og:title", content: "Statut des modules — LookupDB" },
      { property: "og:description", content: "Vois en direct quels modules LookupDB fonctionnent en ce moment." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: (loaderData?.site ?? "https://lookupdb.org") + "/statut" }],
  }),
  component: StatusPage,
});

function ago(iso: string | null) {
  if (!iso) return "—";
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "à l'instant";
  if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60);
  return h < 24 ? `il y a ${h} h` : `il y a ${Math.round(h / 24)} j`;
}

function StatusPage() {
  const { modules, providerAvailable } = Route.useLoaderData();
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.invalidate(), 60000);
    return () => clearInterval(t);
  }, [router]);
  const ok = modules.filter((m) => m.state === "ok").length;
  const allOk = modules.length > 0 && ok === modules.length;

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <section className="mx-auto max-w-4xl px-5 py-14">
        <div className="text-xs uppercase tracking-widest text-primary">Statut</div>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Statut des modules</h1>
        <div className="panel mt-8 flex flex-wrap items-center gap-3 p-5">
          <span className={`size-3 animate-pulse rounded-full ${allOk ? "bg-primary" : "bg-accent"}`} />
          <p className="min-w-0 flex-1 font-semibold">
            {allOk ? "Tous les modules fonctionnent" : `${ok} module${ok > 1 ? "s" : ""} sur ${modules.length} opérationnel${ok > 1 ? "s" : ""}`}
          </p>
          <span className="ml-auto font-mono text-[10px] text-muted-foreground">Actualisé chaque minute</span>
        </div>
        {!providerAvailable && <p role="status" className="mt-4 text-sm text-muted-foreground">Le service de statut ne répond pas pour le moment. Les états non confirmés restent inconnus.</p>}
        <ul className="mt-6 divide-y divide-border rounded-lg border border-border">
          {modules.map((m) => {
            const s = STATE[m.state];
            return (
              <li key={m.category} className="flex items-center gap-3 px-4 py-3">
                <span className={`size-2.5 shrink-0 rounded-full ${s.dot}`} />
                <span className="min-w-0 flex-1 break-words font-medium">{LABELS[m.category] ?? m.category}</span>
                <span className="ml-auto hidden font-mono text-[11px] text-muted-foreground sm:inline">{ago(m.lastCheck)}</span>
                <span className={`shrink-0 rounded-md border px-2 py-0.5 font-mono text-[11px] ${s.badge}`}>{s.text}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-6 text-xs text-muted-foreground">
          « Perturbé » : le module répond parfois mal. Réessaie dans quelques minutes ou préviens-nous sur Discord.
        </p>
      </section>
      <SiteFooter />
    </div>
  );
}
