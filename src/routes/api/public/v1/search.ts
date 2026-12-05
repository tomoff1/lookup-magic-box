import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { getTempApiKeySecret, isTempApiKey, verifyTempApiKey } from "@/lib/temp-api-keys";
import { getFallbackConnectors, takeRateSlot, TEMP_KEY_HOURLY_LIMIT } from "@/lib/fallback-connectors";
import type { ConnectorConfig } from "@/lib/connector-runtime";
import { validateQuery } from "@/lib/query-validation";
import {
  flatRecords,
  makeRequestId,
  normalizeRecords,
  paginate,
  parsePage,
  resolveType,
} from "@/lib/public-api";
import { apiError, apiJson, CORS_HEADERS, creditHeaders, logKeyUsage, peekKey, rateHeaders, readApiKey, readCallerIp } from "@/lib/public-api.server";
import { isRateLimited, isTypeAllowed } from "@/lib/api-keys";

const TYPE_MAPPING: Record<string, string> = {
  identite: "name", telephone: "phone", email: "mail", pseudo: "username", discord: "discord", ip: "ip",
  ulp: "ulp", plaque: "plate", adresse: "address", advanced: "advanced", intelx: "intelx", domain: "domain",
  fivem: "fivem", snapchat: "snapchat", tiktok: "tiktok",
};
const tempKeyHits = new Map<string, number[]>();

const paramsSchema = z.object({
  type: z.string().trim().min(1).max(30),
  query: z.string().trim().min(1).max(300),
  limit: z.union([z.string(), z.number()]).optional(),
  offset: z.union([z.string(), z.number()]).optional(),
  format: z.enum(["json", "flat"]).optional(),
});

async function activeConnectors(type: string): Promise<ConnectorConfig[] | null> {
  try {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data, error } = await db.from("api_connectors").select("*").eq("active", true).eq("category", type);
    if (error) return null;
    return (data ?? []) as unknown as ConnectorConfig[];
  } catch {
    return null;
  }
}

async function handle(request: Request, raw: Record<string, unknown>) {
  const startedAt = Date.now();
  const requestId = makeRequestId(request.headers.get("x-request-id"));
  const key = readApiKey(request);
  if (!key) return apiError("UNAUTHORIZED", "Clé API manquante : en-tête Authorization: Bearer ldb_… ou X-API-Key.", requestId);

  const parsed = paramsSchema.safeParse(raw);
  if (!parsed.success) {
    return apiError("INVALID_PARAMETER", "Paramètres requis : type et query (format = json ou flat).", requestId, {
      hint: "Exemple : GET /api/public/v1/search?type=email&query=cible@exemple.com",
    });
  }
  const page = parsePage(parsed.data.limit, parsed.data.offset);
  if ("error" in page) return apiError("INVALID_PARAMETER", page.error, requestId);
  const type = resolveType(parsed.data.type);
  if (!type) return apiError("UNKNOWN_TYPE", `Type « ${parsed.data.type} » inconnu.`, requestId, { hint: "Liste des types : GET /api/public/v1/types" });
  const check = validateQuery(type, parsed.data.query);
  if (!check.ok) {
    return apiError("INVALID_QUERY", check.message ?? "Format invalide.", requestId, {
      ...(type === "tiktok" ? { hint: "Le type tiktok cherche par e-mail ou numéro de téléphone, pas par pseudo." } : {}),
    });
  }

  // Étape 1 : vérifier la clé et trouver les modules, sans rien décompter.
  let headers: Record<string, string> = {};
  let connectors: ConnectorConfig[] = [];
  let expiresAt: string | null = null;
  let permanentHash: string | null = null;
  let dailyLimit = 0;
  let keyId: string | null = null;
  const log = async (status: number, code: string, count = 0) => {
    if (keyId) await logKeyUsage(keyId, type, status, code, count, startedAt);
  };

  if (isTempApiKey(key)) {
    const verified = await verifyTempApiKey(getTempApiKeySecret(), key);
    if (!verified.ok) {
      return verified.reason === "expired"
        ? apiError("KEY_EXPIRED", "Clé API temporaire expirée.", requestId)
        : apiError("UNAUTHORIZED", "Clé API manquante ou invalide.", requestId);
    }
    expiresAt = verified.expiresAt ? new Date(verified.expiresAt * 1000).toISOString() : null;
    connectors = (await activeConnectors(type)) ?? [];
    if (!connectors.length) connectors = getFallbackConnectors(type);
    if (!connectors.length) return apiError("MODULE_UNAVAILABLE", `Aucun module actif pour le type « ${type} ». Aucun crédit décompté.`, requestId);
    const now = Date.now();
    if (!takeRateSlot(tempKeyHits, key, now)) {
      const oldest = (tempKeyHits.get(key) ?? [now])[0] ?? now;
      const retry = Math.max(1, Math.ceil((oldest + 3_600_000 - now) / 1000));
      return apiError("RATE_LIMITED", "Limite horaire de cette clé atteinte.", requestId, {}, {
        "retry-after": String(retry),
        "x-ratelimit-limit": String(TEMP_KEY_HOURLY_LIMIT),
        "x-ratelimit-remaining": "0",
        "x-ratelimit-reset": String(Math.floor((now + retry * 1000) / 1000)),
      });
    }
    const used = tempKeyHits.get(key)?.length ?? 1;
    headers = {
      "x-ratelimit-limit": String(TEMP_KEY_HOURLY_LIMIT),
      "x-ratelimit-remaining": String(Math.max(0, TEMP_KEY_HOURLY_LIMIT - used)),
    };
  } else {
    const peek = await peekKey(key, requestId, readCallerIp(request));
    if (!peek.ok) return peek.response;
    permanentHash = peek.hash;
    dailyLimit = peek.info.daily_credits;
    const rate = rateHeaders(peek.info, 1);
    headers = { ...creditHeaders(dailyLimit, peek.info.credits_left), ...rate };
    if (isRateLimited(peek.info.recent_calls, peek.info.rate_per_minute)) {
      return apiError("RATE_LIMITED", `Limite de ${peek.info.rate_per_minute} appels par minute atteinte. Aucun crédit décompté.`, requestId, { credits_left: peek.info.credits_left }, { ...headers, "x-ratelimit-remaining": "0", "retry-after": "60" });
    }
    keyId = peek.info.id;
    if (!isTypeAllowed(peek.info.allowed_types, type)) {
      await log(403, "TYPE_NOT_ALLOWED");
      return apiError("TYPE_NOT_ALLOWED", `Cette clé n'a pas accès au type « ${type} ». Aucun crédit décompté.`, requestId, { credits_left: peek.info.credits_left, hint: "Types autorisés pour cette clé : GET /api/public/v1/me" }, headers);
    }
    const found = await activeConnectors(type);
    if (found === null) await log(503, "SERVICE_UNAVAILABLE");
    if (found === null) return apiError("SERVICE_UNAVAILABLE", "Service momentanément indisponible. Aucun crédit décompté.", requestId, { credits_left: peek.info.credits_left }, { ...headers, "retry-after": "30" });
    if (!found.length) {
      await log(503, "MODULE_UNAVAILABLE");
      return apiError("MODULE_UNAVAILABLE", `Aucun module actif pour le type « ${type} ». Aucun crédit décompté.`, requestId, { credits_left: peek.info.credits_left, hint: "Types disponibles : GET /api/public/v1/types" }, headers);
    }
    if (peek.info.credits_left <= 0) {
      await log(429, "CREDITS_EXHAUSTED");
      return apiError("CREDITS_EXHAUSTED", "Crédits du jour épuisés.", requestId, { credits_left: 0 }, { ...headers, "retry-after": String(Math.max(1, Number(headers["x-credits-reset"]) - Math.floor(Date.now() / 1000))) });
    }
    connectors = found;
  }

  // Étape 2 : décompter 1 crédit seulement maintenant que la recherche peut partir.
  let creditsLeft: number | null = null;
  const { supabaseAdmin: db } = permanentHash ? await import("@/integrations/supabase/client.server") : { supabaseAdmin: null };
  if (permanentHash && db) {
    const { data: remaining, error } = await db.rpc("api_key_consume", { _hash: permanentHash });
    if (error) return apiError("SERVICE_UNAVAILABLE", "Service momentanément indisponible. Aucun crédit décompté.", requestId, {}, headers);
    if (remaining === -2) return apiError("KEY_EXPIRED", "Clé API expirée.", requestId, {}, headers);
    if (typeof remaining !== "number" || remaining < 0) return apiError("CREDITS_EXHAUSTED", "Crédits du jour épuisés.", requestId, { credits_left: 0 }, creditHeaders(dailyLimit, 0));
    creditsLeft = remaining;
    headers = { ...headers, ...creditHeaders(dailyLimit, remaining) };
  }

  const { callConnector } = await import("@/lib/connector-runtime");
  const results = await Promise.all(connectors.map((c) => callConnector(c, check.value, TYPE_MAPPING[type] || type)));
  const okCount = results.filter((r) => r.ok).length;

  // Étape 3 : toutes les sources en échec → crédit rendu.
  if (okCount === 0) {
    if (permanentHash && db) {
      const { data: refunded } = await db.rpc("api_key_refund", { _hash: permanentHash });
      if (typeof refunded === "number" && refunded >= 0) {
        creditsLeft = refunded;
        headers = { ...headers, ...creditHeaders(dailyLimit, refunded) };
      }
    }
    await log(502, "PROVIDER_ERROR");
    return apiError("PROVIDER_ERROR", "Les sources de ce type n'ont pas répondu. Le crédit a été rendu.", requestId, {
      ...(creditsLeft !== null ? { credits_left: creditsLeft } : {}),
    }, { ...headers, "retry-after": "30" });
  }

  const seen = new Set<string>();
  const unique = results.filter((r) => r.ok).flatMap((r) => r.records).map((r) => r.fields).filter((f) => {
    const k = JSON.stringify(f);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const flat = parsed.data.format === "flat";
  const all = flat ? flatRecords(unique) : normalizeRecords(unique);
  const { items, ...pageInfo } = paginate<unknown>(all, page);

  await log(200, "OK", all.length);
  return apiJson({
    success: true,
    request_id: requestId,
    type,
    query: check.value,
    ...pageInfo,
    ...(creditsLeft !== null ? { credits_left: creditsLeft } : { expires_at: expiresAt }),
    sources: { ok: okCount, failed: results.length - okCount },
    format: flat ? "flat" : "json",
    results: items,
  }, 200, requestId, headers);
}

export const Route = createFileRoute("/api/public/v1/search")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const u = new URL(request.url);
        return handle(request, Object.fromEntries(u.searchParams.entries()));
      },
      POST: async ({ request }) => handle(request, (await request.json().catch(() => ({}))) as Record<string, unknown>),
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS_HEADERS }),
    },
  },
});
