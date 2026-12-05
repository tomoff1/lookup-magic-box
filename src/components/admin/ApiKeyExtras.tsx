import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DEFAULT_RATE_PER_MINUTE, MAX_ALLOWED_IPS, MAX_RATE_PER_MINUTE, parseIpList, type ApiKeyRow } from "@/lib/api-keys";
import { getApiKeyUsage } from "@/lib/api-keys.functions";
import { SEARCH_TYPES } from "@/lib/search-types";

export type KeyLimits = { allowed_types: string[] | null; allowed_ips: string[] | null; rate_per_minute: number };

/** Lit les champs de limites ; renvoie null (et affiche l'erreur) si la saisie est invalide. */
export function readLimits(types: string[], ipText: string, rateText: string): KeyLimits | null {
  const rate = Number.parseInt(rateText, 10);
  if (!Number.isFinite(rate) || rate < 1 || rate > MAX_RATE_PER_MINUTE) {
    toast.error(`Limite par minute invalide (1 à ${MAX_RATE_PER_MINUTE}).`);
    return null;
  }
  const { ips, invalid } = parseIpList(ipText);
  if (invalid.length > 0) {
    toast.error(`Adresse IP invalide : ${invalid.join(", ")}`);
    return null;
  }
  if (ips.length > MAX_ALLOWED_IPS) {
    toast.error(`Maximum ${MAX_ALLOWED_IPS} adresses IP.`);
    return null;
  }
  return { allowed_types: types.length ? types : null, allowed_ips: ips.length ? ips : null, rate_per_minute: rate };
}

export function LimitsFields({
  types,
  onTypes,
  ipText,
  onIpText,
  rateText,
  onRateText,
}: {
  types: string[];
  onTypes: (next: string[]) => void;
  ipText: string;
  onIpText: (v: string) => void;
  rateText: string;
  onRateText: (v: string) => void;
}) {
  const toggle = (id: string) => onTypes(types.includes(id) ? types.filter((t) => t !== id) : [...types, id]);
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>Types de recherche autorisés</span>
          <span className="font-mono text-foreground">
            {types.length === 0 ? "Tous les types" : `${types.length} sélectionné${types.length > 1 ? "s" : ""}`}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SEARCH_TYPES.map((t) => {
            const on = types.includes(t.id);
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(t.id)}
                className={
                  "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors " +
                  (on
                    ? "border-primary/50 bg-primary/15 text-primary"
                    : "border-border bg-background text-muted-foreground hover:text-foreground")
                }
              >
                {t.label}
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-muted-foreground">Aucun type coché = la clé peut tout utiliser.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px]">
        <label className="space-y-1 text-xs">
          <span className="text-muted-foreground">Adresses IP autorisées (facultatif, {MAX_ALLOWED_IPS} max)</span>
          <input
            className="w-full rounded-md border border-border bg-background px-3 py-2 font-mono text-xs"
            placeholder="Vide = depuis n'importe où. Ex : 203.0.113.7, 203.0.113.8"
            value={ipText}
            onChange={(e) => onIpText(e.target.value)}
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-muted-foreground">Appels par minute</span>
          <input
            type="number"
            min={1}
            max={MAX_RATE_PER_MINUTE}
            className="w-full rounded-md border border-border bg-background px-3 py-2 font-mono text-xs"
            value={rateText}
            onChange={(e) => onRateText(e.target.value)}
            placeholder={String(DEFAULT_RATE_PER_MINUTE)}
          />
        </label>
      </div>
    </div>
  );
}

export function KeyLimitsEditor({ row, busy, onSave }: { row: ApiKeyRow; busy: boolean; onSave: (l: KeyLimits) => void }) {
  const [types, setTypes] = useState<string[]>(row.allowed_types ?? []);
  const [ipText, setIpText] = useState((row.allowed_ips ?? []).join(", "));
  const [rateText, setRateText] = useState(String(row.rate_per_minute));
  return (
    <div className="space-y-3 border-t border-border pt-3">
      <LimitsFields types={types} onTypes={setTypes} ipText={ipText} onIpText={setIpText} rateText={rateText} onRateText={setRateText} />
      <div className="flex justify-end">
        <Button
          type="button"
          size="sm"
          variant="hero"
          disabled={busy}
          onClick={() => {
            const limits = readLimits(types, ipText, rateText);
            if (limits) onSave(limits);
          }}
        >
          Enregistrer les limites
        </Button>
      </div>
    </div>
  );
}

const dayLabel = (iso: string) =>
  new Date(iso + "T12:00:00Z").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric" });

export function KeyUsagePanel({ keyId }: { keyId: string }) {
  const load = useServerFn(getApiKeyUsage);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin-api-key-usage", keyId],
    queryFn: () => load({ data: { id: keyId } }),
    staleTime: 30_000,
  });
  if (isLoading) return <p className="border-t border-border pt-3 text-xs text-muted-foreground">Chargement de l'utilisation…</p>;
  if (isError || !data) return <p className="border-t border-border pt-3 text-xs text-destructive">Utilisation indisponible pour le moment.</p>;

  const max = Math.max(1, ...data.days.map((d) => d.calls));
  const total = data.days.reduce((n, d) => n + d.calls, 0);
  const ok = data.days.reduce((n, d) => n + d.ok, 0);

  return (
    <div className="space-y-4 border-t border-border pt-3">
      <div className="grid grid-cols-3 gap-2 text-center">
        <Mini label="Appels sur 7 jours" value={total.toLocaleString("fr-FR")} />
        <Mini label="Réussis" value={total ? `${Math.round((ok / total) * 100)} %` : "—"} />
        <Mini label="Temps moyen" value={data.avg_duration_ms ? `${data.avg_duration_ms} ms` : "—"} />
      </div>

      {total === 0 ? (
        <p className="text-xs text-muted-foreground">Aucun appel enregistré sur les 7 derniers jours.</p>
      ) : (
        <>
          <div className="flex items-end gap-1.5" role="img" aria-label="Appels par jour sur 7 jours">
            {data.days.map((d) => (
              <div key={d.day} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                <span className="font-mono text-[10px] text-muted-foreground">{d.calls}</span>
                <div className="flex h-14 w-full items-end overflow-hidden rounded-sm bg-muted">
                  <div className="w-full bg-primary" style={{ height: `${Math.round((d.calls / max) * 100)}%` }} />
                </div>
                <span className="truncate text-[10px] text-muted-foreground">{dayLabel(d.day)}</span>
              </div>
            ))}
          </div>

          {data.by_type.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {data.by_type.map((t) => (
                <span key={t.type} className="rounded-full border border-border bg-background px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                  {t.type} <span className="text-foreground">{t.calls}</span>
                </span>
              ))}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-[11px]">
              <thead className="text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="py-1.5 pr-3 font-medium">Quand</th>
                  <th className="py-1.5 pr-3 font-medium">Type</th>
                  <th className="py-1.5 pr-3 font-medium">Résultat</th>
                  <th className="py-1.5 pr-3 font-medium">Fiches</th>
                  <th className="py-1.5 font-medium">Durée</th>
                </tr>
              </thead>
              <tbody className="font-mono">
                {data.recent.map((r, i) => (
                  <tr key={r.at + i} className="border-b border-border/50">
                    <td className="py-1.5 pr-3 text-muted-foreground">{new Date(r.at).toLocaleString("fr-FR")}</td>
                    <td className="py-1.5 pr-3 text-foreground">{r.type || "—"}</td>
                    <td className={"py-1.5 pr-3 " + (r.code === "OK" ? "text-success" : "text-warning")}>{r.code}</td>
                    <td className="py-1.5 pr-3">{r.results}</td>
                    <td className="py-1.5">{r.duration_ms} ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <p className="text-[11px] text-muted-foreground">Le texte recherché n'est jamais enregistré. Le journal garde 30 jours.</p>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-background px-2 py-2">
      <div className="font-mono text-sm font-bold text-foreground">{value}</div>
      <div className="text-[10px] text-muted-foreground">{label}</div>
    </div>
  );
}
