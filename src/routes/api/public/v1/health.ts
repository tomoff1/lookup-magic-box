import { createFileRoute } from "@tanstack/react-router";
import { API_VERSION, makeRequestId } from "@/lib/public-api";
import { apiJson, CORS_HEADERS } from "@/lib/public-api.server";

export const Route = createFileRoute("/api/public/v1/health")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const requestId = makeRequestId(request.headers.get("x-request-id"));
        let database: "ok" | "down" = "down";
        try {
          const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
          const { error } = await db.from("api_connectors").select("id", { head: true, count: "exact" }).limit(1);
          database = error ? "down" : "ok";
        } catch {
          database = "down";
        }
        return apiJson({
          success: true,
          request_id: requestId,
          status: database === "ok" ? "ok" : "degraded",
          version: API_VERSION,
          database,
          permanent_keys: database === "ok" ? "available" : "unavailable",
          time: new Date().toISOString(),
        }, 200, requestId);
      },
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS_HEADERS }),
    },
  },
});
