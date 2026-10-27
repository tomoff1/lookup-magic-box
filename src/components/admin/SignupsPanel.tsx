import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { getSignupLogs } from "@/lib/signups.functions";

const fmt = (d: string | null) =>
  d ? new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—";

const csvCell = (v: unknown) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};

export function SignupsPanel() {
  const fn = useServerFn(getSignupLogs);
  const q = useQuery({ queryKey: ["admin-signups"], queryFn: () => fn(), retry: false, refetchInterval: 60000 });
  const [search, setSearch] = useState("");
  const [method, setMethod] = useState("all");

  const rows = useMemo(() => {
    const s = search.toLowerCase();
    return (q.data?.rows ?? []).filter(
      (r) =>
        (method === "all" || r.method === method) &&
        (!s || r.name.toLowerCase().includes(s) || (r.email ?? "").toLowerCase().includes(s)),
    );
  }, [q.data, search, method]);

  if (q.isLoading)
    return (
      <div className="panel mt-4 flex items-center justify-center gap-2 p-16 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Chargement du journal des inscriptions…
      </div>
    );
  if (q.isError || !q.data)
    return <div className="panel mt-4 p-8 text-sm text-destructive">Impossible de charger les inscriptions.</div>;

  const d = q.data;
  const exportCsv = () => {
    const head = ["Pseudo", "Email", "Méthode", "Inscrit le", "Dernière connexion", "Offre", "Crédits", "Recherches", "Suspendu"];
    const lines = rows.map((r) =>
      [r.name, r.email ?? "", r.method, fmt(r.created_at), fmt(r.last_sign_in_at), r.plan, r.credits, r.searches, r.banned ? "oui" : "non"]
        .map(csvCell)
        .join(";"),
    );
    const blob = new Blob(["\uFEFF" + [head.map(csvCell).join(";"), ...lines].join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `inscriptions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const kpis: [string, number][] = [
    ["Comptes au total", d.total],
    ["Aujourd'hui (24 h)", d.today],
    ["7 derniers jours", d.week],
    ["30 derniers jours", d.month],
    ["Actifs (7 j)", d.active7],
    ["Jamais recherché", d.neverSearched],
  ];

  return (
    <div className="mt-4 space-y-4">
      <div className="panel grid grid-cols-2 gap-4 border-border/50 p-6 sm:grid-cols-3 lg:grid-cols-6">
        {kpis.map(([l, v]) => (
          <div key={l} className="border-l-2 border-primary/60 pl-3">
            <div className="font-mono text-2xl font-bold tabular-nums">{v.toLocaleString("fr-FR")}</div>
            <div className="mt-1 text-[10px] uppercase tracking-widest text-muted-foreground">{l}</div>
          </div>
        ))}
      </div>

      <div className="panel border-border/50 p-4">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Input
            placeholder="Rechercher un pseudo ou un email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="max-w-xs"
          />
          {["all", ...Object.keys(d.methods)].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethod(m)}
              className={
                "rounded-full border px-3 py-1 font-mono text-[11px] " +
                (method === m ? "border-primary/60 bg-primary/10 text-foreground" : "border-border/50 text-muted-foreground")
              }
            >
              {m === "all" ? `Tous (${d.total})` : `${m} (${d.methods[m]})`}
            </button>
          ))}
          <Button size="sm" variant="outline" className="ml-auto" onClick={exportCsv}>
            <Download className="size-4" /> Exporter CSV
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] font-mono text-xs">
            <thead className="text-left text-[10px] uppercase tracking-widest text-muted-foreground">
              <tr className="border-b border-border/50">
                <th className="py-2 pr-3">Pseudo</th>
                <th className="pr-3">Méthode</th>
                <th className="pr-3">Inscrit le</th>
                <th className="pr-3">Dernière connexion</th>
                <th className="pr-3">Offre</th>
                <th className="pr-3 text-right">Crédits</th>
                <th className="pr-3 text-right">Recherches</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 500).map((r) => (
                <tr key={r.id} className="border-b border-border/30 hover:bg-surface/50">
                  <td className="py-2 pr-3">
                    <div className="text-foreground">{r.name}</div>
                    {r.email && <div className="text-[10px] text-muted-foreground">{r.email}</div>}
                  </td>
                  <td className="pr-3">{r.method}</td>
                  <td className="pr-3">{fmt(r.created_at)}</td>
                  <td className="pr-3">{fmt(r.last_sign_in_at)}</td>
                  <td className="pr-3">{r.plan}</td>
                  <td className="pr-3 text-right tabular-nums">{r.credits}</td>
                  <td className="pr-3 text-right tabular-nums">{r.searches}</td>
                  <td className={r.banned ? "text-destructive" : "text-muted-foreground"}>
                    {r.banned ? "Suspendu" : "Actif"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3 text-[11px] text-muted-foreground">
            {Math.min(rows.length, 500)} affichés sur {rows.length} — l'export CSV contient tout.
          </div>
        </div>
      </div>
    </div>
  );
}
