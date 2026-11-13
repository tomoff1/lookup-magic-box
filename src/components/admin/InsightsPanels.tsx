import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, ShieldAlert, Send, Trophy } from "lucide-react";
import { getAdminInsights } from "@/lib/admin-insights.functions";

const fmt = (d: string) => new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });

function useInsights() {
  const fn = useServerFn(getAdminInsights);
  return useQuery({ queryKey: ["admin-insights"], queryFn: () => fn(), retry: false, refetchInterval: 30000 });
}

function Stat({ label, value, tone }: { label: string; value: number | string; tone?: "bad" | "good" }) {
  return (
    <div className="panel p-4">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={"mt-1 font-mono text-2xl font-bold " + (tone === "bad" ? "text-destructive" : tone === "good" ? "text-primary-glow" : "")}>
        {value}
      </div>
    </div>
  );
}

function Wrap({ children }: { children: (d: NonNullable<ReturnType<typeof useInsights>["data"]>) => React.ReactNode }) {
  const q = useInsights();
  if (q.isLoading)
    return <div className="panel mt-4 flex items-center justify-center gap-2 p-16 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Chargement…</div>;
  if (q.isError || !q.data) return <div className="panel mt-4 p-8 text-sm text-destructive">Impossible de charger les données.</div>;
  return <div className="mt-4 space-y-4 animate-in fade-in">{children(q.data)}</div>;
}

export function SecurityPanel() {
  return (
    <Wrap>
      {(d) => (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Tentatives 24 h" value={d.security.attempts24} />
            <Stat label="Échecs 24 h" value={d.security.failed24} tone={d.security.failed24 > 20 ? "bad" : undefined} />
            <Stat label="Échecs 7 j" value={d.security.failed7} />
            <Stat label="Connexions réussies 7 j" value={d.security.success7} tone="good" />
          </div>
          <div className="panel p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold"><ShieldAlert className="size-4 text-destructive" /> Comptes les plus attaqués (7 j)</h3>
            {d.security.suspects.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune tentative suspecte. 👌</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-1">Identifiant</th><th>Échecs</th><th>Dernier</th></tr></thead>
                <tbody>
                  {d.security.suspects.map((s) => (
                    <tr key={s.identifier + s.last} className="border-t border-border/40">
                      <td className="py-1.5 font-mono">{s.identifier}</td>
                      <td className={s.fails >= 5 ? "font-bold text-destructive" : ""}>{s.fails}</td>
                      <td className="text-muted-foreground">{fmt(s.last)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </Wrap>
  );
}

export function TelegramPanel() {
  return (
    <Wrap>
      {(d) => (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <Stat label="Utilisateurs du bot" value={d.telegram.users} tone="good" />
            <Stat label="Recherches bot 24 h" value={d.telegram.searches24} />
            <Stat label="Bannis (top 20)" value={d.telegram.top.filter((u) => u.banned).length} />
          </div>
          <div className="panel overflow-x-auto p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Send className="size-4 text-primary-glow" /> Meilleurs utilisateurs du bot</h3>
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-1">Nom</th><th>ID</th><th>Recherches</th><th>Crédits</th><th>Vu</th></tr></thead>
              <tbody>
                {d.telegram.top.map((u) => (
                  <tr key={u.telegram_id} className="border-t border-border/40">
                    <td className="py-1.5">{u.username ? "@" + u.username : u.first_name || "—"} {u.is_admin && <span className="text-primary-glow">★</span>} {u.banned && <span className="text-destructive">banni</span>}</td>
                    <td className="font-mono text-xs">{u.telegram_id}</td>
                    <td>{u.total_searches}</td>
                    <td>{u.credits}</td>
                    <td className="text-muted-foreground">{fmt(u.last_seen_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="panel overflow-x-auto p-4">
            <h3 className="mb-3 text-sm font-semibold">Dernières recherches du bot</h3>
            <table className="w-full text-sm">
              <tbody>
                {d.telegram.recent.map((r, i) => (
                  <tr key={i} className="border-t border-border/40">
                    <td className="py-1.5 font-mono text-xs">{r.telegram_id}</td>
                    <td className="uppercase text-xs text-primary-glow">{r.search_type}</td>
                    <td className="max-w-[180px] truncate">{r.query}</td>
                    <td>{r.result_count} rés.</td>
                    <td className="text-muted-foreground">{fmt(r.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Wrap>
  );
}

export function LeaderboardPanel() {
  return (
    <Wrap>
      {(d) => (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="panel p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Trophy className="size-4 text-primary-glow" /> Top chercheurs du site (7 j)</h3>
            {d.topSearchers.length === 0 && <p className="text-sm text-muted-foreground">Aucune recherche.</p>}
            <ol className="space-y-2">
              {d.topSearchers.map((s, i) => (
                <li key={s.id} className="flex items-center justify-between border-b border-border/40 pb-1.5 text-sm">
                  <span><span className="mr-2 font-mono text-muted-foreground">#{i + 1}</span>{s.name} <span className="text-xs text-muted-foreground">({s.plan})</span></span>
                  <span className="font-mono font-bold">{s.searches}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="panel p-4">
            <h3 className="mb-3 text-sm font-semibold">Modules les plus utilisés (7 j)</h3>
            {d.topTypes.map((t) => {
              const max = d.topTypes[0]?.n || 1;
              return (
                <div key={t.type} className="mb-2 text-sm">
                  <div className="flex justify-between"><span className="uppercase">{t.type}</span><span className="font-mono">{t.n}</span></div>
                  <div className="mt-1 h-1.5 rounded-full bg-surface"><div className="h-full rounded-full bg-primary" style={{ width: `${(t.n / max) * 100}%` }} /></div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Wrap>
  );
}
