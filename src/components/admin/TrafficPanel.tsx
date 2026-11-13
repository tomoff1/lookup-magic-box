import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowDownRight,
  ArrowUpRight,
  Eye,
  Globe,
  Loader2,
  MonitorSmartphone,
  MousePointerClick,
  Users,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import { getTrafficStats, getLiveVisitors } from "@/lib/traffic.functions";
import { useOnlineCount } from "@/hooks/useOnlineCount";

function Kpi({
  icon: Icon,
  label,
  value,
  hint,
  trend,
  live,
}: {
  icon: typeof Eye;
  label: string;
  value: string | number;
  hint?: string;
  trend?: number;
  live?: boolean;
}) {
  return (
    <div className="panel border-border/50 bg-surface/40 p-5">
      <div className="flex items-start justify-between">
        <Icon className="size-5 text-primary-glow" />
        {live && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-success">
            <span className="size-1.5 rounded-full bg-success animate-pulse-dot" /> live
          </span>
        )}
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

export function TrafficPanel() {
  const fn = useServerFn(getTrafficStats);
  const online = useOnlineCount();
  const q = useQuery({
    queryKey: ["admin-traffic"],
    queryFn: () => fn({}),
    retry: false,
    refetchInterval: 30000,
  });

  if (q.isLoading) {
    return (
      <div className="panel mt-4 flex items-center justify-center gap-2 p-16 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Analyse de l'audience…
      </div>
    );
  }
  if (q.isError || !q.data) {
    return <div className="panel mt-4 p-8 text-sm text-destructive">Impossible de charger l'audience.</div>;
  }

  const d = q.data;
  const max = Math.max(1, ...d.days.map((x) => x.views));
  const maxPage = Math.max(1, ...d.topPages.map((p) => p.count));
  const totalDevices = Math.max(1, d.devices.reduce((a, x) => a + x.count, 0));

  return (
    <div className="mt-4 space-y-4">
      <div className="panel border-border/50 p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
          <span>Depuis le lancement</span>
          {d.allTime.since && (
            <span className="font-mono text-[10px] normal-case tracking-normal">
              depuis le {new Date(d.allTime.since).toLocaleDateString("fr-FR")}
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            ["Visiteurs uniques", d.allTime.visitors],
            ["Pages vues", d.allTime.views],
            ["Comptes créés", d.allTime.accounts],
          ].map(([label, value]) => (
            <div key={label as string} className="border-l-2 border-primary/60 pl-4">
              <div className="font-mono text-3xl font-bold tabular-nums text-foreground">
                {(value as number).toLocaleString("fr-FR")}
              </div>
              <div className="mt-1 text-[11px] uppercase tracking-widest text-muted-foreground">{label}</div>
            </div>
          ))}
        </div>
      </div>
      <LiveVisitors />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi icon={Users} label="Visiteurs en ligne" value={Math.max(online, 0)} hint="Présence temps réel" live />
        <Kpi
          icon={Eye}
          label="Pages vues aujourd'hui"
          value={d.viewsToday}
          hint={`${d.visitorsToday} visiteur(s) unique(s)`}
          trend={d.growth}
        />
        <Kpi icon={Globe} label="Visiteurs (7 j)" value={d.visitors7} hint={`${d.views7} pages vues`} />
        <Kpi
          icon={MousePointerClick}
          label="Visiteurs (30 j)"
          value={d.visitors30}
          hint={`${d.sessions} sessions · ${d.pagesPerSession} pages/session`}
        />
      </div>

      <div className="panel border-border/50 p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
          <span>Audience — 30 jours</span>
          <span className="font-mono text-[10px] normal-case tracking-normal">
            {d.views30.toLocaleString("fr-FR")} pages vues · {d.visitors30.toLocaleString("fr-FR")} visiteurs
          </span>
        </div>
        <div className="flex h-40 items-end gap-[3px]">
          {d.days.map((day) => (
            <div key={day.day} className="group relative flex-1">
              <div
                className="w-full rounded-t bg-gradient-to-t from-primary/30 to-primary-glow/80 transition-all group-hover:from-primary/60"
                style={{ height: `${Math.max(2, (day.views / max) * 150)}px` }}
              />
              <div className="pointer-events-none absolute -top-10 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded border border-border/60 bg-surface px-2 py-1 font-mono text-[10px] group-hover:block">
                {day.day.slice(5)} · {day.views} vues · {day.visitors} visiteurs
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel border-border/50 p-6">
          <div className="mb-4 text-xs font-bold uppercase tracking-widest text-muted-foreground">
            Pages les plus consultées
          </div>
          <div className="space-y-3">
            {d.topPages.map((p) => (
              <div key={p.label}>
                <div className="mb-1 flex justify-between gap-3 text-xs">
                  <span className="truncate font-mono">{p.label}</span>
                  <span className="font-mono text-muted-foreground">{p.count}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-surface-lighter">
                  <div className="h-full rounded-full bg-primary-glow" style={{ width: `${(p.count / maxPage) * 100}%` }} />
                </div>
              </div>
            ))}
            {d.topPages.length === 0 && <p className="text-sm text-muted-foreground">Aucune visite enregistrée.</p>}
          </div>
        </div>

        <div className="space-y-4">
          <div className="panel border-border/50 p-6">
            <div className="mb-4 text-xs font-bold uppercase tracking-widest text-muted-foreground">Provenance</div>
            <div className="flex flex-wrap gap-2">
              {d.topReferrers.map((r) => (
                <span
                  key={r.label}
                  className="rounded-full border border-border/50 bg-surface/50 px-3 py-1.5 text-xs font-semibold"
                >
                  {r.label} · <span className="text-primary-glow">{r.count}</span>
                </span>
              ))}
              {d.topReferrers.length === 0 && <p className="text-sm text-muted-foreground">Aucune donnée.</p>}
            </div>
          </div>

          <div className="panel border-border/50 p-6">
            <div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
              <MonitorSmartphone className="size-3.5 text-primary-glow" /> Appareils
            </div>
            <div className="space-y-3">
              {d.devices.map((dev) => (
                <div key={dev.label}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-semibold capitalize">{dev.label}</span>
                    <span className="font-mono text-muted-foreground">
                      {Math.round((dev.count / totalDevices) * 100)}%
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-surface-lighter">
                    <div
                      className="h-full rounded-full bg-primary-glow"
                      style={{ width: `${(dev.count / totalDevices) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
              {d.devices.length === 0 && <p className="text-sm text-muted-foreground">Aucune donnée.</p>}
            </div>
          </div>
        </div>
      </div>

      <div className="panel border-border/50 p-6">
        <div className="mb-4 text-xs font-bold uppercase tracking-widest text-muted-foreground">
          Dernières visites
        </div>
        <div className="divide-y divide-border/40">
          {d.recent.map((v, i) => (
            <div key={`${v.at}-${i}`} className="flex items-center justify-between gap-3 py-2.5 text-xs">
              <span className="truncate font-mono">{v.path}</span>
              <span className="shrink-0 text-muted-foreground">
                {v.referrer} · {v.device ?? "—"} ·{" "}
                {formatDistanceToNow(new Date(v.at), { addSuffix: true, locale: fr })}
              </span>
            </div>
          ))}
          {d.recent.length === 0 && <p className="text-sm text-muted-foreground">Aucune visite pour l'instant.</p>}
        </div>
      </div>
    </div>
  );
}

function LiveVisitors() {
  const fetchLive = useServerFn(getLiveVisitors);
  const q = useQuery({ queryKey: ["admin", "live-visitors"], queryFn: () => fetchLive(), refetchInterval: 10000 });
  const list = q.data ?? [];
  return (
    <div className="glass-card rounded-2xl border border-border p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-success/70" /><span className="relative inline-flex size-2 rounded-full bg-success" /></span>
          Qui est en ligne · {list.length}
        </h3>
        <span className="font-mono text-[10px] uppercase text-muted-foreground">5 dernières min · actualisé toutes les 10 s</span>
      </div>
      {q.isLoading ? (
        <Loader2 className="size-4 animate-spin text-muted-foreground" />
      ) : list.length === 0 ? (
        <p className="text-xs text-muted-foreground">Personne en ce moment.</p>
      ) : (
        <ul className="max-h-80 divide-y divide-border overflow-auto">
          {list.map((v) => (
            <li key={v.visitor_id} className="flex animate-fade-in items-center justify-between gap-3 py-2 text-xs">
              <span className="flex min-w-0 items-center gap-2">
                <MonitorSmartphone className="size-3.5 shrink-0 text-muted-foreground" />
                <span className={v.name ? "font-semibold text-success" : "text-muted-foreground"}>{v.name ?? "Visiteur"}</span>
                <code className="truncate text-muted-foreground">{v.path}</code>
              </span>
              <span className="shrink-0 text-muted-foreground">{v.pages} page(s) · {formatDistanceToNow(new Date(v.created_at), { locale: fr, addSuffix: true })}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
