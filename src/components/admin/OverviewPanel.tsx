import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Activity,
  AlertTriangle,
  BadgeCheck,
  Eye,
  FolderOpen,
  Gauge,
  Info,
  Loader2,
  Radio,
  ShieldAlert,
  Users,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import { getAdminPulse } from "@/lib/admin-v3.functions";
import { useOnlineCount } from "@/hooks/useOnlineCount";

function Stat({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Activity;
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="panel border-border/50 bg-surface/40 p-5">
      <Icon className="size-5 text-primary-glow" />
      <div className="mt-4 text-2xl font-bold tracking-tight">{value}</div>
      <div className="mt-0.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80">{label}</div>
      {hint && <div className="mt-1 text-[11px] text-muted-foreground">{hint}</div>}
    </div>
  );
}

export function OverviewPanel({ onOpenUser }: { onOpenUser?: (userId: string) => void }) {
  const fn = useServerFn(getAdminPulse);
  const online = useOnlineCount();
  const q = useQuery({ queryKey: ["admin-pulse"], queryFn: () => fn({}), retry: false, refetchInterval: 20000 });

  if (q.isLoading) {
    return (
      <div className="panel mt-4 flex items-center justify-center gap-2 p-16 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Analyse du système…
      </div>
    );
  }
  if (q.isError || !q.data) {
    return <div className="panel mt-4 p-8 text-sm text-destructive">Impossible de charger la supervision.</div>;
  }

  const d = q.data;
  const maxH = Math.max(1, ...d.hours.map((h) => Math.max(h.searches, h.visits)));
  const healthTone =
    d.health >= 85 ? "text-success" : d.health >= 60 ? "text-primary-glow" : "text-destructive";

  return (
    <div className="mt-4 space-y-4">
      <div className="panel relative overflow-hidden border-border/50 p-6">
        <div className="pointer-events-none absolute inset-0 aurora opacity-40" />
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-success/30 bg-success/10 px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-success">
              <Radio className="size-3 animate-pulse" /> supervision temps réel
            </div>
            <div className="mt-3 flex items-baseline gap-3">
              <span className={`text-5xl font-extrabold tracking-tight ${healthTone}`}>{d.health}</span>
              <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                score de santé
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {online} analyste(s) en ligne · {d.activeUsers24} compte(s) actif(s) sur 24 h
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
            {[
              ["Recherches 24 h", d.searches24],
              ["Pages vues 24 h", d.visits24],
              ["Réussite du jour", `${d.successRateToday}%`],
              ["Échecs connexion", d.failedLogins24],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-lg border border-border/50 bg-surface/50 px-4 py-3">
                <div className="text-lg font-bold">{value as string}</div>
                <div className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground/80">
                  {label as string}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="panel border-border/50 p-6 lg:col-span-2">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
            <span>Activité — 24 dernières heures</span>
            <span className="flex items-center gap-3 font-mono text-[10px] normal-case tracking-normal">
              <span className="flex items-center gap-1">
                <span className="size-2 rounded-sm bg-primary-glow" /> recherches
              </span>
              <span className="flex items-center gap-1">
                <span className="size-2 rounded-sm bg-muted-foreground/50" /> visites
              </span>
            </span>
          </div>
          <div className="flex h-40 items-end gap-1">
            {d.hours.map((h, i) => (
              <div key={`${h.hour}-${i}`} className="group relative flex flex-1 items-end gap-[1px]">
                <div
                  className="w-full rounded-t bg-gradient-to-t from-primary/30 to-primary-glow/80"
                  style={{ height: `${Math.max(2, (h.searches / maxH) * 140)}px` }}
                />
                <div
                  className="w-full rounded-t bg-muted-foreground/30"
                  style={{ height: `${Math.max(2, (h.visits / maxH) * 140)}px` }}
                />
                <div className="pointer-events-none absolute -top-9 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded border border-border/60 bg-surface px-2 py-1 font-mono text-[10px] group-hover:block">
                  {h.hour} · {h.searches} rech. · {h.visits} vues
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="panel border-border/50 p-6">
          <div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
            <ShieldAlert className="size-3.5 text-primary-glow" /> Alertes
          </div>
          <div className="space-y-2.5">
            {d.alerts.map((a, i) => {
              const Icon = a.level === "critical" ? AlertTriangle : a.level === "warning" ? ShieldAlert : Info;
              const tone =
                a.level === "critical"
                  ? "border-destructive/40 bg-destructive/10 text-destructive"
                  : a.level === "warning"
                    ? "border-primary/40 bg-primary/10 text-primary-glow"
                    : "border-border/50 bg-surface/50 text-muted-foreground";
              return (
                <div key={i} className={`rounded-lg border p-3 ${tone}`}>
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <Icon className="size-3.5 shrink-0" /> {a.title}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] opacity-80">{a.detail}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon={Users} label="Comptes" value={d.totalUsers} hint={`${d.bannedUsers} suspendu(s)`} />
        <Stat icon={Gauge} label="Crédits en circulation" value={d.creditsInCirculation.toLocaleString("fr-FR")} />
        <Stat icon={FolderOpen} label="Dossiers créés 24 h" value={d.dossiers24} />
        <Stat icon={Eye} label="Analystes en ligne" value={online} hint="Présence temps réel" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel border-border/50 p-6">
          <div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
            <BadgeCheck className="size-3.5 text-primary-glow" /> État des passerelles
          </div>
          <div className="divide-y divide-border/40">
            {d.connectors.map((c) => {
              const ok = c.active && (!c.status || /ok|200|succ/i.test(c.status));
              return (
                <div key={c.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`size-2 shrink-0 rounded-full ${
                        !c.active ? "bg-muted-foreground/40" : ok ? "bg-success" : "bg-destructive"
                      }`}
                    />
                    <span className="truncate font-semibold">{c.name}</span>
                    <span className="shrink-0 font-mono text-[10px] uppercase text-muted-foreground/70">
                      {c.category}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                    {c.active ? (c.status ?? "—") : "désactivé"}
                  </span>
                </div>
              );
            })}
            {d.connectors.length === 0 && <p className="text-sm text-muted-foreground">Aucune passerelle.</p>}
          </div>
        </div>

        <div className="panel border-border/50 p-6">
          <div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
            <Gauge className="size-3.5 text-primary-glow" /> Comptes proches du quota
          </div>
          <div className="space-y-3">
            {d.quotaRisk.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => onOpenUser?.(u.id)}
                className="w-full text-left"
              >
                <div className="mb-1 flex justify-between text-xs">
                  <span className="font-semibold hover:text-primary-glow">{u.name}</span>
                  <span className="font-mono text-muted-foreground">
                    {u.used}/{u.limit}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-surface-lighter">
                  <div
                    className="h-full rounded-full bg-primary-glow"
                    style={{ width: `${Math.min(100, (u.used / Math.max(1, u.limit)) * 100)}%` }}
                  />
                </div>
              </button>
            ))}
            {d.quotaRisk.length === 0 && (
              <p className="text-sm text-muted-foreground">Aucun compte proche de sa limite journalière.</p>
            )}
          </div>
        </div>
      </div>

      <div className="panel border-border/50 p-6">
        <div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
          <Activity className="size-3.5 text-primary-glow" /> Flux d'activité en direct
        </div>
        <div className="divide-y divide-border/40">
          {d.feed.map((f) => (
            <div key={f.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <span className="rounded bg-surface-lighter px-1.5 py-0.5 font-mono text-[10px] uppercase text-muted-foreground">
                  {f.type}
                </span>
                <span className="truncate font-mono text-primary-glow">{f.query}</span>
              </div>
              <div className="flex shrink-0 items-center gap-3 text-muted-foreground">
                <button
                  type="button"
                  className="hover:text-foreground"
                  onClick={() => onOpenUser?.(f.actorId)}
                >
                  {f.actor}
                </button>
                <span className="font-mono">{f.results} rés.</span>
                <span className="text-muted-foreground/60">
                  {formatDistanceToNow(new Date(f.at), { addSuffix: true, locale: fr })}
                </span>
              </div>
            </div>
          ))}
          {d.feed.length === 0 && <p className="text-sm text-muted-foreground">Aucune activité sur 24 h.</p>}
        </div>
      </div>
    </div>
  );
}
