import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Clock3, Copy, ExternalLink, KeyRound, Loader2, LockKeyhole, RefreshCw, ShieldCheck } from "lucide-react";
import { SiLitecoin, SiPaypal } from "react-icons/si";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAccountSession } from "@/components/site/AccountSessionBoundary";
import { privateQueryKey } from "@/lib/account-access";
import { computeFinalPrice, formatEur, formatReferenceCode, type CreditPack, type PaymentMethod } from "@/lib/payments";
import { createPaymentOrder, getPublicPaymentConfig } from "@/lib/payments.functions";

interface CheckoutModalProps {
  pack: CreditPack;
  userLabel: string;
  onClose: () => void;
}

export function CheckoutModal({ pack, userLabel, onClose }: CheckoutModalProps) {
  const { user } = useAccountSession();
  const queryClient = useQueryClient();
  const getConfig = useServerFn(getPublicPaymentConfig);
  const createOrder = useServerFn(createPaymentOrder);
  const [method, setMethod] = useState<PaymentMethod>("litecoin");
  const [step, setStep] = useState<"method" | "payment" | "sent">("method");
  const [txid, setTxid] = useState("");
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const configQ = useQuery({ queryKey: ["public-payment-config"], queryFn: () => getConfig(), staleTime: 60_000 });
  const config = configQ.data;
  const finalEur = computeFinalPrice(pack.priceEur, method, config?.ltcDiscountPct ?? 10);
  const available = method === "litecoin" ? !!config?.ltcAddress : !!config?.paypalUrl;
  const refCode = formatReferenceCode(userLabel);
  const submit = useMutation({
    mutationFn: () => createOrder({ data: { packId: pack.id, method, txid } }),
    onSuccess: () => {
      setStep("sent");
      if (user) void queryClient.invalidateQueries({ queryKey: privateQueryKey("my-payment-orders", user.id) });
      toast.success("Commande enregistrée, en attente de vérification.");
    },
  });

  async function copy(value: string, key: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      toast.success("Copié dans le presse-papiers");
      setTimeout(() => setCopiedField(current => current === key ? null : current), 1800);
    } catch {
      toast.error("Copie indisponible. Sélectionne le texte pour le copier.");
    }
  }

  function copyButton(value: string, key: string, label: string) {
    return <Button type="button" variant="ghost" size="icon" className="shrink-0" aria-label={label} title={label} onClick={() => void copy(value, key)}>
      {copiedField === key ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}
    </Button>;
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !submit.isPending) onClose(); }}>
      <DialogContent className="max-h-[92dvh] w-[calc(100%-2rem)] max-w-3xl gap-0 overflow-y-auto rounded-lg border-border bg-card p-0" onEscapeKeyDown={event => { if (submit.isPending) event.preventDefault(); }} onInteractOutside={event => { if (submit.isPending) event.preventDefault(); }}>
        <div className="border-b border-border px-5 pb-5 pt-6 sm:px-7">
          <div className="mb-3 flex items-center gap-2 font-mono text-xs text-muted-foreground"><LockKeyhole className="size-3.5" /> LOOKUPDB / PAIEMENT</div>
          <DialogTitle className="pr-8 text-2xl font-semibold tracking-normal">{step === "sent" ? "Commande enregistrée" : "Finalisez votre commande"}</DialogTitle>
          <DialogDescription className="mt-2">{step === "sent" ? "Votre paiement est en attente de vérification par l’équipe." : "Pack de crédits sans abonnement ni renouvellement automatique."}</DialogDescription>
          <ol aria-label="Étapes du paiement" className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs">
            {["Moyen de paiement", "Paiement", "Vérification"].map((label, index) => {
              const current = step === "method" ? 0 : step === "payment" ? 1 : 2;
              return <li key={label} aria-current={current === index ? "step" : undefined} className={`flex items-center gap-2 ${index <= current ? "text-foreground" : "text-muted-foreground"}`}><span className={`grid size-5 shrink-0 place-items-center rounded-full border font-mono text-[10px] ${index < current ? "border-success bg-success/10 text-success" : "border-border"}`}>{index < current ? <Check className="size-3" /> : index + 1}</span>{label}</li>;
            })}
          </ol>
        </div>

        <div className="grid sm:grid-cols-[1fr_250px]">
          <div className="min-w-0 p-5 sm:p-7">
            {step === "method" && <>
              <h3 className="mb-4 text-xs font-semibold uppercase text-muted-foreground">Moyen de paiement</h3>
              {configQ.isPending ? <div role="status" className="flex min-h-40 items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Chargement des moyens de paiement…</div> : configQ.isError ? <div role="alert" className="space-y-3"><p className="text-sm text-destructive">Impossible de charger les moyens de paiement.</p><Button variant="outline" onClick={() => void configQ.refetch()}><RefreshCw className="size-4" /> Réessayer</Button></div> : <div className="space-y-3" role="group" aria-label="Moyen de paiement">
                {(["litecoin", "paypal"] as const).map(id => {
                  const ready = id === "litecoin" ? !!config?.ltcAddress : !!config?.paypalUrl;
                  const Icon = id === "litecoin" ? SiLitecoin : SiPaypal;
                  return <Button key={id} variant="outline" disabled={!ready} aria-pressed={method === id} onClick={() => { setMethod(id); setTxid(""); }} className={`h-auto min-h-20 w-full justify-start gap-3 whitespace-normal rounded-lg p-4 text-left ${method === id ? "border-primary bg-primary/5" : "border-border bg-surface/40"}`}>
                    <Icon className={`size-7 shrink-0 ${id === "litecoin" ? "text-warning" : "text-foreground"}`} />
                    <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{id === "litecoin" ? "Crypto · Litecoin" : "PayPal"}</span><span className="mt-1 block text-xs font-normal text-muted-foreground">{!ready ? "Indisponible actuellement" : id === "litecoin" ? "Réseau Litecoin · LTC" : "Paiement sur PayPal"}</span></span>
                    {ready && id === "litecoin" && (config?.ltcDiscountPct ?? 0) > 0 && <span className="text-xs text-warning">−{config?.ltcDiscountPct}%</span>}
                    {method === id && <CheckCircle2 className="size-4 shrink-0" />}
                  </Button>;
                })}
              </div>}
              <Button className="mt-6 w-full" size="lg" disabled={!available || configQ.isPending || configQ.isError} onClick={() => setStep("payment")}>Payer {formatEur(finalEur)} {method === "litecoin" ? "en LTC" : "avec PayPal"}<ArrowRight className="size-4" /></Button>
            </>}

            {step === "payment" && <div className="space-y-5">
              <Button variant="ghost" size="sm" className="-ml-3" disabled={submit.isPending} onClick={() => setStep("method")}><ArrowLeft className="size-4" /> Changer de moyen de paiement</Button>
              {method === "litecoin" ? <>
                <div><h3 className="flex items-center gap-2 font-semibold"><SiLitecoin className="size-5 text-warning" /> Paiement Litecoin</h3><p className="mt-2 font-mono text-2xl font-semibold">{config ? (finalEur / config.ltcEurRate).toFixed(4) : "—"} <span className="text-sm text-muted-foreground">LTC</span></p><p className="mt-1 text-xs text-muted-foreground">Équivalent indicatif de {formatEur(finalEur)} · réseau Litecoin uniquement</p></div>
                <div><Label className="text-xs text-muted-foreground">Adresse de réception</Label><div className="mt-2 flex items-center gap-2 border-b border-border pb-2"><code className="min-w-0 flex-1 break-all text-xs leading-5">{config?.ltcAddress}</code>{copyButton(config?.ltcAddress ?? "", "address", "Copier l’adresse Litecoin")}</div></div>
              </> : <>
                <h3 className="flex items-center gap-2 font-semibold"><SiPaypal className="size-5" /> Paiement PayPal</h3>
                <p className="text-sm text-muted-foreground">Montant à envoyer : <strong className="text-foreground">{formatEur(finalEur)}</strong></p>
                <Button asChild size="lg" className="w-full"><a href={config?.paypalUrl} target="_blank" rel="noopener noreferrer">Ouvrir PayPal <ExternalLink className="size-4" /></a></Button>
              </>}
              <div className="border-l-2 border-warning pl-3"><Label className="text-xs text-warning">Note de paiement obligatoire</Label><div className="flex items-center gap-2"><code className="min-w-0 flex-1 break-all text-sm">{refCode}</code>{copyButton(refCode, "reference", "Copier la note de paiement")}</div></div>
              <div className="space-y-2"><Label htmlFor="payment-transaction" className="text-xs">{method === "litecoin" ? "Identifiant de transaction (TXID)" : "Référence de transaction"} <span className="text-muted-foreground">· facultatif</span></Label><Input id="payment-transaction" value={txid} onChange={event => setTxid(event.target.value)} maxLength={180} placeholder="Référence du paiement" className="font-mono text-xs" /></div>
              {submit.isError && <p role="alert" className="text-sm text-destructive">{submit.error instanceof Error ? submit.error.message : "La commande n’a pas pu être enregistrée."}</p>}
              <Button size="lg" className="w-full" disabled={submit.isPending || !available} onClick={() => submit.mutate()}>{submit.isPending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}J’ai effectué le paiement</Button>
              <p className="text-center text-xs leading-5 text-muted-foreground">Les crédits sont ajoutés après vérification du paiement, pas à la simple confirmation.</p>
            </div>}

            {step === "sent" && <div className="space-y-5 py-4 text-center">
              <Clock3 className="mx-auto size-10 text-warning" />
              <h3 className="text-lg font-semibold">En attente de validation</h3>
              <p className="text-sm leading-6 text-muted-foreground">Votre demande de <strong className="text-foreground">{pack.credits.toLocaleString("fr-FR")} crédits</strong> a été envoyée. Retrouvez son suivi dans « Mes commandes récentes » sur la page Tarifs.</p>
              {submit.data && <div className="text-left"><span className="text-xs text-muted-foreground">Numéro de commande</span><div className="flex items-center gap-2"><code className="min-w-0 flex-1 break-all text-xs">{submit.data.id}</code>{copyButton(submit.data.id, "order", "Copier le numéro de commande")}</div></div>}
              <Button className="w-full" onClick={onClose}>Voir mes commandes <ArrowRight className="size-4" /></Button>
            </div>}
          </div>

          <aside aria-label="Récapitulatif de commande" className="min-w-0 border-t border-border bg-surface/50 p-5 sm:border-l sm:border-t-0 sm:p-6">
            <div className="text-xs font-semibold uppercase text-muted-foreground">Votre commande</div>
            <h3 className="mt-4 text-xl font-semibold">{pack.name}</h3>
            <p className="mt-1 font-mono text-sm text-success">{pack.credits.toLocaleString("fr-FR")} crédits</p>
            <div className="mt-5 space-y-3 text-xs">
              <div className="flex items-center gap-2"><Check className="size-3.5 text-success" /> Sans expiration</div>
              <div className="flex items-start gap-2"><KeyRound className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" /> {pack.apiLabel}</div>
              <div className="flex items-start gap-2"><ShieldCheck className="size-3.5 shrink-0 text-muted-foreground" /> Aucun abonnement</div>
            </div>
            <dl className="mt-6 space-y-3 border-t border-border pt-5 text-xs">
              <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Prix du pack</dt><dd className="font-mono">{formatEur(pack.priceEur)}</dd></div>
              {method === "litecoin" && finalEur < pack.priceEur && <div className="flex justify-between gap-2 text-success"><dt>Réduction LTC</dt><dd className="font-mono">−{formatEur(pack.priceEur - finalEur)}</dd></div>}
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-border pt-4"><dt className="font-semibold">Total à payer</dt><dd className="font-mono text-2xl font-semibold">{formatEur(finalEur)}</dd></div>
            </dl>
            <p className="mt-5 flex items-start gap-2 text-xs leading-5 text-muted-foreground"><ShieldCheck className="mt-0.5 size-3.5 shrink-0" /> Validation par l’équipe après réception du paiement.</p>
          </aside>
        </div>
      </DialogContent>
    </Dialog>
  );
}
