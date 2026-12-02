import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { hashApiKey, isWellFormedKey } from "@/lib/api-keys";
import { getTempApiKeySecret, isTempApiKey, verifyTempApiKey } from "@/lib/temp-api-keys";
import { getFallbackConnectors, takeRateSlot } from "@/lib/fallback-connectors";
import type { ConnectorConfig } from "@/lib/connector-runtime";
import { getSearchType } from "@/lib/search-types";
import { validateQuery } from "@/lib/query-validation";

const TYPE_MAPPING: Record<string, string> = {
  identite: "name", telephone: "phone", email: "mail", pseudo: "username", discord: "discord", ip: "ip",
  ulp: "ulp", plaque: "plate", adresse: "address", advanced: "advanced", intelx: "intelx", domain: "domain",
  fivem: "fivem", snapchat: "snapchat", tiktok: "tiktok",
};
const tempKeyHits = new Map<string, number[]>();
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "access-control-allow-origin": "*" } });

async function handle(request: Request, params: Record<string, unknown>) {
  const key = request.headers.get("x-api-key") ?? request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  const tempKey = isTempApiKey(key);
  if (!tempKey && !isWellFormedKey(key)) return json({ error: "Clé API manquante ou invalide." }, 401);
  const parsed = z.object({ type: z.string().min(1).max(30), query: z.string().trim().min(1).max(300) }).safeParse(params);
  if (!parsed.success) return json({ error: "Paramètres requis : type et query." }, 400);
  const { type, query } = parsed.data;
  if (!getSearchType(type)) return json({ error: "Type de recherche inconnu." }, 400);
  const check = validateQuery(type, query);
  if (!check.ok) return json({ error: check.message ?? "Format invalide." }, 400);

  let left: number | null = null;
  let expiresAt: string | null = null;
  let connectors: ConnectorConfig[] = [];

  if (tempKey) {
    const verified = await verifyTempApiKey(getTempApiKeySecret(), key);
    if (!verified.ok) {
      return json(
        { error: verified.reason === "expired" ? "Clé API expirée." : "Clé API manquante ou invalide." },
        verified.reason === "expired" ? 403 : 401,
      );
    }
    if (!takeRateSlot(tempKeyHits, key, Date.now())) return json({ error: "Limite horaire de cette clé atteinte." }, 429);
    expiresAt = verified.expiresAt ? new Date(verified.expiresAt * 1000).toISOString() : null;
    try {
      const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
      const { data, error } = await db.from("api_connectors").select("*").eq("active", true).eq("category", type);
      if (!error && data?.length) connectors = data as unknown as ConnectorConfig[];
    } catch {
      // Base en pause : bascule sur les connecteurs de secours.
    }
    if (!connectors.length) connectors = getFallbackConnectors(type);
  } else {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: remaining, error: rpcErr } = await db.rpc("api_key_consume" as never, { _hash: await hashApiKey(key!) } as never);
    if (rpcErr) return json({ error: "Base de données en pause : utilise une clé temporaire créée depuis le bot Telegram." }, 503);
    if (remaining === -2) return json({ error: "Clé API expirée." }, 403);
    if (typeof remaining !== "number" || remaining < 0) return json({ error: "Clé désactivée, inconnue ou crédits du jour épuisés." }, 403);
    left = remaining;
    const { data } = await db.from("api_connectors").select("*").eq("active", true).eq("category", type);
    connectors = (data ?? []) as unknown as ConnectorConfig[];
  }

  if (!connectors.length) return json({ error: "Aucun module actif pour ce type." }, 503);
  const { callConnector } = await import("@/lib/connector-runtime");
  const results = await Promise.all(connectors.map((c) => callConnector(c as never, check.value, TYPE_MAPPING[type] || type)));
  const seen = new Set<string>();
  const records = results.filter((r) => r.ok).flatMap((r) => r.records).filter((rec) => {
    const k = JSON.stringify(rec.fields);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return json({
    type,
    query: check.value,
    count: records.length,
    ...(left !== null ? { credits_left: left } : { expires_at: expiresAt }),
    results: records.map((r) => r.fields),
  });
}

export const Route = createFileRoute("/api/public/v1/search")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const u = new URL(request.url);
        return handle(request, { type: u.searchParams.get("type") ?? "", query: u.searchParams.get("query") ?? "" });
      },
      POST: async ({ request }) => handle(request, (await request.json().catch(() => ({}))) as Record<string, unknown>),
      OPTIONS: async () => new Response(null, { headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "x-api-key, authorization, content-type", "access-control-allow-methods": "GET, POST, OPTIONS" } }),
    },
  },
});
