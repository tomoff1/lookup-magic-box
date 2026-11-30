/**
 * Clés API signées sans base de données (format ldb_t1_<payload>.<sig>).
 * Permettent à l'administrateur de distribuer des clés API avec durée d'expiration
 * depuis le bot Telegram, même lorsque la base de données est en pause.
 */

export const TEMP_KEY_PREFIX = "ldb_t1_";
const SIGN_CONTEXT = "lookupdb-temp-api-key-v1:";
const MAX_DURATION_SECONDS = 365 * 5 * 86400; // 5 ans max

export interface TempApiKeyPayload {
  l: string; // libellé / client
  exp: number; // timestamp Unix (secondes), 0 = illimitée
  iat: number; // timestamp Unix (secondes)
}

export type TempApiKeyVerifyResult =
  | { ok: true; label: string; expiresAt: number | null; createdAt: number }
  | { ok: false; reason: "invalid" | "expired" };

export function isTempApiKey(raw: string | null | undefined): raw is string {
  return typeof raw === "string" && raw.startsWith(TEMP_KEY_PREFIX) && raw.length > 20 && raw.length < 400;
}

export function getTempApiKeySecret(): string {
  const secret = process.env["MEMBER_VERIFICATION_SECRET"] ?? process.env["LOVABLE_CRON_SECRET"] ?? "";
  if (secret.length < 16) throw new Error("Clé de signature API temporaire non configurée.");
  return secret;
}

/**
 * Analyse une durée saisie par l'admin : 1h, 24h, 7j, 30j, 3m, illimite.
 * Retourne le nombre de secondes (0 pour illimitée) ou null si invalide.
 */
export function parseDurationSpec(raw: string): number | null {
  const norm = raw.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (!norm) return null;
  if (["0", "illimite", "unlimited", "infini", "perma", "permanent"].includes(norm)) return 0;
  const match = norm.match(/^(\d{1,4})(h|j|d|m)$/);
  if (!match) return null;
  const amount = Number(match[1]);
  const unit = match[2];
  if (!Number.isInteger(amount) || amount < 1) return null;
  const mult = unit === "h" ? 3600 : unit === "m" ? 30 * 86400 : 86400;
  const seconds = amount * mult;
  return seconds <= MAX_DURATION_SECONDS ? seconds : null;
}

export function formatTempExpiry(expiresAt: number | null): string {
  if (expiresAt === null) return "Illimitée";
  return new Date(expiresAt * 1000).toLocaleString("fr-FR", {
    timeZone: "Europe/Paris",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i] ?? 0);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(input: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(input)) return null;
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (input.length % 4)) % 4);
  try {
    const bin = atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hmacSign(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(`${SIGN_CONTEXT}${secret}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return toBase64Url(new Uint8Array(sig));
}

export async function signTempApiKey(
  secret: string,
  opts: { label: string; durationSeconds: number; nowSec?: number },
): Promise<{ key: string; expiresAt: number | null; createdAt: number; label: string }> {
  const nowSec = opts.nowSec ?? Math.floor(Date.now() / 1000);
  const label = opts.label.trim().replace(/[\r\n\t]+/g, " ").slice(0, 40) || "Client";
  const exp = opts.durationSeconds > 0 ? nowSec + opts.durationSeconds : 0;
  const payload: TempApiKeyPayload = { l: label, exp, iat: nowSec };
  const encoded = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = await hmacSign(secret, encoded);
  return {
    key: `${TEMP_KEY_PREFIX}${encoded}.${sig}`,
    expiresAt: exp > 0 ? exp : null,
    createdAt: nowSec,
    label,
  };
}

export async function verifyTempApiKey(
  secret: string,
  token: string,
  nowSec = Math.floor(Date.now() / 1000),
): Promise<TempApiKeyVerifyResult> {
  if (!isTempApiKey(token)) return { ok: false, reason: "invalid" };
  const body = token.slice(TEMP_KEY_PREFIX.length);
  const dot = body.indexOf(".");
  if (dot <= 0 || dot !== body.lastIndexOf(".")) return { ok: false, reason: "invalid" };
  const encoded = body.slice(0, dot);
  const providedSig = body.slice(dot + 1);
  const expectedSig = await hmacSign(secret, encoded);
  if (!safeEqual(providedSig, expectedSig)) return { ok: false, reason: "invalid" };

  const bytes = fromBase64Url(encoded);
  if (!bytes) return { ok: false, reason: "invalid" };
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return { ok: false, reason: "invalid" };
  }
  if (!parsed || typeof parsed !== "object") return { ok: false, reason: "invalid" };
  const rec = parsed as Record<string, unknown>;
  if (typeof rec["l"] !== "string" || typeof rec["exp"] !== "number" || typeof rec["iat"] !== "number") {
    return { ok: false, reason: "invalid" };
  }
  if (rec["exp"] > 0 && nowSec >= rec["exp"]) {
    return { ok: false, reason: "expired" };
  }
  return {
    ok: true,
    label: rec["l"],
    expiresAt: rec["exp"] > 0 ? rec["exp"] : null,
    createdAt: rec["iat"],
  };
}