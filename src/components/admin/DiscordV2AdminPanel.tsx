import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useId, useState } from "react";
import { AlertCircle, Loader2, Save, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { privateQueryKey } from "@/lib/account-access";
import { getDiscordV2Admin, saveDiscordV2Settings } from "@/lib/discord-v2.functions";

type SettingsDraft = {
  enabled: boolean;
  priceCredits: string;
  chargeEmpty: boolean;
  requestsPerMinute: string;
};

export function DiscordV2AdminPanel({ userId }: { userId: string }) {
  const priceId = useId();
  const rateId = useId();
  const queryClient = useQueryClient();
  const load = useServerFn(getDiscordV2Admin);
  const save = useServerFn(saveDiscordV2Settings);
  const query = useQuery({
    queryKey: privateQueryKey("discord-v2-admin", userId),
    queryFn: () => load({}),
    refetchInterval: 30000,
    retry: false,
  });
  const [draft, setDraft] = useState<SettingsDraft | null>(null);
  const form = draft ?? {
    enabled: query.data?.enabled ?? false,
    priceCredits: String(query.data?.priceCredits ?? 1),
    chargeEmpty: query.data?.chargeEmpty ?? false,
    requestsPerMinute: String(query.data?.requestsPerMinute ?? 120),
  };
  const dirty = draft !== null;
  const [saved, setSaved] = useState(false);

  const mutation = useMutation({
    mutationFn: () =>
      save({
        data: {
          ...form,
          priceCredits: Number(form.priceCredits),
          requestsPerMinute: Number(form.requestsPerMinute),
        },
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: privateQueryKey("discord-v2-admin", userId),
      });
      queryClient.invalidateQueries({ queryKey: ["discord-v2"] });
      setDraft(null);
      setSaved(true);
    },
  });

  function change<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setDraft((current) => ({ ...(current ?? form), [key]: value }));
    setSaved(false);
    mutation.reset();
  }

  if (query.isLoading)
    return (
      <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground" role="status">
        <Loader2 className="size-4 animate-spin" />
        Chargement de Discord V2…
      </p>
    );
  if (query.isError || !query.data)
    return (
      <p className="mt-6 text-sm text-destructive" role="alert">
        {query.error instanceof Error ? query.error.message : "Impossible de charger Discord V2."}
      </p>
    );

  const config = query.data;
  return (
    <div className="mt-4 space-y-5">
      <div className="panel space-y-5 p-4 sm:p-6">
        <div className="flex items-center gap-3">
          <ShieldCheck className="size-5 text-primary-glow" />
          <div>
            <h2 className="text-lg font-bold tracking-tight">Discord V2</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Profil du compte Discord relié et vérifié par son propriétaire.
            </p>
          </div>
        </div>
        <div className="rounded-lg border border-border/50 bg-surface/40 p-4 text-sm">
          <p className="font-medium">
            Clé serveur : {config.configured ? "configurée" : "absente"}
          </p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Enregistre la clé dans les secrets du backend sous <code>DISCORD_V2_API_KEY</code>. Sa
            valeur ne peut pas être consultée ni modifiée dans ce panneau.
          </p>
        </div>
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            mutation.mutate();
          }}
        >
          <label className="flex items-center justify-between gap-4 rounded-lg border border-border/40 p-4">
            <span className="text-sm">
              <span className="block font-medium">Activer Discord V2</span>
              <span className="mt-1 block text-xs text-muted-foreground">
                Autoriser les nouvelles consultations.
              </span>
            </span>
            <Switch
              aria-label="Activer Discord V2"
              checked={form.enabled}
              disabled={mutation.isPending || (!config.configured && !form.enabled)}
              onCheckedChange={(enabled) => change("enabled", enabled)}
            />
          </label>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={priceId}>Prix d’une recherche en crédits</Label>
              <Input
                id={priceId}
                type="number"
                min="0"
                max="10000"
                step="1"
                inputMode="numeric"
                required
                value={form.priceCredits}
                disabled={mutation.isPending}
                onChange={(event) => change("priceCredits", event.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Le prix affiché est validé et débité côté serveur.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor={rateId}>Limite fournisseur par minute</Label>
              <Input
                id={rateId}
                type="number"
                min="1"
                max="600"
                step="1"
                inputMode="numeric"
                required
                value={form.requestsPerMinute}
                disabled={mutation.isPending}
                onChange={(event) => change("requestsPerMinute", event.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                À aligner sur l’offre Arès. Les limites du fournisseur restent applicables.
              </p>
            </div>
          </div>
          <label className="flex items-center justify-between gap-4 rounded-lg border border-border/40 p-4">
            <span className="text-sm">
              <span className="block font-medium">Facturer les réponses sans profil</span>
              <span className="mt-1 block text-xs text-muted-foreground">
                Les erreurs fournisseur sont toujours remboursées.
              </span>
            </span>
            <Switch
              aria-label="Facturer les réponses sans profil"
              checked={form.chargeEmpty}
              disabled={mutation.isPending}
              onCheckedChange={(chargeEmpty) => change("chargeEmpty", chargeEmpty)}
            />
          </label>
          {mutation.isError && (
            <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              {mutation.error instanceof Error
                ? mutation.error.message
                : "L’enregistrement a échoué."}
            </p>
          )}
          {saved && (
            <p role="status" className="text-sm text-success">
              Réglages enregistrés.
            </p>
          )}
          <Button
            type="submit"
            variant="hero"
            className="w-full sm:w-auto"
            disabled={mutation.isPending || !dirty}
          >
            {mutation.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
            Enregistrer
          </Button>
        </form>
      </div>
      <div className="panel space-y-2 p-4 sm:p-6">
        <h3 className="font-semibold">Disponibilité de l’API</h3>
        <p className="text-sm text-muted-foreground">
          {config.availability.state === "blocked"
            ? "Appels temporairement suspendus"
            : "Disponibilité non vérifiée"}
        </p>
        <p className="text-xs text-muted-foreground">{config.availability.reason}</p>
        {config.availability.retryAt && (
          <p className="text-xs text-muted-foreground">
            Nouvel essai à partir du {new Date(config.availability.retryAt).toLocaleString("fr-FR")}
            .
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          État actualisé toutes les 30 secondes. Aucun endpoint de santé n’est documenté par le
          fournisseur.
        </p>
      </div>
    </div>
  );
}
