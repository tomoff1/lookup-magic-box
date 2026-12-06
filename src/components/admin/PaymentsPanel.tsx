import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Activity, Bell, Check, CreditCard, Loader2, RefreshCw, Save, ShieldAlert, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { formatAccountAgeFr } from "@/lib/discord-guard";
import { formatEur, paymentMethodLabel } from "@/lib/payments";
import { checkModulesHealthNow, getAdminPaymentData, reviewPaymentOrder, runDiscordGuardNow, saveAdminPaymentSettings } from "@/lib/payments.functions";

export function PaymentsPanel() {
  const queryClient = useQueryClient();
  const loadFn = useServerFn(getAdminPaymentData);
  const saveFn = useServerFn(saveAdminPaymentSettings);
  const reviewFn = useServerFn(reviewPaymentOrder);
  const scanDiscordFn = useServerFn(runDiscordGuardNow);
  const checkModulesFn = useServerFn(checkModulesHealthNow);

  const q = useQuery({ queryKey: ["admin-payments"], queryFn: () => loadFn({}) });

  const [ltcAddress, setLtcAddress] = useState("");
  const [ltcDiscountPct, setLtcDiscountPct] = useState(10);
  const [paypalUrl, setPaypalUrl] = useState("");
  const [cardUrl, setCardUrl] = useState("");
  const [alertOnOrder, setAlertOnOrder] = useState(true);
  const [alertOnSignup, setAlertOnSignup] = useState(true);
  const [alertOnModuleDown, setAlertOnModuleDown] = useState(true);
  const [discordGuardEnabled, setDiscordGuardEnabled] = useState(true);
  const [discordGuardMinAgeDays, setDiscordGuardMinAgeDays] = useState(7);
  const [discordGuardChannelId, setDiscordGuardChannelId] = useState("");
  const [onlyPending, setOnlyPending] = useState(true);

  useEffect(() => {
    const s = q.data?.settings;
    if (!s) return;
    setLtcAddress(s.ltc_address);
    setLtcDiscountPct(s.ltc_discount_pct);
    setPaypalUrl(s.paypal_url);
    setCardUrl(s.card_url);
    setAlertOnOrder(s.alert_on_order);
    setAlertOnSignup(s.alert_on_signup);
    setAlertOnModuleDown(s.alert_on_module_down);
    setDiscordGuardEnabled(s.discord_guard_enabled);
    setDiscordGuardMinAgeDays(s.discord_guard_min_age_days);
    setDiscordGuardChannelId(s.discord_guard_channel_id);
  }, [q.data?.settings]);

  const save = useMutation({
    mutationFn: () =>
      saveFn({
        data: {
          ltcAddress,
          ltcDiscountPct: Number(ltcDiscountPct) || 0,
          paypalUrl,
          cardUrl,
          alertOnOrder,
          alertOnSignup,
          alertOnModuleDown,
          discordGuardEnabled,
          discordGuardMinAgeDays: Math.max(1, Math.min(365, Number(discordGuardMinAgeDays) || 7)),
          discordGuardChannelId: discordGuardChannelId.trim(),
        },
      }),
    onSuccess: () => {
      toast.success("Réglages enregistrés");
      queryClient.invalidateQueries({ queryKey: ["admin-payments"] });
      queryClient.invalidateQueries({ queryKey: ["public-payment-config"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const review = useMutation({
    mutationFn: (v: { orderId: string; action: "approve" | "reject" }) => reviewFn({ data: v }),
    onSuccess: (_, v) => {
      toast.success(v.action === "approve" ? "Commande validée et crédits ajoutés" : "Commande refusée");
      queryClient.invalidateQueries({ queryKey: ["admin-payments"] });
      queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const scanDiscord = useMutation({
    mutationFn: () => scanDiscordFn({}),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["admin-payments"] });
      if (!res.ok) {
        toast.error(res.error || "Vérification Discord impossible");
        return;
      }
      toast.success(
        res.alerted > 0
          ? `${res.alerted} compte(s) récent(s) détecté(s) sur ${res.checked} membres`
          : `Aucun nouveau compte récent détecté (${res.checked} membres vérifiés)`,
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const checkModules = useMutation({
    mutationFn: () => checkModulesFn({}),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["admin-payments"] });
      if (res.newlyDown.length > 0) {
        toast.warning(`Modules en panne détectés : ${res.newlyDown.join(", ")}${res.alerted ? " (alerte Telegram envoyée)" : ""}`);
      } else if (res.recovered.length > 0) {
        toast.success(`Modules rétablis : ${res.recovered.join(", ")}${res.alerted ? " (notification Telegram envoyée)" : ""}`);
      } else if (res.downModules.length > 0) {
        toast.info(`${res.downModules.length} module(s) toujours hors ligne : ${res.downModules.join(", ")}`);
      } else {
        toast.success(`Tous les ${res.totalModules} modules sont opérationnels.`);
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const orders = (q.data?.orders ?? []).filter((o) => !onlyPending || o.status === "pending");
  const pendingCount = (q.data?.orders ?? []).filter((o) => o.status === "pending").length;
  const discordAlerts = q.data?.discordAlerts ?? [];
  const guardError = q.data?.settings?.discord_guard_last_error ?? "";
  const guardLastCheck = q.data?.settings?.discord_guard_last_check_at;
  const downModules = q.data?.settings?.last_down_modules ?? [];

  return (
    <div className="mt-4 space-y-6">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel space-y-3 p-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <CreditCard className="size-4 text-primary" /> Coordonnées de paiement
          </div>
          <div className="space-y-2.5 text-xs">
            <label className="block space-y-1">
              <span className="text-muted-foreground">Adresse Litecoin (LTC)</span>
              <Input value={ltcAddress} onChange={(e) => setLtcAddress(e.target.value)} placeholder="ltc1q..." className="font-mono text-xs" />
            </label>
            <label className="block space-y-1">
              <span className="text-muted-foreground">Réduction Litecoin (%)</span>
              <Input type="number" min={0} max={50} value={ltcDiscountPct} onChange={(e) => setLtcDiscountPct(Number(e.target.value))} className="w-28 font-mono text-xs" />
            </label>
            <label className="block space-y-1">
              <span className="text-muted-foreground">Lien PayPal.me</span>
              <Input value={paypalUrl} onChange={(e) => setPaypalUrl(e.target.value)} placeholder="https://www.paypal.me/..." className="font-mono text-xs" />
            </label>
          </div>
        </div>

        <div className="panel flex flex-col justify-between p-5">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Bell className="size-4 text-primary" /> Alertes Telegram (Admin)
            </div>
            <p className="text-xs text-muted-foreground">
              Ton bot Telegram t'envoie un message instantané sur ton compte admin quand ces événements arrivent :
            </p>
            <div className="space-y-3 text-sm">
              <label className="flex items-center justify-between gap-3">
                <span>Nouvelle commande / paiement</span>
                <Switch checked={alertOnOrder} onCheckedChange={setAlertOnOrder} />
              </label>
              <label className="flex items-center justify-between gap-3">
                <span>Nouvelle inscription</span>
                <Switch checked={alertOnSignup} onCheckedChange={setAlertOnSignup} />
              </label>
              <label className="flex items-center justify-between gap-3">
                <span>Module qui tombe en panne</span>
                <Switch checked={alertOnModuleDown} onCheckedChange={setAlertOnModuleDown} />
              </label>
              <label className="flex items-center justify-between gap-3">
                <span>Nouveau membre Discord avec compte récent</span>
                <Switch checked={discordGuardEnabled} onCheckedChange={setDiscordGuardEnabled} />
              </label>
            </div>
            <div className="grid gap-2.5 border-t border-border/50 pt-3 text-xs sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-muted-foreground">Alerter si compte Discord &lt; (jours)</span>
                <Input type="number" min={1} max={365} value={discordGuardMinAgeDays} onChange={(e) => setDiscordGuardMinAgeDays(Number(e.target.value))} className="font-mono text-xs" />
              </label>
              <label className="block space-y-1">
                <span className="text-muted-foreground">Salon Discord d'alerte (optionnel)</span>
                <Input value={discordGuardChannelId} onChange={(e) => setDiscordGuardChannelId(e.target.value)} placeholder="ID du salon privé (sinon Telegram)" className="font-mono text-xs" />
              </label>
            </div>
          </div>
          <Button variant="hero" className="mt-5 w-full" disabled={save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            Enregistrer les réglages
          </Button>
        </div>
      </div>

      <div className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Activity className="size-4 text-primary" /> Surveillance des modules (alertes Telegram)
          </div>
          <Button size="sm" variant="surface" disabled={checkModules.isPending} onClick={() => checkModules.mutate()}>
            {checkModules.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
            Vérifier les modules maintenant
          </Button>
        </div>
        <div className="px-5 py-4 text-xs text-muted-foreground">
          {downModules.length === 0 ? (
            <span className="text-success">Aucun module signalé en panne actuellement. Vérification automatique toutes les 5 minutes.</span>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-destructive font-semibold">En panne :</span>
              {downModules.map((m) => (
                <span key={m} className="rounded-full border border-destructive/40 bg-destructive/10 px-2.5 py-0.5 font-mono text-destructive">
                  {m}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-5 py-4">
          <div className="text-sm font-semibold">
            Commandes de crédits {pendingCount > 0 && <span className="ml-2 rounded-full bg-warning/15 px-2 py-0.5 font-mono text-xs text-warning">{pendingCount} en attente</span>}
          </div>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <Switch checked={onlyPending} onCheckedChange={setOnlyPending} />
            En attente uniquement
          </label>
        </div>
        {q.isPending ? (
          <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Chargement…
          </div>
        ) : orders.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Aucune commande à afficher.</div>
        ) : (
          <div className="divide-y divide-border/50">
            {orders.map((o) => (
              <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{o.user_label}</span>
                    <span className="font-mono text-xs text-primary">+{o.credits} crédits</span>
                    <span className="font-mono text-xs text-muted-foreground">{formatEur(Number(o.amount_eur))} · {paymentMethodLabel(o.method)}{o.method === "oxapay" && o.status === "pending" ? " · validation automatique en attente" : ""}</span>
                  </div>
                  <div className="font-mono text-xs text-muted-foreground">
                    Note : {o.reference_code} {o.txid && `· TXID : ${o.txid}`} · {new Date(o.created_at).toLocaleString("fr-FR")}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {o.status === "pending" ? (
                    <>
                      <Button size="sm" variant="default" className="bg-success text-success-foreground hover:bg-success/90" disabled={review.isPending} onClick={() => review.mutate({ orderId: o.id, action: "approve" })}>
                        <Check className="size-3.5" /> Valider
                      </Button>
                      <Button size="sm" variant="surface" disabled={review.isPending} onClick={() => review.mutate({ orderId: o.id, action: "reject" })}>
                        <X className="size-3.5" /> Refuser
                      </Button>
                    </>
                  ) : (
                    <span className={`rounded-full px-2.5 py-1 font-mono text-xs ${o.status === "approved" ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive"}`}>
                      {o.status === "approved" ? "Validée" : "Refusée"}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <ShieldAlert className="size-4 text-warning" /> Surveillance comptes Discord récents
          </div>
          <Button size="sm" variant="surface" disabled={scanDiscord.isPending} onClick={() => scanDiscord.mutate()}>
            {scanDiscord.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
            Vérifier maintenant
          </Button>
        </div>
        {guardError && (
          <div className="border-b border-warning/30 bg-warning/10 px-5 py-3 text-xs text-warning">
            {guardError} Active <b>Server Members Intent</b> dans le portail Discord Developer (onglet Bot → Privileged Gateway Intents), puis clique sur « Vérifier maintenant ».
          </div>
        )}
        {discordAlerts.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted-foreground">
            Aucun compte Discord récent détecté pour l'instant.{guardLastCheck ? ` Dernière vérif : ${new Date(guardLastCheck).toLocaleString("fr-FR")}.` : ""}
          </div>
        ) : (
          <div className="divide-y divide-border/50">
            {discordAlerts.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-foreground">{a.display_name || a.username}</span>
                    <span className="font-mono text-muted-foreground">@{a.username}</span>
                    <span className="rounded-full bg-warning/15 px-2 py-0.5 font-mono text-warning">
                      Âge : {formatAccountAgeFr(a.account_age_hours)}
                    </span>
                  </div>
                  <div className="font-mono text-muted-foreground">
                    ID : {a.discord_user_id} · Créé le {new Date(a.account_created_at).toLocaleDateString("fr-FR")} · Arrivé le {new Date(a.joined_at).toLocaleString("fr-FR")}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                  {a.notified_telegram && <span className="rounded bg-primary/15 px-2 py-0.5 text-primary">Telegram</span>}
                  {a.notified_discord && <span className="rounded bg-primary/15 px-2 py-0.5 text-primary">Discord</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}