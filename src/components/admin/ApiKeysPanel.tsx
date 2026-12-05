import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BarChart3, Clock, Coins, Copy, Infinity as InfinityIcon, KeyRound, MessageSquareText, Plus, Power, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  API_KEY_DURATION_PRESETS,
  buildClientMessage,
  DEFAULT_RATE_PER_MINUTE,
  formatRemainingDuration,
  getApiKeyStatus,
  type ApiKeyRow,
  type ApiKeyStatus,
} from "@/lib/api-keys";
import { addApiKeyCredits, listApiKeys, createApiKey, rotateApiKey, updateApiKey } from "@/lib/api-keys.functions";
import { KeyLimitsEditor, KeyUsagePanel, LimitsFields, readLimits } from "@/components/admin/ApiKeyExtras";
import { ApiDocsCard } from "@/components/admin/ApiDocsCard";

type UpdateApiKeyPayload = {
  id: string;
  active?: boolean;
  extend_hours?: number;
  set_unlimited?: boolean;
  daily_credits?: number;
  remove?: boolean;
  allowed_types?: string[] | null;
  allowed_ips?: string[] | null;
  rate_per_minute?: number;
};

type IssuedKey = {
  key: string;
  expires_at: string | null;
  daily_credits: number;
  rate_per_minute: number;
  allowed_types: string[] | null;
  allowed_ips: string[] | null;
  rotated?: boolean;
};

const CREDIT_PRESETS = [50, 250, 1000, 5000] as const;
const EXTEND_OPTIONS = [
  { label: "+24 h", hours: 24 },
  { label: "+7 j", hours: 24 * 7 },
  { label: "+30 j", hours: 24 * 30 },
  { label: "+1 an", hours: 24 * 365 },
] as const;

const STATUS_BADGE: Record<ApiKeyStatus, { label: string; cls: string }> = {
  active: { label: "Active", cls: "border-primary/40 bg-primary/10 text-primary" },
  expiring_soon: { label: "Expire bientôt", cls: "border-warning/40 bg-warning/10 text-warning" },
  expired: { label: "Expirée", cls: "border-destructive/40 bg-destructive/10 text-destructive" },
  disabled: { label: "Coupée", cls: "border-border bg-muted text-muted-foreground" },
};

export function ApiKeysPanel() {
  const qc = useQueryClient();
  const list = useServerFn(listApiKeys);
  const create = useServerFn(createApiKey);
  const update = useServerFn(updateApiKey);
  const { data = [] } = useQuery({ queryKey: ["admin-api-keys"], queryFn: () => list() });

  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [credits, setCredits] = useState("250");
  const [preset, setPreset] = useState<string>("30d");
  const [customValue, setCustomValue] = useState("14");
  const [customUnit, setCustomUnit] = useState<"hours" | "days">("days");
  const [filter, setFilter] = useState<"all" | "active" | "expired" | "disabled">("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newKey, setNewKey] = useState<IssuedKey | null>(null);
  const [showLimits, setShowLimits] = useState(false);
  const [limitTypes, setLimitTypes] = useState<string[]>([]);
  const [limitIps, setLimitIps] = useState("");
  const [limitRate, setLimitRate] = useState(String(DEFAULT_RATE_PER_MINUTE));
  const rotate = useServerFn(rotateApiKey);
  const addCredits = useServerFn(addApiKeyCredits);

  const origin = typeof window !== "undefined" ? window.location.origin : "https://lookupdb.org";
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-api-keys"] });
  const copy = (t: string) => {
    void navigator.clipboard.writeText(t);
    toast.success("Copié dans le presse-papiers");
  };

  const createMut = useMutation({
    mutationFn: () => {
      const dailyCredits = Number.parseInt(credits, 10);
      if (!name.trim()) throw new Error("Indique un nom pour la clé.");
      if (!Number.isFinite(dailyCredits) || dailyCredits < 1 || dailyCredits > 100000) {
        throw new Error("Quota journalier invalide (entre 1 et 100 000).");
      }
      let duration_hours: number | null = null;
      if (preset === "custom") {
        const parsed = Number.parseInt(customValue, 10);
        if (!Number.isFinite(parsed) || parsed < 1) throw new Error("Durée personnalisée invalide.");
        duration_hours = customUnit === "days" ? parsed * 24 : parsed;
      } else {
        const found = API_KEY_DURATION_PRESETS.find((p) => p.id === preset);
        duration_hours = found ? found.hours : null;
      }
      const limits = readLimits(limitTypes, limitIps, limitRate);
      if (!limits) throw new Error("Corrige les limites avancées.");
      return create({
        data: { name: name.trim(), daily_credits: dailyCredits, duration_hours, note: note.trim() || null, ...limits },
      }).then((res) => ({ ...res, ...limits, daily_credits: dailyCredits }));
    },
    onSuccess: (res) => {
      setNewKey(res);
      setName("");
      setNote("");
      toast.success("Clé API créée");
      void refresh();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Création impossible"),
  });

  const updateMut = useMutation({
    mutationFn: (payload: UpdateApiKeyPayload) => update({ data: payload }),
    onSuccess: (_, vars) => {
      if (vars.remove) toast.success("Clé supprimée");
      else if (vars.extend_hours) toast.success("Durée prolongée");
      else if (vars.set_unlimited) toast.success("Clé passée en illimité");
      else if (vars.active !== undefined) toast.success(vars.active ? "Clé activée" : "Clé coupée");
      else toast.success("Clé mise à jour");
      void refresh();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Mise à jour impossible"),
  });

  const rotateMut = useMutation({
    mutationFn: (row: ApiKeyRow) =>
      rotate({ data: { id: row.id } }).then((res) => ({
        ...res,
        daily_credits: row.daily_credits,
        rate_per_minute: row.rate_per_minute,
        allowed_types: row.allowed_types,
        allowed_ips: row.allowed_ips,
        rotated: true,
      })),
    onSuccess: (res) => {
      setNewKey(res);
      toast.success("Nouvelle clé générée : l'ancienne ne fonctionne plus");
      void refresh();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Régénération impossible"),
  });

  const creditsMut = useMutation({
    mutationFn: (p: { id: string; amount: number }) => addCredits({ data: p }),
    onSuccess: (res) => {
      toast.success(`Crédits ajoutés : ${res.credits.toLocaleString("fr-FR")} disponibles aujourd'hui`);
      void refresh();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Ajout impossible"),
  });

  const stats = useMemo(() => {
    let active = 0;
    let expired = 0;
    let calls = 0;
    let remaining = 0;
    for (const k of data) {
      const st = getApiKeyStatus(k);
      if (st === "active" || st === "expiring_soon") {
        active += 1;
        remaining += k.credits;
      } else if (st === "expired") {
        expired += 1;
      }
      calls += k.total_calls;
    }
    return { total: data.length, active, expired, calls, remaining };
  }, [data]);

  const filtered = useMemo(
    () =>
      data.filter((k) => {
        const st = getApiKeyStatus(k);
        if (filter === "active") return st === "active" || st === "expiring_soon";
        if (filter === "expired") return st === "expired";
        if (filter === "disabled") return st === "disabled";
        return true;
      }),
    [data, filter],
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatBox label="Clés actives" value={stats.active} sub={`sur ${stats.total} créée${stats.total > 1 ? "s" : ""}`} />
        <StatBox label="Clés expirées" value={stats.expired} sub="refusées auto." />
        <StatBox label="Appels cumulés" value={stats.calls.toLocaleString("fr-FR")} sub="toutes clés" />
        <StatBox label="Crédits restants" value={stats.remaining.toLocaleString("fr-FR")} sub="aujourd'hui" />
      </div>

      <div className="panel space-y-4 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <KeyRound className="size-4 text-primary" /> Nouvelle clé API
          </h3>
          <span className="text-xs text-muted-foreground">Quota rechargé chaque jour à minuit</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-xs">
            <span className="text-muted-foreground">Nom du client ou projet</span>
            <input
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              placeholder="Ex : Bot Discord Paul"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-muted-foreground">Note interne (facultatif)</span>
            <input
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              placeholder="Ex : Abonnement Pro — payé LTC"
              maxLength={160}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="size-3.5" /> Durée de validité
            </span>
            <div className="flex flex-wrap gap-1.5">
              {API_KEY_DURATION_PRESETS.map((p) => (
                <Button
                  key={p.id}
                  type="button"
                  size="sm"
                  variant={preset === p.id ? "hero" : "surface"}
                  onClick={() => setPreset(p.id)}
                >
                  {p.label}
                </Button>
              ))}
              <Button
                type="button"
                size="sm"
                variant={preset === "custom" ? "hero" : "surface"}
                onClick={() => setPreset("custom")}
              >
                Personnalisée
              </Button>
            </div>
            {preset === "custom" && (
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="number"
                  min={1}
                  max={customUnit === "days" ? 3650 : 87600}
                  value={customValue}
                  onChange={(e) => setCustomValue(e.target.value)}
                  className="w-24 rounded-md border border-border bg-background px-2.5 py-1.5 text-sm font-mono"
                  aria-label="Durée personnalisée"
                />
                <select
                  value={customUnit}
                  onChange={(e) => setCustomUnit(e.target.value as "hours" | "days")}
                  className="rounded-md border border-border bg-background px-2.5 py-1.5 text-sm"
                  aria-label="Unité de durée"
                >
                  <option value="hours">Heures</option>
                  <option value="days">Jours</option>
                </select>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <span className="text-xs text-muted-foreground">Crédits autorisés par jour</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {CREDIT_PRESETS.map((val) => (
                <Button
                  key={val}
                  type="button"
                  size="sm"
                  variant={credits === String(val) ? "hero" : "surface"}
                  onClick={() => setCredits(String(val))}
                >
                  {val.toLocaleString("fr-FR")}/j
                </Button>
              ))}
              <input
                type="number"
                min={1}
                max={100000}
                value={credits}
                onChange={(e) => setCredits(e.target.value)}
                className="w-24 rounded-md border border-border bg-background px-2.5 py-1.5 text-sm font-mono"
                aria-label="Crédits par jour"
              />
            </div>
          </div>
        </div>

        <div className="space-y-3 rounded-md border border-border bg-background/40 p-3">
          <button
            type="button"
            className="flex w-full items-center justify-between gap-2 text-left text-xs font-medium text-foreground"
            aria-expanded={showLimits}
            onClick={() => setShowLimits((v) => !v)}
          >
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-primary" /> Limites avancées
            </span>
            <span className="text-muted-foreground">
              {limitTypes.length ? `${limitTypes.length} type${limitTypes.length > 1 ? "s" : ""}` : "tous les types"} · {limitRate || "?"}/min
              {limitIps.trim() ? " · IP filtrées" : ""} · {showLimits ? "Masquer" : "Modifier"}
            </span>
          </button>
          {showLimits && (
            <LimitsFields
              types={limitTypes}
              onTypes={setLimitTypes}
              ipText={limitIps}
              onIpText={setLimitIps}
              rateText={limitRate}
              onRateText={setLimitRate}
            />
          )}
        </div>

        <div className="flex justify-end">
          <Button type="button" variant="hero" disabled={createMut.isPending} onClick={() => createMut.mutate()}>
            <Plus className="size-4" /> {createMut.isPending ? "Création..." : "Générer la clé API"}
          </Button>
        </div>

        {newKey && (
          <div className="space-y-2 rounded-md border border-primary/50 bg-primary/5 p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-foreground">
                {newKey.rotated ? "Nouvelle clé (l'ancienne est coupée) — " : ""}Copiez cette clé maintenant — elle ne sera plus affichée :
              </span>
              <span className="text-xs text-muted-foreground">{formatRemainingDuration(newKey.expires_at)}</span>
            </div>
            <div className="flex items-center justify-between gap-2 rounded border border-border bg-background px-3 py-2 font-mono text-xs break-all">
              <span>{newKey.key}</span>
              <Button type="button" size="sm" variant="surface" onClick={() => copy(newKey.key)}>
                <Copy className="size-3.5" /> Copier
              </Button>
            </div>
            <Button type="button" size="sm" variant="hero" onClick={() => copy(buildClientMessage({ ...newKey, origin }))}>
              <MessageSquareText className="size-3.5" /> Copier le message prêt à envoyer
            </Button>
            <p className="text-xs text-muted-foreground">
              Le message contient la clé, le lien de la documentation, les crédits, la limite par minute et la date de fin.
            </p>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Clés enregistrées ({filtered.length})</h3>
          <div className="flex flex-wrap gap-1.5">
            {(["all", "active", "expired", "disabled"] as const).map((f) => (
              <Button key={f} type="button" size="sm" variant={filter === f ? "hero" : "surface"} onClick={() => setFilter(f)}>
                {f === "all" ? "Toutes" : f === "active" ? "Actives" : f === "expired" ? "Expirées" : "Coupées"}
              </Button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="panel p-6 text-center text-sm text-muted-foreground">Aucune clé dans cette catégorie.</div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((k) => (
              <ApiKeyCard
                key={k.id}
                row={k}
                expanded={editingId === k.id}
                onToggleExpand={() => setEditingId((prev) => (prev === k.id ? null : k.id))}
                onUpdate={(payload) => updateMut.mutate(payload)}
                onRotate={() => rotateMut.mutate(k)}
                onAddCredits={(amount) => creditsMut.mutate({ id: k.id, amount })}
                busy={updateMut.isPending || rotateMut.isPending || creditsMut.isPending}
              />
            ))}
          </div>
        )}
      </div>

      <ApiDocsCard origin={origin} />
    </div>
  );
}

function StatBox({ label, value, sub }: { label: string; value: string | number; sub: string }) {
  return (
    <div className="panel p-3.5">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 font-mono text-xl font-bold text-foreground">{value}</div>
      <div className="text-[11px] text-muted-foreground">{sub}</div>
    </div>
  );
}

function ApiKeyCard({
  row,
  expanded,
  onToggleExpand,
  onUpdate,
  onRotate,
  onAddCredits,
  busy,
}: {
  row: ApiKeyRow;
  expanded: boolean;
  onToggleExpand: () => void;
  onUpdate: (p: UpdateApiKeyPayload) => void;
  onRotate: () => void;
  onAddCredits: (amount: number) => void;
  busy: boolean;
}) {
  const [showUsage, setShowUsage] = useState(false);
  const [showLimits, setShowLimits] = useState(false);
  const [bonus, setBonus] = useState("10");
  const status = getApiKeyStatus(row);
  const badge = STATUS_BADGE[status];
  const ratio = row.daily_credits > 0 ? Math.min(100, Math.round((row.credits / row.daily_credits) * 100)) : 0;
  const [newQuota, setNewQuota] = useState(String(row.daily_credits));

  return (
    <div className="panel space-y-3 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-foreground">{row.name}</span>
            <code className="rounded bg-background px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
              {row.key_prefix}…
            </code>
            <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${badge.cls}`}>{badge.label}</span>
          </div>
          {row.note && <p className="text-xs text-muted-foreground">{row.note}</p>}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" /> {formatRemainingDuration(row.expires_at)}
            </span>
            <span>{row.total_calls.toLocaleString("fr-FR")} appels</span>
            <span>{row.rate_per_minute}/min</span>
            <span>{row.allowed_types?.length ? `${row.allowed_types.length} type${row.allowed_types.length > 1 ? "s" : ""} autorisé${row.allowed_types.length > 1 ? "s" : ""}` : "Tous les types"}</span>
            {row.allowed_ips?.length ? <span>{row.allowed_ips.length} IP autorisée{row.allowed_ips.length > 1 ? "s" : ""}</span> : null}
            <span>
              {row.last_used_at
                ? `Dernier appel : ${new Date(row.last_used_at).toLocaleDateString("fr-FR")}`
                : "Jamais utilisée"}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button type="button" size="sm" variant={showUsage ? "hero" : "surface"} onClick={() => setShowUsage((v) => !v)}>
            <BarChart3 className="size-3.5" /> Utilisation
          </Button>
          <Button type="button" size="sm" variant={showLimits ? "hero" : "surface"} onClick={() => setShowLimits((v) => !v)}>
            <ShieldCheck className="size-3.5" /> Limites
          </Button>
          <Button type="button" size="sm" variant="surface" onClick={onToggleExpand}>
            <Clock className="size-3.5" /> Durée & quota
          </Button>
          <Button
            type="button"
            size="sm"
            variant="surface"
            disabled={busy}
            onClick={() => {
              if (confirm(`Régénérer la clé « ${row.name} » ? L'ancienne cessera de fonctionner tout de suite.`)) onRotate();
            }}
          >
            <RefreshCw className="size-3.5" /> Régénérer
          </Button>
          <Button
            type="button"
            size="sm"
            variant="surface"
            disabled={busy}
            aria-label={row.active ? "Couper la clé" : "Activer la clé"}
            onClick={() => onUpdate({ id: row.id, active: !row.active })}
          >
            <Power className="size-3.5" /> {row.active ? "Couper" : "Activer"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="surface"
            disabled={busy}
            aria-label="Supprimer la clé"
            onClick={() => {
              if (confirm(`Supprimer définitivement la clé « ${row.name} » ?`)) onUpdate({ id: row.id, remove: true });
            }}
          >
            <Trash2 className="size-3.5 text-destructive" />
          </Button>
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex justify-between text-[11px] text-muted-foreground">
          <span>Quota du jour</span>
          <span className="font-mono text-foreground">
            {row.credits.toLocaleString("fr-FR")} / {row.daily_credits.toLocaleString("fr-FR")}
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary transition-all" style={{ width: `${ratio}%` }} />
        </div>
      </div>

      {expanded && (
        <div className="flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted-foreground">Prolonger :</span>
            {EXTEND_OPTIONS.map((opt) => (
              <Button
                key={opt.label}
                type="button"
                size="sm"
                variant="surface"
                disabled={busy}
                onClick={() => onUpdate({ id: row.id, extend_hours: opt.hours })}
              >
                {opt.label}
              </Button>
            ))}
            <Button
              type="button"
              size="sm"
              variant="surface"
              disabled={busy}
              onClick={() => onUpdate({ id: row.id, set_unlimited: true })}
            >
              <InfinityIcon className="size-3.5" /> Illimité
            </Button>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={1}
              max={100000}
              value={newQuota}
              onChange={(e) => setNewQuota(e.target.value)}
              className="w-24 rounded-md border border-border bg-background px-2 py-1 text-xs font-mono"
              aria-label="Nouveau quota journalier"
            />
            <Button
              type="button"
              size="sm"
              variant="hero"
              disabled={busy}
              onClick={() => {
                const parsed = Number.parseInt(newQuota, 10);
                if (!Number.isFinite(parsed) || parsed < 1 || parsed > 100000) {
                  toast.error("Quota invalide (1 à 100 000).");
                  return;
                }
                onUpdate({ id: row.id, daily_credits: parsed });
              }}
            >
              Appliquer/j
            </Button>
          </div>
        </div>
      )}

      {expanded && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-3">
          <span className="text-xs text-muted-foreground">Crédits bonus pour aujourd'hui :</span>
          <input
            type="number"
            min={1}
            max={100000}
            value={bonus}
            onChange={(e) => setBonus(e.target.value)}
            className="w-24 rounded-md border border-border bg-background px-2 py-1 text-xs font-mono"
            aria-label="Crédits bonus à ajouter"
          />
          <Button
            type="button"
            size="sm"
            variant="surface"
            disabled={busy}
            onClick={() => {
              const parsed = Number.parseInt(bonus, 10);
              if (!Number.isFinite(parsed) || parsed < 1 || parsed > 100000) {
                toast.error("Montant invalide (1 à 100 000).");
                return;
              }
              onAddCredits(parsed);
            }}
          >
            <Coins className="size-3.5" /> Ajouter
          </Button>
          <span className="text-[11px] text-muted-foreground">S'ajoute au solde du jour sans changer le quota journalier.</span>
        </div>
      )}

      {showLimits && (
        <KeyLimitsEditor
          row={row}
          busy={busy}
          onSave={(limits) => onUpdate({ id: row.id, ...limits })}
        />
      )}
      {showUsage && <KeyUsagePanel keyId={row.id} />}
    </div>
  );
}
