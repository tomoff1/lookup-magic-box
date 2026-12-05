import { hashApiKey, isWellFormedKey } from "./api-keys";
import { isTempApiKey } from "./temp-api-keys";
import { buildError, type ApiErrorCode, nextUtcMidnightEpoch } from "./public-api";

export const CORS_HEADERS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "x-api-key, authorization, content-type, x-request-id",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-expose-headers":
    "x-request-id, x-credits-limit, x-credits-remaining, x-credits-reset, x-ratelimit-limit, x-ratelimit-remaining, x-ratelimit-reset, retry-after",
};

export function apiJson(body: unknown, status: number, requestId: string, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-request-id": requestId,
      ...CORS_HEADERS,
      ...extra,
    },
  });
}

export function apiError(
  code: ApiErrorCode,
  message: string,
  requestId: string,
  extra: { credits_left?: number; hint?: string } = {},
  headers: Record<string, string> = {},
) {
  const { status, body } = buildError(code, message, requestId, extra);
  return apiJson(body, status, requestId, headers);
}

export function readApiKey(request: Request): string | null {
  return (
    request.headers.get("x-api-key") ??
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() ??
    null
  );
}

export function creditHeaders(limit: number, remaining: number): Record<string, string> {
  return {
    "x-credits-limit": String(limit),
    "x-credits-remaining": String(Math.max(0, remaining)),
    "x-credits-reset": String(nextUtcMidnightEpoch()),
  };
}

export type KeyInfo = {
  name: string;
  active: boolean;
  expires_at: string | null;
  daily_credits: number;
  credits_left: number;
  total_calls: number;
  last_used_at: string | null;
  id: string;
  allowed_types: string[] | null;
  allowed_ips: string[] | null;
  rate_per_minute: number;
  recent_calls: number;
};

export function readCallerIp(request: Request): string | null {
  return request.headers.get("cf-connecting-ip")?.trim().toLowerCase() || null;
}

export function rateHeaders(info: Pick<KeyInfo, "rate_per_minute" | "recent_calls">, spent = 0): Record<string, string> {
  return {
    "x-ratelimit-limit": String(info.rate_per_minute),
    "x-ratelimit-remaining": String(Math.max(0, info.rate_per_minute - info.recent_calls - spent)),
  };
}

/** Journal d'utilisation : jamais le texte recherché, seulement le type et le résultat. */
export async function logKeyUsage(keyId: string, type: string | null, status: number, code: string, count: number, startedAt: number) {
  try {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    await db.rpc("api_key_log_usage", {
      _key_id: keyId,
      _type: type ?? "",
      _status: status,
      _code: code,
      _count: count,
      _ms: Math.max(0, Date.now() - startedAt),
    });
  } catch {
    // Le journal ne doit jamais faire échouer une recherche.
  }
}

/** Lit l'état d'une clé permanente sans décompter de crédit. */
export async function peekKey(
  key: string,
  requestId: string,
  callerIp?: string | null,
): Promise<{ ok: true; info: KeyInfo; hash: string } | { ok: false; response: Response }> {
  if (isTempApiKey(key) || !isWellFormedKey(key)) {
    return { ok: false, response: apiError("UNAUTHORIZED", "Clé API manquante ou invalide.", requestId) };
  }
  const hash = await hashApiKey(key);
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data, error } = await db.rpc("api_key_peek", { _hash: hash });
  if (error) {
    return {
      ok: false,
      response: apiError("SERVICE_UNAVAILABLE", "Base de données indisponible : utilise une clé temporaire du bot Telegram.", requestId, {}, { "retry-after": "60" }),
    };
  }
  const info = data as KeyInfo | null;
  if (!info) return { ok: false, response: apiError("UNAUTHORIZED", "Clé API manquante ou invalide.", requestId) };
  const headers = creditHeaders(info.daily_credits, info.credits_left);
  if (info.expires_at && new Date(info.expires_at).getTime() <= Date.now()) {
    return { ok: false, response: apiError("KEY_EXPIRED", `Clé API expirée le ${info.expires_at}.`, requestId, {}, headers) };
  }
  if (!info.active) return { ok: false, response: apiError("KEY_DISABLED", "Clé API désactivée.", requestId, {}, headers) };
  const { isIpAllowed } = await import("./api-keys");
  if (!isIpAllowed(info.allowed_ips, callerIp ?? null)) {
    return { ok: false, response: apiError("IP_NOT_ALLOWED", "Cette clé n'est pas autorisée depuis cette adresse IP. Aucun crédit décompté.", requestId, {}, headers) };
  }
  return { ok: true, info, hash };
}
