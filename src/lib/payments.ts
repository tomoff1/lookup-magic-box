export type PaymentMethod = "litecoin" | "paypal" | "oxapay";

export interface CreditPack {
  id: string;
  name: string;
  credits: number;
  priceEur: number;
  apiAccess: boolean;
  apiLabel: string;
  highlight?: boolean;
  badge?: string;
  features: string[];
}

export const CREDIT_PACKS: CreditPack[] = [
  {
    id: "pack-10",
    name: "Pack Mini",
    credits: 10,
    priceEur: 2.0,
    apiAccess: false,
    apiLabel: "Sans accès API",
    features: ["10 crédits sans expiration", "Tous les modules web actifs", "Idéal pour tester la plateforme", "Sans accès API"],
  },
  {
    id: "pack-50",
    name: "Starter",
    credits: 50,
    priceEur: 7.99,
    apiAccess: false,
    apiLabel: "Sans accès API",
    features: ["50 crédits sans expiration", "Tous les modules web actifs", "Export JSON inclus", "Sans accès API"],
  },
  {
    id: "pack-200",
    name: "Pro",
    credits: 200,
    priceEur: 19.99,
    apiAccess: true,
    apiLabel: "API incluse · 100 req/j",
    highlight: true,
    badge: "Populaire",
    features: ["200 crédits sans expiration", "Clé API incluse (100 req/jour)", "Export JSON & CSV", "Support prioritaire"],
  },
  {
    id: "pack-600",
    name: "Analyste",
    credits: 600,
    priceEur: 49.0,
    apiAccess: true,
    apiLabel: "API incluse · 500 req/j",
    features: ["600 crédits sans expiration", "Clé API incluse (500 req/jour)", "Recherches intensives", "Export JSON & CSV"],
  },
  {
    id: "pack-1500",
    name: "Agence",
    credits: 1500,
    priceEur: 99.0,
    apiAccess: true,
    apiLabel: "API Pro · 2 000 req/j",
    features: ["1 500 crédits sans expiration", "Clé API Pro (2 000 req/jour)", "Accès prioritaire aux modules", "Support dédié Discord & Telegram"],
  },
  {
    id: "pack-5000",
    name: "Ultime",
    credits: 5000,
    priceEur: 249.0,
    apiAccess: true,
    apiLabel: "API Illimitée · Prioritaire",
    badge: "Meilleur prix/cr",
    features: ["5 000 crédits sans expiration", "Clé API illimitée dédiée", "Tarif au crédit le plus bas", "Support VIP prioritaire"],
  },
];

export function getCreditPack(id: string): CreditPack | undefined {
  return CREDIT_PACKS.find((p) => p.id === id);
}

export function computeFinalPrice(baseEur: number, method: PaymentMethod, ltcDiscountPct = 10): number {
  const safePct = Math.max(0, Math.min(50, Math.round(ltcDiscountPct)));
  const raw = method === "litecoin" ? baseEur * (1 - safePct / 100) : baseEur;
  return Math.round(raw * 100) / 100;
}

export function formatEur(amount: number): string {
  return amount.toFixed(2).replace(".", ",") + "€";
}

export function formatPricePerCredit(priceEur: number, credits: number): string {
  if (credits <= 0) return "0€";
  const per = priceEur / credits;
  return (per < 0.1 ? per.toFixed(3) : per.toFixed(2).replace(/0$/, "")).replace(".", ",") + "€";
}

export function formatReferenceCode(label: string | null | undefined): string {
  const clean = (label ?? "membre").trim().replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 24) || "membre";
  return `lookupdb:${clean}`;
}

/**
 * Une commande n'est validable que si ses crédits et son montant correspondent
 * à un pack du catalogue (remise Litecoin maximale : 50 %).
 */
export function isOrderConsistentWithCatalog(order: {
  pack_name: string;
  credits: number;
  amount_eur: number;
  method: string;
}): boolean {
  const pack = CREDIT_PACKS.find((p) => p.name === order.pack_name && p.credits === order.credits);
  if (!pack) return false;
  if (order.method !== "litecoin" && order.method !== "paypal" && order.method !== "oxapay") return false;
  const minimum = computeFinalPrice(pack.priceEur, order.method, 50);
  return Number(order.amount_eur) >= minimum - 0.001;
}

export function paymentMethodLabel(method: string): string {
  if (method === "litecoin") return "Litecoin";
  if (method === "paypal") return "PayPal";
  if (method === "oxapay") return "Crypto (OxaPay)";
  return method;
}

export type OxapayOutcome = "paid" | "waiting" | "expired" | "mismatch";

/**
 * Décide du sort d'une commande OxaPay à partir de l'état lu chez OxaPay.
 * Les crédits ne partent que si la facture porte ce numéro de commande,
 * est en euros, couvre le prix du pack et est marquée payée.
 */
export function evaluateOxapayPayment(
  order: { id: string; pack_name: string; credits: number; amount_eur: number; method: string },
  payment: { order_id: string; status: string; amount: number; currency: string },
): OxapayOutcome {
  if (order.method !== "oxapay" || payment.order_id !== order.id) return "mismatch";
  if (payment.currency.toUpperCase() !== "EUR") return "mismatch";
  if (!Number.isFinite(payment.amount) || payment.amount < Number(order.amount_eur) - 0.001) return "mismatch";
  if (!isOrderConsistentWithCatalog(order)) return "mismatch";
  const status = payment.status.toLowerCase();
  if (status === "paid") return "paid";
  if (status === "expired" || status === "failed") return "expired";
  return "waiting";
}
