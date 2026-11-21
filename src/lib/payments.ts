export type PaymentMethod = "litecoin" | "paypal" | "card";

export interface CreditPack {
  id: string;
  name: string;
  credits: number;
  priceEur: number;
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
    features: ["10 crédits sans expiration", "Tous les modules actifs", "Validation rapide"],
  },
  {
    id: "pack-50",
    name: "Starter",
    credits: 50,
    priceEur: 7.99,
    features: ["50 crédits sans expiration", "Tous les modules actifs", "Export JSON"],
  },
  {
    id: "pack-200",
    name: "Pro",
    credits: 200,
    priceEur: 19.99,
    highlight: true,
    badge: "Populaire",
    features: ["200 crédits sans expiration", "Toutes les sources actives", "Export JSON & CSV", "Support prioritaire"],
  },
  {
    id: "pack-600",
    name: "Analyste",
    credits: 600,
    priceEur: 49.0,
    features: ["600 crédits sans expiration", "Recherches intensives", "Export JSON & CSV", "Support prioritaire"],
  },
  {
    id: "pack-1500",
    name: "Agence",
    credits: 1500,
    priceEur: 99.0,
    features: ["1 500 crédits sans expiration", "Accès prioritaire", "Support dédié Discord & Telegram"],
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