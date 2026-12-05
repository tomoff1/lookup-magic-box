import { createFileRoute } from "@tanstack/react-router";
import { makeRequestId } from "@/lib/public-api";
import { apiError, apiJson, CORS_HEADERS, creditHeaders, peekKey, rateHeaders, readApiKey, readCallerIp } from "@/lib/public-api.server";
import { isTempApiKey } from "@/lib/temp-api-keys";

export const Route = createFileRoute("/api/public/v1/usage")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const requestId = makeRequestId(request.headers.get("x-request-id"));
        const key = readApiKey(request);
        if (!key) return apiError("UNAUTHORIZED", "Clé API manquante.", requestId);
        if (isTempApiKey(key)) {
          return apiError("NOT_FOUND", "Le suivi d'utilisation n'existe que pour les clés permanentes.", requestId);
        }
        const peek = await peekKey(key, requestId, readCallerIp(request));
        if (!peek.ok) return peek.response;
        const { info } = peek;
        const headers = { ...creditHeaders(info.daily_credits, info.credits_left), ...rateHeaders(info) };
        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
        const { data, error } = await db.rpc("api_key_usage_summary", { _key_id: info.id });
        if (error) return apiError("SERVICE_UNAVAILABLE", "Suivi momentanément indisponible.", requestId, {}, headers);
        return apiJson({
          success: true,
          request_id: requestId,
          credits_left: info.credits_left,
          daily_credits: info.daily_credits,
          total_calls: info.total_calls,
          period_days: 7,
          ...(data as Record<string, unknown>),
        }, 200, requestId, headers);
      },
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS_HEADERS }),
    },
  },
});
