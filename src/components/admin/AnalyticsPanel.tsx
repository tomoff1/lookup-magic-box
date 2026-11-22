import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Activity, ArrowDownRight, ArrowUpRight, BarChart3, Crown, Gauge, Loader2, PlugZap, Sparkles, Users2 } from "lucide-react";
import { getAdminAnalytics } from "@/lib/admin.functions";
import { SEARCH_TYPES } from "@/lib/search-types";

const MODULE_LABEL = new Map<string, string>(SEARCH_TYPES.map((t) => [t.id, t.label]));

function Kpi({
  icon: Icon,
  label,
  value,
  hint,
  trend,
}: {
  icon: typeof Activity;
  label: string;
  value: string | number;
  hint?: string;
  trend?: number;
}) {
  return (
    <div className="panel border-border/50 bg-surface/40 p-5">
      <div className="flex items-start justify-between">
        <Icon className="size-5 text-primary-glow" />
        {typeof trend === "number" && (
          <span
            className={
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold " +
              (trend >= 0 ? "bg-primary/10 text-primary-glow" : "bg-destructive/10 text-destructive")
            }
          >
            {trend >= 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
            {Math.abs(trend)}%
          </span>
        )}
      </div>
      <div className="mt-4 text-2xl font-bold tracking-tight">{value}</div>
      <div className="mt-0.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80">{label}</div>
      {hint && <div className="mt-1 text-[11px] text-muted-foreground">{hint}</div>}
    </div>
  );
}

export function AnalyticsPanel() {
  const fn = useServerFn(getAdminAnalytics);
  const q = useQuery({ queryKey: ["admin-analytics"], queryFn: () => fn({}), retry: false });

  if (q.isLoading) {
    return (
      <div className="panel mt-4 flex items-center justify-center gap-2 p-16 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Calcul des métriques…
      </div>
    );
  }
  if (q.isError || !q.data) {
    return <div className="panel mt-4 p-8 text-sm text-destructive">Impossible de charger les statistiques.</div>;
  }

  const d = q.data;
  const max = Math.max(1, ...d.days.map((x) => x.count));
  const maxType = Math.max(1, ...d.topTypes.map((t) => t.count));
  const totalTypeSearches = Math.max(1, d.topTypes.reduce((sum, t) => sum + t.count, 0));

  return (
    <div className="mt-4 space-y-4">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi icon={Activity} label="Requêtes aujourd'hui" value={d.today} hint={`${d.last7} sur 7 jours`} trend={d.growth} />
        <Kpi icon={Gauge} label="Taux de réussite" value={`${d.successRate}%`} hint={`${d.zeroResults} recherches vides`} />
        <Kpi icon={Users2} label="Nouveaux comptes (7 j)" value={d.newUsers7} hint={`${d.admins} administrateur(s)`} />
        <Kpi
          icon={PlugZap}
          label="Passerelles actives"
          value={`${d.connectors.active}/${d.connectors.total}`}
          hint={d.connectors.degraded ? `${d.connectors.degraded} en anomalie` : "Toutes nominales"}
        />
      </div>

      <div className="panel border-border/50 p-6">
        <div className="mb-5 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
          <Sparkles className="size-3.5 text-primary-glow" /> Volume de recherches — 30 jours
        </div>
        <div className="flex h-40 items-end gap-[3px]">
          {d.days.map((day) => (
            <div key={day.day} className="group relative flex-1">
              <div
                className="w-full rounded-t bg-gradient-to-t from-primary/30 to-primary-glow/80 transition-all group-hover:from-primary/60"
                style={{ height: `${Math.max(2, (day.count / max) * 150)}px` }}
              />
              <div className="pointer-events-none absolute -top-8 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded border border-border/60 bg-surface px-2 py-1 font-mono text-[10px] group-hover:block">
                {day.day.slice(5)} · {day.count}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel border-border/50 p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
              <BarChart3 className="size-3.5 text-primary-glow" /> Graphique des recherches par module
            </div>
            <span className="font-mono text-[11px] text-muted-foreground">{d.topTypes.length} modules</span>
          </div>
          {d.topTypes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune donnée.</p>
          ) : (
            <>
              <div className="mb-5 flex h-36 items-end gap-2 border-b border-border/50 pb-3">
                {d.topTypes.slice(0, 10).map((t) => {
                  const pct = Math.round((t.count / totalTypeSearches) * 100);
                  const label = MODULE_LABEL.get(t.type) ?? t.type;
                  return (
                    <div key={`bar-${t.type}`} className="group relative flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                      <div className="pointer-events-none absolute -top-7 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded border border-border/70 bg-surface px-2 py-0.5 font-mono text-[10px] group-hover:block">
                        {label} · {t.count} ({pct}%)
                      </div>
                      <div
                        className="w-full max-w-8 rounded-t bg-gradient-to-t from-primary/40 to-primary-glow transition-all group-hover:opacity-90"
                        style={{ height: `${Math.max(8, (t.count / maxType) * 100)}%` }}
                      />
                      <span className="w-full truncate text-center font-mono text-[9px] text-muted-foreground">
                        {t.type.slice(0, 6)}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="space-y-2.5">
                {d.topTypes.slice(0, 8).map((t) => {
                  const pct = Math.round((t.count / totalTypeSearches) * 100);
                  const label = MODULE_LABEL.get(t.type) ?? t.type;
                  return (
                    <div key={t.type}>
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="font-semibold">{label}</span>
                        <span className="font-mono text-muted-foreground">
                          {t.count} <span className="text-[10px] opacity-75">({pct}%)</span>
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-surface-lighter">
                        <div className="h-full rounded-full bg-primary-glow" style={{ width: `${(t.count / maxType) * 100}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className="panel border-border/50 p-6">
          <div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
            <Crown className="size-3.5 text-primary-glow" /> Utilisateurs les plus actifs
          </div>
          <div className="divide-y divide-border/40">
            {d.topUsers.map((u, i) => (
              <div key={u.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="w-4 font-mono text-[11px] text-muted-foreground">{i + 1}</span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{u.name}</div>
                    <div className="truncate font-mono text-[10px] text-muted-foreground/70">{u.email}</div>
                  </div>
                </div>
                <span className="shrink-0 font-mono text-xs text-primary-glow">{u.count}</span>
              </div>
            ))}
            {d.topUsers.length === 0 && <p className="text-sm text-muted-foreground">Aucune donnée.</p>}
          </div>
        </div>
      </div>

      <div className="panel border-border/50 p-6">
        <div className="mb-4 text-xs font-bold uppercase tracking-widest text-muted-foreground">
          Répartition des offres · {d.creditsInCirculation.toLocaleString("fr-FR")} crédits en circulation
        </div>
        <div className="flex flex-wrap gap-2">
          {Object.entries(d.planCounts).map(([plan, count]) => (
            <span
              key={plan}
              className="rounded-full border border-border/50 bg-surface/50 px-3 py-1.5 text-xs font-semibold capitalize"
            >
              {plan} · <span className="text-primary-glow">{count}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
