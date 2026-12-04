import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useId, useState } from "react";
import { AlertCircle, ChevronDown, Coins, Loader2, Search, ShieldCheck } from "lucide-react";
import { SiDiscord } from "react-icons/si";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { privateQueryKey } from "@/lib/account-access";
import { getDiscordV2Config, runDiscordV2 } from "@/lib/discord-v2.functions";

export function DiscordV2Panel({ userId }: { userId: string }) {
  const consentId = useId();
  const queryClient = useQueryClient();
  const configFn = useServerFn(getDiscordV2Config);
  const lookup = useServerFn(runDiscordV2);
  const [consent, setConsent] = useState(false);
  const config = useQuery({
    queryKey: privateQueryKey("discord-v2", userId),
    queryFn: () => configFn({}),
    refetchInterval: 30000,
    retry: false,
  });
  const settings = config.data;
  const mutation = useMutation({
    mutationFn: () => {
      if (!settings) throw new Error("Configuration du module indisponible.");
      return lookup({
        data: {
          requestId: crypto.randomUUID(),
          consent: true,
          expectedPriceCredits: settings.priceCredits,
          expectedChargeEmpty: settings.chargeEmpty,
        },
      });
    },
    retry: false,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: privateQueryKey("account", userId) });
      queryClient.invalidateQueries({ queryKey: privateQueryKey("discord-v2", userId) });
    },
  });
  const resetLookup = mutation.reset;
  useEffect(() => {
    setConsent(false);
    resetLookup();
  }, [settings?.linkedDiscordId, resetLookup]);
  const blocked = settings?.availability.state === "blocked";
  const canSearch = Boolean(
    settings?.enabled && settings.configured && settings.linkedDiscordId && consent && !blocked,
  );
  const result = mutation.data;
  const profile = result?.profile;

  return (
    <details className="panel group mb-5 overflow-hidden border-border/50">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 p-4 marker:content-none sm:p-5 [&::-webkit-details-marker]:hidden">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border/50 bg-surface/70 text-primary-glow">
          <SiDiscord className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold tracking-tight">Discord V2</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Consulter le profil de mon compte Discord vérifié
          </p>
        </div>
        {settings && (
          <span className="rounded-md border border-border/50 px-2 py-1 text-[11px] text-muted-foreground">
            {settings.enabled ? "Activé" : "Désactivé"}
          </span>
        )}
        <ChevronDown
          className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div className="space-y-5 border-t border-border/40 p-4 sm:p-5">
        {config.isLoading && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
            <Loader2 className="size-4 animate-spin" />
            Chargement du module…
          </p>
        )}
        {config.isError && (
          <p className="text-sm text-destructive" role="alert">
            {config.error instanceof Error
              ? config.error.message
              : "Impossible de charger Discord V2."}
          </p>
        )}
        {settings && (
          <>
            <div className="flex flex-col gap-3 rounded-lg border border-border/40 bg-surface/40 p-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">
                  {blocked ? "Appels temporairement suspendus" : "Disponibilité non vérifiée"}
                </p>
                <p>{settings.availability.reason}</p>
                {settings.availability.retryAt && (
                  <p>
                    Nouvel essai à partir du{" "}
                    {new Date(settings.availability.retryAt).toLocaleString("fr-FR")}.
                  </p>
                )}
              </div>
              <span className="flex shrink-0 items-center gap-1.5 text-sm">
                <Coins className="size-4 text-primary-glow" />
                {settings.priceCredits} crédit{settings.priceCredits === 1 ? "" : "s"} / recherche
              </span>
            </div>
            {!settings.enabled && (
              <p className="text-sm text-muted-foreground">
                Ce module est désactivé par l’administrateur.
              </p>
            )}
            {settings.enabled && !settings.configured && (
              <p className="text-sm text-warning">Le module attend sa configuration serveur.</p>
            )}
            {!settings.linkedDiscordId ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/40 p-3">
                <p className="text-sm text-muted-foreground">
                  Relie ton compte Discord pour confirmer qu’il t’appartient.
                </p>
                <Button asChild variant="surface" size="sm">
                  <Link to="/compte">Relier mon Discord</Link>
                </Button>
              </div>
            ) : (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  if (canSearch && !mutation.isPending) mutation.mutate();
                }}
                className="space-y-4"
              >
                <div className="flex items-start gap-2 text-sm">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary-glow" />
                  <div>
                    <p>Compte autorisé</p>
                    <p className="mt-0.5 break-all font-mono text-xs text-muted-foreground">
                      {settings.linkedDiscordId}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Checkbox
                    id={consentId}
                    checked={consent}
                    disabled={mutation.isPending}
                    onCheckedChange={(value) => setConsent(value === true)}
                    className="mt-0.5"
                  />
                  <label
                    htmlFor={consentId}
                    className="cursor-pointer text-sm leading-5 text-muted-foreground"
                  >
                    J’autorise cette consultation de mon profil Discord auprès du fournisseur Arès.
                  </label>
                </div>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="max-w-xl text-xs leading-5 text-muted-foreground">
                    {settings.chargeEmpty
                      ? "Une réponse valide sans résultat est facturée."
                      : "Aucun crédit facturé si aucun profil n’est disponible."}{" "}
                    Les erreurs fournisseur sont remboursées.
                  </p>
                  <Button
                    type="submit"
                    variant="hero"
                    disabled={!canSearch || mutation.isPending}
                    className="h-auto min-h-10 w-full whitespace-normal text-center sm:w-auto"
                  >
                    {mutation.isPending ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Search className="size-4" />
                    )}
                    {mutation.isPending
                      ? "Recherche en cours…"
                      : `Consulter · ${settings.priceCredits} crédit${settings.priceCredits === 1 ? "" : "s"}`}
                  </Button>
                </div>
              </form>
            )}
          </>
        )}
        {mutation.isError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/25 bg-destructive/10 p-3 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>
              {mutation.error instanceof Error
                ? mutation.error.message
                : "La recherche n’a pas abouti."}
            </span>
          </div>
        )}
        {result && (
          <div aria-live="polite" className="rounded-lg border border-border/50 p-4">
            {profile ? (
              <>
                <div className="mb-4 flex items-center gap-3">
                  {profile.avatarUrl && (
                    <img
                      src={profile.avatarUrl}
                      alt="Avatar de mon compte Discord"
                      width={48}
                      height={48}
                      referrerPolicy="no-referrer"
                      className="size-12 rounded-lg object-cover"
                    />
                  )}
                  <h3 className="min-w-0 break-words font-semibold">
                    {profile.displayName || profile.username || "Mon profil Discord"}
                  </h3>
                </div>
                <dl className="grid gap-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-muted-foreground">Identifiant Discord</dt>
                    <dd className="mt-1 break-all font-mono">{profile.userId}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Pseudo</dt>
                    <dd className="mt-1 break-words">{profile.username || "Non disponible"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Nom affiché</dt>
                    <dd className="mt-1 break-words">{profile.displayName || "Non disponible"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Création du compte</dt>
                    <dd className="mt-1">
                      {profile.accountCreatedAt
                        ? new Date(profile.accountCreatedAt).toLocaleDateString("fr-FR")
                        : "Non disponible"}
                    </dd>
                  </div>
                  {profile.badges.length > 0 && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-muted-foreground">Badges</dt>
                      <dd className="mt-2 flex flex-wrap gap-2">
                        {profile.badges.map((badge, index) => (
                          <span
                            key={`${index}-${badge}`}
                            className="max-w-full break-words rounded-md border border-border/50 px-2 py-1 text-xs"
                          >
                            {badge}
                          </span>
                        ))}
                      </dd>
                    </div>
                  )}
                </dl>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Aucun profil disponible pour cette consultation.
              </p>
            )}
            <p className="mt-4 border-t border-border/40 pt-3 text-xs text-muted-foreground">
              {result.chargedCredits} crédit{result.chargedCredits === 1 ? "" : "s"} utilisé
              {result.chargedCredits === 1 ? "" : "s"} · Solde : {result.creditsLeft} crédits
            </p>
          </div>
        )}
      </div>
    </details>
  );
}
