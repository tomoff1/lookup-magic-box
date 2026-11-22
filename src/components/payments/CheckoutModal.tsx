import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, ArrowLeft, Check, Copy, CreditCard, ExternalLink, Loader2, ShieldCheck, X, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StripeEmbeddedCheckout } from "@/components/payments/StripeEmbeddedCheckout";
import { isCardCheckoutConfigured } from "@/lib/stripe";
import {
  computeFinalPrice,
  formatEur,
  formatPricePerCredit,
  formatReferenceCode,
  type CreditPack,
  type PaymentMethod,
} from "@/lib/payments";
import { createPaymentOrder, getPublicPaymentConfig } from "@/lib/payments.functions";

interface CheckoutModalProps {
  pack: CreditPack;
  userLabel: string;
  onClose: () => void;
}

export function CheckoutModal({ pack, userLabel, onClose }: CheckoutModalProps) {
  const queryClient = useQueryClient();
  const getConfig = useServerFn(getPublicPaymentConfig);
  const createOrder = useServerFn(createPaymentOrder);

  const cardReady = isCardCheckoutConfigured();
  const [method, setMethod] = useState<PaymentMethod>("card");
  const [showEmbeddedCard, setShowEmbeddedCard] = useState(false);
  const [txid, setTxid] = useState("");
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const configQ = useQuery({
    queryKey: ["public-payment-config"],
    queryFn: () => getConfig(),
    staleTime: 60_000,
  });

  const discount = configQ.data?.ltcDiscountPct ?? 10;
  const ltcRate = configQ.data?.ltcEurRate ?? 75;
  const ltcAddress = configQ.data?.ltcAddress ?? "";
  const paypalUrl = configQ.data?.paypalUrl ?? "";

  const finalEur = computeFinalPrice(pack.priceEur, method, discount);
  const ltcAmount = (finalEur / ltcRate).toFixed(4);
  const refCode = formatReferenceCode(userLabel);

  const submit = useMutation({
    mutationFn: () => createOrder({ data: { packId: pack.id, method, txid } }),
    onSuccess: () => {
      setDone(true);
      queryClient.invalidateQueries({ queryKey: ["my-payment-orders"] });
      toast.success("Commande enregistrée ! Validation rapide par l'équipe.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function copy(value: string, key: string) {
    if (!value) return;
    navigator.clipboard.writeText(value);
    setCopiedField(key);
    toast.success("Copié dans le presse-papiers");
    setTimeout(() => setCopiedField((c) => (c === key ? null : c)), 1800);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-background/80 p-4 backdrop-blur-sm">
      <div className={`panel relative my-auto w-full border-border/80 bg-card p-5 shadow-2xl ${showEmbeddedCard ? "max-w-xl" : "max-w-md"}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-base font-semibold">
            {showEmbeddedCard && (
              <button
                type="button"
                onClick={() => setShowEmbeddedCard(false)}
                aria-label="Retour"
                className="grid size-7 place-items-center rounded-md border border-border/60 text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="size-3.5" />
              </button>
            )}
            <CreditCard className="size-4 text-primary" />
            {showEmbeddedCard ? `Paiement sécurisé — ${pack.name}` : "Finaliser l'achat"}
          </div>
          <button
            type="button"
            aria-label="Fermer"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-lg border border-border/60 text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        {showEmbeddedCard ? (
          <div className="mt-4 max-h-[75vh] overflow-y-auto">
            <StripeEmbeddedCheckout packId={pack.id} />
          </div>
        ) : done ? (
          <div className="mt-6 space-y-4 py-4 text-center">
            <div className="mx-auto grid size-12 place-items-center rounded-full bg-success/15 text-success">
              <Check className="size-6" />
            </div>
            <h3 className="text-lg font-semibold">Commande envoyée</h3>
            <p className="text-sm text-muted-foreground">
              Ta demande de <span className="font-mono font-semibold text-foreground">{pack.credits} crédits</span>{" "}
              ({formatEur(finalEur)}) est en attente de vérification. Tes crédits seront ajoutés dès validation.
            </p>
            <Button variant="hero" className="w-full" onClick={onClose}>
              Fermer
            </Button>
          </div>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-3 divide-x divide-border/60 rounded-xl border border-primary/25 bg-primary/5 py-3 text-center">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Crédits</div>
                <div className="mt-0.5 font-mono text-xl font-bold text-primary">{pack.credits}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Prix/cr</div>
                <div className="mt-0.5 font-mono text-lg font-semibold">
                  {formatPricePerCredit(pack.priceEur, pack.credits)}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Total</div>
                <div className="mt-0.5 font-mono text-xl font-bold text-primary">{formatEur(pack.priceEur)}</div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              {(
                [
                  { id: "card", label: "Carte", sub: "Instantané" },
                  { id: "litecoin", label: "Litecoin", sub: discount > 0 ? `-${discount}%` : undefined },
                  { id: "paypal", label: "PayPal" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMethod(m.id)}
                  className={
                    "flex flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-xs font-semibold transition-colors " +
                    (method === m.id
                      ? "border-primary/70 bg-primary/10 text-foreground"
                      : "border-border/60 bg-surface/50 text-muted-foreground hover:text-foreground")
                  }
                >
                  <span className="flex items-center gap-1">
                    {m.id === "litecoin" && <Zap className="size-3.5 text-warning" />}
                    {m.id === "card" && <CreditCard className="size-3.5 text-success" />}
                    {m.label}
                  </span>
                  {"sub" in m && m.sub && (
                    <span className={`mt-0.5 font-mono text-[10px] ${m.id === "card" ? "text-success" : "text-warning"}`}>
                      {m.sub}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="mt-4 rounded-xl border border-border/60 bg-surface/40 p-4">
              {method === "litecoin" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">
                      Litecoin {discount > 0 && <span className="ml-1 rounded bg-warning/15 px-1.5 py-0.5 font-mono text-warning">-{discount}%</span>}
                    </span>
                    <span className="font-mono text-muted-foreground">
                      Total : <strong className="text-warning">{formatEur(finalEur)}</strong> · {ltcAmount} LTC
                    </span>
                  </div>
                  {ltcAddress ? (
                    <button
                      type="button"
                      onClick={() => copy(ltcAddress, "ltc")}
                      className="w-full rounded-lg border border-border/70 bg-background/70 px-3 py-2 text-left transition-colors hover:border-primary/50"
                    >
                      <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
                        <span>Adresse — cliquer pour copier</span>
                        {copiedField === "ltc" ? <Check className="size-3 text-success" /> : <Copy className="size-3" />}
                      </div>
                      <div className="mt-1 truncate font-mono text-xs text-foreground">{ltcAddress}</div>
                    </button>
                  ) : (
                    <p className="rounded-lg border border-border/60 bg-background/50 p-3 text-xs text-muted-foreground">
                      Adresse Litecoin non configurée pour le moment. Contacte-nous sur Discord ou choisis une autre méthode.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => copy(refCode, "ref")}
                    className="flex w-full items-center gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-left text-xs text-warning"
                  >
                    <AlertTriangle className="size-3.5 shrink-0" />
                    <span className="truncate">
                      Note obligatoire : <strong className="font-mono">{refCode}</strong>
                    </span>
                  </button>
                </div>
              )}

              {method === "paypal" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold">PayPal</div>
                      <div className="font-mono text-xs text-muted-foreground">
                        Total : <strong className="text-primary">{formatEur(finalEur)}</strong>
                      </div>
                    </div>
                    {paypalUrl && (
                      <a
                        href={paypalUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
                      >
                        Ouvrir <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                  {paypalUrl ? (
                    <button
                      type="button"
                      onClick={() => copy(paypalUrl, "paypal")}
                      className="w-full rounded-lg border border-border/70 bg-background/70 px-3 py-2 text-left transition-colors hover:border-primary/50"
                    >
                      <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
                        <span>Lien PayPal — cliquer pour copier</span>
                        {copiedField === "paypal" ? <Check className="size-3 text-success" /> : <Copy className="size-3" />}
                      </div>
                      <div className="mt-1 truncate font-mono text-xs text-foreground">{paypalUrl}</div>
                    </button>
                  ) : (
                    <p className="rounded-lg border border-border/60 bg-background/50 p-3 text-xs text-muted-foreground">
                      Lien PayPal non configuré pour le moment. Contacte-nous sur Discord ou choisis une autre méthode.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => copy(refCode, "ref")}
                    className="flex w-full items-center gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-left text-xs text-warning"
                  >
                    <AlertTriangle className="size-3.5 shrink-0" />
                    <span className="truncate">
                      Note obligatoire : <strong className="font-mono">{refCode}</strong>
                    </span>
                  </button>
                </div>
              )}

              {method === "card" && (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                      <ShieldCheck className="size-3.5 text-success" /> Paiement automatique 24h/24
                    </span>
                    <span className="font-mono font-bold text-primary">Total : {formatEur(finalEur)}</span>
                  </div>
                  <p className="leading-relaxed text-muted-foreground">
                    Carte bancaire, Apple Pay et Google Pay. Tes <strong className="text-foreground">{pack.credits} crédits</strong> sont ajoutés automatiquement dès la validation du paiement, sans attente.
                  </p>
                  {!cardReady && (
                    <p className="rounded-lg border border-warning/40 bg-warning/10 p-2.5 text-warning">
                      Le paiement automatique par carte est en cours d'activation pour la version en ligne. Tu peux utiliser Litecoin (-10 %) ou PayPal en attendant.
                    </p>
                  )}
                </div>
              )}
            </div>

            {method !== "card" && (
              <Input
                value={txid}
                onChange={(e) => setTxid(e.target.value)}
                maxLength={180}
                placeholder="TXID ou note de transaction (optionnel)"
                className="mt-3 h-10 font-mono text-xs"
              />
            )}

            <Button
              type="button"
              variant={method === "card" ? "hero" : "default"}
              size="lg"
              disabled={
                submit.isPending ||
                (method === "card" && !cardReady) ||
                (method === "litecoin" && !ltcAddress) ||
                (method === "paypal" && !paypalUrl)
              }
              onClick={() => {
                if (method === "card") {
                  setShowEmbeddedCard(true);
                  return;
                }
                submit.mutate();
              }}
              className={
                "mt-3 w-full font-semibold " +
                (method !== "card" ? "bg-success text-success-foreground hover:bg-success/90" : "")
              }
            >
              {submit.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : method === "card" ? (
                <>
                  <CreditCard className="size-4" /> Payer {formatEur(finalEur)} (crédité immédiatement)
                </>
              ) : (
                <>
                  <Check className="size-4" /> J'ai effectué le paiement
                </>
              )}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}