import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bell, Check, CreditCard, Loader2, Save, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { formatEur } from "@/lib/payments";
import { getAdminPaymentData, reviewPaymentOrder, saveAdminPaymentSettings } from "@/lib/payments.functions";

export function PaymentsPanel() {
  const queryClient = useQueryClient();
  const loadFn = useServerFn(getAdminPaymentData);
  const saveFn = useServerFn(saveAdminPaymentSettings);
  const reviewFn = useServerFn(reviewPaymentOrder);

  const q = useQuery({ queryKey: ["admin-payments"], queryFn: () => loadFn({}) });

  const [ltcAddress, setLtcAddress] = useState("");
  const [ltcDiscountPct, setLtcDiscountPct] = useState(10);
  const [paypalUrl, setPaypalUrl] = useState("");
  const [cardUrl, setCardUrl] = useState("");
  const [alertOnOrder, setAlertOnOrder] = useState(true);
  const [alertOnSignup, setAlertOnSignup] = useState(true);
  const [alertOnModuleDown, setAlertOnModuleDown] = useState(true);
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

  const orders = (q.data?.orders ?? []).filter((o) => !onlyPending || o.status === "pending");
  const pendingCount = (q.data?.orders ?? []).filter((o) => o.status === "pending").length;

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
            <label className="block space-y-1">
              <span className="text-muted-foreground">Lien paiement par carte (ex : lien sécurisé)</span>
              <Input value={cardUrl} onChange={(e) => setCardUrl(e.target.value)} placeholder="https://..." className="font-mono text-xs" />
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
                    <span className="font-mono text-xs text-muted-foreground">{formatEur(Number(o.amount_eur))} · {o.method}</span>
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
    </div>
  );
}