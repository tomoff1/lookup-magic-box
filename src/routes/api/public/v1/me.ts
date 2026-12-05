import { createFileRoute } from "@tanstack/react-router";
import { TEMP_KEY_HOURLY_LIMIT } from "@/lib/fallback-connectors";
import { makeRequestId } from "@/lib/public-api";
import { apiError, apiJson, CORS_HEADERS, creditHeaders, peekKey, rateHeaders, readApiKey, readCallerIp } from "@/lib/public-api.server";
import { getTempApiKeySecret, isTempApiKey, verifyTempApiKey } from "@/lib/temp-api-keys";

export const Route = createFileRoute("/api/public/v1/me")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const requestId = makeRequestId(request.headers.get("x-request-id"));
        const key = readApiKey(request);
        if (!key) return apiError("UNAUTHORIZED", "Clé API manquante.", requestId);
        if (isTempApiKey(key)) {
          const v = await verifyTempApiKey(getTempApiKeySecret(), key);
          if (!v.ok) {
            return v.reason === "expired"
              ? apiError("KEY_EXPIRED", "Clé API temporaire expirée.", requestId)
              : apiError("UNAUTHORIZED", "Clé API manquante ou invalide.", requestId);
          }
          return apiJson({
            success: true,
            request_id: requestId,
            key_type: "temporary",
            expires_at: v.expiresAt ? new Date(v.expiresAt * 1000).toISOString() : null,
            hourly_limit: TEMP_KEY_HOURLY_LIMIT,
          }, 200, requestId);
        }
        const peek = await peekKey(key, requestId, readCallerIp(request));
        if (!peek.ok) return peek.response;
        const { info } = peek;
        return apiJson({
          success: true,
          request_id: requestId,
          key_type: "permanent",
          name: info.name,
          credits_left: info.credits_left,
          daily_credits: info.daily_credits,
          credits_reset_at: new Date(Number(creditHeaders(0, 0)["x-credits-reset"]) * 1000).toISOString(),
          expires_at: info.expires_at,
          total_calls: info.total_calls,
          last_used_at: info.last_used_at,
          rate_per_minute: info.rate_per_minute,
          calls_last_minute: info.recent_calls,
          allowed_types: info.allowed_types?.length ? info.allowed_types : "all",
          ip_restricted: !!info.allowed_ips?.length,
        }, 200, requestId, { ...creditHeaders(info.daily_credits, info.credits_left), ...rateHeaders(info) });
      },
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS_HEADERS }),
    },
  },
});
