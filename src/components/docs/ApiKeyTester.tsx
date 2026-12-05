import { useState } from "react";
import { KeyRound, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

type Me = {
  success: boolean;
  error?: string;
  code?: string;
  key_type?: "permanent" | "temporary";
  name?: string;
  credits_left?: number;
  daily_credits?: number;
  credits_reset_at?: string;
  expires_at?: string | null;
  total_calls?: number;
  rate_per_minute?: number;
  hourly_limit?: number;
  allowed_types?: string[] | "all";
  ip_restricted?: boolean;
};
type Usage = {
  success: boolean;
  days?: { day: string; calls: number; ok: number; errors: number }[];
  by_type?: { type: string; calls: number }[];
  avg_duration_ms?: number;
};

const fmt = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString("fr-FR") : "Sans date de fin");

/** Vérifie une clé depuis le navigateur du visiteur : la clé n'est ni enregistrée ni envoyée ailleurs qu'à l'API. */
export function ApiKeyTester() {
  const [key, setKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [failed, setFailed] = useState(false);

  const run = async () => {
    const value = key.trim();
    if (!value) return;
    setLoading(true);
    setFailed(false);
    setMe(null);
    setUsage(null);
    try {
      const headers = { Authorization: `Bearer ${value}` };
      const meRes = (await (await fetch("/api/public/v1/me", { headers })).json()) as Me;
      setMe(meRes);
      if (meRes.success && meRes.key_type === "permanent") {
        const usageRes = (await (await fetch("/api/public/v1/usage", { headers })).json()) as Usage;
        if (usageRes.success) setUsage(usageRes);
      }
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const days = usage?.days ?? [];
  const max = Math.max(1, ...days.map((d) => d.calls));
  const total = days.reduce((n, d) => n + d.calls, 0);

  return (
    <div className="space-y-4">
      <form
        className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          void run();
        }}
      >
        <label className="sr-only" htmlFor="api-key-tester">Ta clé API</label>
        <input
          id="api-key-tester"
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder="ldb_…"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          className="w-full min-w-0 rounded-md border border-border bg-background px-3 py-2 font-mono text-sm text-foreground"
        />
        <Button type="submit" variant="hero" disabled={loading || !key.trim()}>
          {loading ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />} Vérifier ma clé
        </Button>
      </form>
      <p className="text-xs">Gratuit : aucun crédit décompté. La clé reste dans ton navigateur, elle n'est pas enregistrée.</p>

      {failed && <p className="text-sm text-destructive">Impossible de joindre l'API pour le moment. Réessaie dans un instant.</p>}

      {me && !me.success && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-foreground">
          <span className="font-mono text-xs text-destructive">{me.code}</span>
          <p className="mt-1">{me.error}</p>
        </div>
      )}

      {me?.success && (
        <div className="space-y-4 rounded-md border border-border bg-surface p-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {me.key_type === "permanent" ? (
              <>
                <Stat label="Crédits restants" value={`${me.credits_left ?? 0} / ${me.daily_credits ?? 0}`} />
                <Stat label="Appels par minute" value={String(me.rate_per_minute ?? "—")} />
                <Stat label="Appels au total" value={(me.total_calls ?? 0).toLocaleString("fr-FR")} />
                <Stat label="Sur 7 jours" value={usage ? total.toLocaleString("fr-FR") : "—"} />
              </>
            ) : (
              <>
                <Stat label="Type de clé" value="Temporaire" />
                <Stat label="Appels par heure" value={String(me.hourly_limit ?? "—")} />
              </>
            )}
          </div>
          <dl className="grid gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2">
            {me.name && <Row k="Nom" v={me.name} />}
            <Row k="Valable jusqu'au" v={fmt(me.expires_at)} />
            {me.credits_reset_at && <Row k="Prochaine recharge" v={fmt(me.credits_reset_at)} />}
            {me.key_type === "permanent" && (
              <Row k="Types autorisés" v={Array.isArray(me.allowed_types) ? me.allowed_types.join(", ") : "Tous"} />
            )}
            {me.key_type === "permanent" && <Row k="Filtre par adresse IP" v={me.ip_restricted ? "Oui" : "Non"} />}
            {usage?.avg_duration_ms ? <Row k="Temps de réponse moyen" v={`${usage.avg_duration_ms} ms`} /> : null}
          </dl>

          {usage && total > 0 && (
            <div>
              <p className="mb-2 text-xs text-foreground">Appels des 7 derniers jours</p>
              <div className="flex items-end gap-1.5" role="img" aria-label="Appels par jour sur 7 jours">
                {days.map((d) => (
                  <div key={d.day} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                    <span className="font-mono text-[10px]">{d.calls}</span>
                    <div className="flex h-14 w-full items-end overflow-hidden rounded-sm bg-muted">
                      <div className="w-full bg-primary" style={{ height: `${Math.round((d.calls / max) * 100)}%` }} />
                    </div>
                    <span className="font-mono text-[10px]">{d.day.slice(8)}/{d.day.slice(5, 7)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {usage && total === 0 && <p className="text-xs">Aucun appel enregistré sur les 7 derniers jours.</p>}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="font-mono text-lg font-bold text-foreground">{value}</div>
      <div className="text-[11px]">{label}</div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3 border-b border-border/50 py-1">
      <dt>{k}</dt>
      <dd className="min-w-0 break-words text-right font-mono text-foreground">{v}</dd>
    </div>
  );
}
