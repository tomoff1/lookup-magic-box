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
