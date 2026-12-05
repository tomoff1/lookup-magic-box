/** Clés API LookupDB : seule l'empreinte SHA-256 est stockée. */
export const MAX_API_KEY_DURATION_HOURS = 24 * 3650; // 10 ans
export const EXPIRING_SOON_MS = 48 * 60 * 60 * 1000; // 48 heures

export type ApiKeyDurationPreset = {
  id: string;
  label: string;
  hours: number | null;
};

export const API_KEY_DURATION_PRESETS: ApiKeyDurationPreset[] = [
  { id: "24h", label: "24 h", hours: 24 },
  { id: "7d", label: "7 jours", hours: 24 * 7 },
  { id: "30d", label: "30 jours", hours: 24 * 30 },
  { id: "90d", label: "90 jours", hours: 24 * 90 },
  { id: "1y", label: "1 an", hours: 24 * 365 },
  { id: "unlimited", label: "Illimité", hours: null },
];

export type ApiKeyStatus = "active" | "expiring_soon" | "expired" | "disabled";

export type ApiKeyRow = {
  id: string;
  name: string;
  key_prefix: string;
  daily_credits: number;
  credits: number;
  active: boolean;
  total_calls: number;
  last_used_at: string | null;
  created_at: string;
  expires_at: string | null;
  note: string | null;
  allowed_types: string[] | null;
  allowed_ips: string[] | null;
  rate_per_minute: number;
};

export async function hashApiKey(key: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}
export function generateApiKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return "ldb_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
export function isWellFormedKey(key: string | null): key is string {
  return !!key && /^ldb_[0-9a-f]{48}$/.test(key);
}

export function computeExpiresAt(
  durationHours: number | null | undefined,
  baseDate: Date = new Date(),
): string | null {
  if (durationHours === null || durationHours === undefined) return null;
  if (!Number.isFinite(durationHours) || durationHours <= 0 || durationHours > MAX_API_KEY_DURATION_HOURS) {
    throw new Error("Durée invalide (entre 1 heure et 10 ans).");
  }
  return new Date(baseDate.getTime() + Math.round(durationHours) * 60 * 60 * 1000).toISOString();
}

export function getApiKeyStatus(
  key: Pick<ApiKeyRow, "active" | "expires_at">,
  now: Date = new Date(),
): ApiKeyStatus {
  if (key.expires_at) {
    const diff = new Date(key.expires_at).getTime() - now.getTime();
    if (diff <= 0) return "expired";
    if (!key.active) return "disabled";
    if (diff <= EXPIRING_SOON_MS) return "expiring_soon";
    return "active";
  }
  return key.active ? "active" : "disabled";
}

export function formatRemainingDuration(expiresAt: string | null, now: Date = new Date()): string {
  if (!expiresAt) return "Illimitée";
  const target = new Date(expiresAt);
  const diffMs = target.getTime() - now.getTime();
  if (diffMs <= 0) {
    return `Expirée le ${target.toLocaleDateString("fr-FR")}`;
  }
  const totalMinutes = Math.ceil(diffMs / 60_000);
  if (totalMinutes < 60) return `Expire dans ${totalMinutes} min`;
  const totalHours = Math.floor(totalMinutes / 60);
  if (totalHours < 24) {
    const remMin = totalMinutes % 60;
    return remMin > 0 ? `Expire dans ${totalHours} h ${remMin} min` : `Expire dans ${totalHours} h`;
  }
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  if (days >= 30) return `Expire dans ${days} j (${target.toLocaleDateString("fr-FR")})`;
  return remHours > 0 ? `Expire dans ${days} j ${remHours} h` : `Expire dans ${days} j`;
}

export const DEFAULT_RATE_PER_MINUTE = 60;
export const MAX_RATE_PER_MINUTE = 600;
export const MAX_ALLOWED_IPS = 10;

const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;
const IPV6 = /^[0-9a-f:]{2,39}$/i;

export function isIpAddress(value: string): boolean {
  return IPV4.test(value) || (value.includes(":") && IPV6.test(value));
}

/** Découpe une saisie libre (virgules, espaces, lignes) en liste d'adresses IP valides. */
export function parseIpList(input: string): { ips: string[]; invalid: string[] } {
  const parts = input.split(/[\s,;]+/).map((p) => p.trim().toLowerCase()).filter(Boolean);
  const ips: string[] = [];
  const invalid: string[] = [];
  for (const part of parts) {
    if (!isIpAddress(part)) invalid.push(part);
    else if (!ips.includes(part)) ips.push(part);
  }
  return { ips, invalid };
}

/** Liste vide ou absente = aucune restriction. */
export function isTypeAllowed(allowed: string[] | null | undefined, type: string): boolean {
  return !allowed || allowed.length === 0 || allowed.includes(type);
}

/** Avec une liste d'adresses, une adresse inconnue est toujours refusée. */
export function isIpAllowed(allowed: string[] | null | undefined, ip: string | null): boolean {
  if (!allowed || allowed.length === 0) return true;
  return !!ip && allowed.includes(ip.trim().toLowerCase());
}

export function isRateLimited(recentCalls: number, ratePerMinute: number): boolean {
  return recentCalls >= ratePerMinute;
}

/** Message prêt à envoyer à la personne qui reçoit la clé. */
export function buildClientMessage(input: {
  key: string;
  origin: string;
  daily_credits: number;
  expires_at: string | null;
  rate_per_minute: number;
  allowed_types: string[] | null;
  allowed_ips: string[] | null;
}): string {
  const lines = [
    "Voici ta clé API LookupDB :",
    input.key,
    "",
    `Documentation : ${input.origin}/docs`,
    `Adresse de base : ${input.origin}/api/public/v1`,
    `Crédits : ${input.daily_credits} par jour (1 recherche lancée = 1 crédit, remise à zéro à minuit UTC)`,
    `Limite : ${input.rate_per_minute} appels par minute`,
    `Validité : ${input.expires_at ? "jusqu'au " + new Date(input.expires_at).toLocaleString("fr-FR", { timeZone: "Europe/Paris" }) + " (heure de Paris)" : "sans date de fin"}`,
  ];
  if (input.allowed_types?.length) lines.push(`Types autorisés : ${input.allowed_types.join(", ")}`);
  if (input.allowed_ips?.length) lines.push(`Adresses IP autorisées : ${input.allowed_ips.join(", ")}`);
  lines.push("", "Garde cette clé secrète : envoie-la seulement dans l'en-tête Authorization: Bearer.");
  return lines.join("\n");
}

export type ApiKeyUsage = {
  days: { day: string; calls: number; ok: number; errors: number }[];
  by_type: { type: string; calls: number }[];
  recent: { at: string; type: string | null; status: number; code: string; results: number; duration_ms: number }[];
  avg_duration_ms: number;
};
