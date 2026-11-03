import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Download, Eraser, Loader2, Power, RefreshCw, Wallet, Wrench } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  bulkCreditAction,
  exportData,
  healthCheckAll,
  purgeSearchLogs,
  toggleAllConnectors,
} from "@/lib/admin.functions";
import { setMaintenanceMode } from "@/lib/maintenance.functions";
import { useMaintenance } from "@/hooks/useMaintenance";

function Card({
  icon: Icon,
  title,
  desc,
  children,
}: {
  icon: typeof Power;
  title: string;
  desc: string;
  children: React.ReactNode;
}) {
  return (
    <div className="panel border-border/50 p-6">
      <div className="flex items-center gap-2">
        <Icon className="size-4 text-primary-glow" />
        <h3 className="text-sm font-bold tracking-tight">{title}</h3>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{desc}</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

export function MaintenancePanel() {
  const queryClient = useQueryClient();
  const bulk = useServerFn(bulkCreditAction);
  const purge = useServerFn(purgeSearchLogs);
  const exporter = useServerFn(exportData);
  const toggleAll = useServerFn(toggleAllConnectors);
  const health = useServerFn(healthCheckAll);
  const maintenance = useServerFn(setMaintenanceMode);
  const m = useMaintenance();

  const [amount, setAmount] = useState("10");
  const [days, setDays] = useState("90");
  const [probe, setProbe] = useState("test@example.com");
  const [report, setReport] = useState<{ name: string; ok: boolean; status: string; latencyMs: number }[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin"] });
    queryClient.invalidateQueries({ queryKey: ["admin-analytics"] });
    queryClient.invalidateQueries({ queryKey: ["admin-connectors"] });
  };

  const bulkM = useMutation({
    mutationFn: (v: { amount: number; mode: "add" | "set" }) => bulk({ data: { ...v, target: "all" } }),
    onSuccess: (r) => {
      toast.success(`${r.affected} comptes mis à jour`);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const purgeM = useMutation({
    mutationFn: (v: number) => purge({ data: { olderThanDays: v } }),
    onSuccess: (r) => {
      toast.success(`${r.deleted} entrées supprimées`);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const exportM = useMutation({
    mutationFn: (kind: "users" | "logs") => exporter({ data: { kind } }),
    onSuccess: (r) => {
      const blob = new Blob([r.csv], { type: "text/csv;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = r.filename;
      a.click();
      URL.revokeObjectURL(a.href);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleM = useMutation({
    mutationFn: (active: boolean) => toggleAll({ data: { active } }),
    onSuccess: () => {
      toast.success("Passerelles mises à jour");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const healthM = useMutation({
    mutationFn: () => health({ data: { query: probe } }),
    onSuccess: (r) => {
      setReport(r.results);
      toast.success("Diagnostic terminé");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const maintenanceM = useMutation({
    mutationFn: (v: { active: boolean; message: string }) => maintenance({ data: v }),
    onSuccess: (r) => {
      toast.success(r.active ? "Maintenance activée : les visiteurs voient la page." : "Site remis en ligne.");
      window.dispatchEvent(new Event("lookupdb:maintenance"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-2">
      <div className="lg:col-span-2">
        <Card
          icon={Wrench}
          title="Mode maintenance"
          desc="Affiche une page « site en cours de mise à jour » à tous les visiteurs, sauf aux administrateurs."
        >
          <div className="w-full space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={
                  "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-wider " +
                  (m.active
                    ? "border-destructive/40 bg-destructive/10 text-destructive"
                    : "border-success/40 bg-success/10 text-success")
                }
              >
                <span className={"size-1.5 rounded-full " + (m.active ? "bg-destructive" : "bg-success")} />
                {m.active ? "Maintenance active" : "Site en ligne"}
              </span>
              {m.startedAt && (
                <span className="font-mono text-[10px] text-muted-foreground">
                  depuis {new Date(m.startedAt).toLocaleString("fr-FR")}
                </span>
              )}
              <Link to="/maintenance" className="ml-auto text-xs text-primary-glow hover:underline">
                Voir la page
              </Link>
            </div>
            <textarea
              value={notice ?? m.message}
              onChange={(e) => setNotice(e.target.value)}
              rows={2}
              placeholder="Message affiché aux visiteurs (facultatif)"
              className="w-full rounded-lg border border-border bg-surface/60 px-3 py-2 text-sm outline-none focus:border-primary/60"
            />
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="destructive"
                disabled={maintenanceM.isPending}
                onClick={() => maintenanceM.mutate({ active: true, message: notice ?? m.message })}
              >
                {maintenanceM.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Wrench className="size-3.5" />}
                Activer la maintenance
              </Button>
              <Button
                size="sm"
                variant="surface"
                disabled={maintenanceM.isPending}
                onClick={() => maintenanceM.mutate({ active: false, message: notice ?? m.message })}
              >
                <Power className="size-3.5" /> Remettre en ligne
              </Button>
            </div>
          </div>
        </Card>
      </div>

      <Card icon={Wallet} title="Crédits en masse" desc="Ajouter ou fixer les crédits de tous les comptes.">
        <Input
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^\d-]/g, ""))}
          className="h-9 w-24 border-border/50 bg-surface/50 text-center font-mono text-xs"
          aria-label="Montant"
        />
        <Button
          size="sm"
          variant="surface"
          disabled={bulkM.isPending}
          onClick={() => bulkM.mutate({ amount: Number(amount || 0), mode: "add" })}
        >
          Créditer tous
        </Button>
        <Button
          size="sm"
          variant="surface"
          disabled={bulkM.isPending}
          onClick={() => bulkM.mutate({ amount: Number(amount || 0), mode: "set" })}
        >
          Fixer à cette valeur
        </Button>
      </Card>

      <Card icon={Download} title="Export CSV" desc="Extraire les données pour audit ou comptabilité.">
        <Button size="sm" variant="surface" disabled={exportM.isPending} onClick={() => exportM.mutate("users")}>
          Utilisateurs
        </Button>
        <Button size="sm" variant="surface" disabled={exportM.isPending} onClick={() => exportM.mutate("logs")}>
          Journaux
        </Button>
      </Card>

      <Card icon={Eraser} title="Purge des journaux" desc="Supprimer les recherches antérieures à N jours.">
        <Input
          value={days}
          onChange={(e) => setDays(e.target.value.replace(/\D/g, ""))}
          className="h-9 w-20 border-border/50 bg-surface/50 text-center font-mono text-xs"
          aria-label="Jours"
        />
        <Button
          size="sm"
          variant="destructive"
          disabled={purgeM.isPending}
          onClick={() => {
            if (confirm(`Supprimer les journaux de plus de ${days} jours ?`)) purgeM.mutate(Number(days || 0));
          }}
        >
          Purger
        </Button>
      </Card>

      <Card icon={Power} title="Passerelles API" desc="Coupure d'urgence ou réactivation globale.">
        <Button size="sm" variant="surface" disabled={toggleM.isPending} onClick={() => toggleM.mutate(true)}>
          Tout activer
        </Button>
        <Button size="sm" variant="destructive" disabled={toggleM.isPending} onClick={() => toggleM.mutate(false)}>
          Tout désactiver
        </Button>
      </Card>

      <div className="lg:col-span-2">
        <Card icon={RefreshCw} title="Diagnostic global" desc="Teste chaque passerelle active avec une requête témoin.">
          <Input
            value={probe}
            onChange={(e) => setProbe(e.target.value)}
            className="h-9 w-full max-w-xs border-border/50 bg-surface/50 font-mono text-xs"
            aria-label="Requête de test"
          />
          <Button size="sm" disabled={healthM.isPending} onClick={() => healthM.mutate()}>
            {healthM.isPending ? <Loader2 className="mr-2 size-3.5 animate-spin" /> : null}
            Lancer le diagnostic
          </Button>
        </Card>
        {report.length > 0 && (
          <div className="panel mt-3 divide-y divide-border/40 border-border/50">
            {report.map((r) => (
              <div key={r.name} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <div className="flex items-center gap-2">
                  <span className={`size-2 rounded-full ${r.ok ? "bg-primary-glow" : "bg-destructive"}`} />
                  <span className="font-semibold">{r.name}</span>
                </div>
                <div className="text-right">
                  <div className="text-xs text-muted-foreground">{r.status}</div>
                  <div className="font-mono text-[10px] text-muted-foreground/60">{r.latencyMs} ms</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
