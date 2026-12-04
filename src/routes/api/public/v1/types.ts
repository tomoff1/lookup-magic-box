import { createFileRoute } from "@tanstack/react-router";
import { listPublicTypes, makeRequestId } from "@/lib/public-api";
import { apiJson, CORS_HEADERS } from "@/lib/public-api.server";

export const Route = createFileRoute("/api/public/v1/types")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const requestId = makeRequestId(request.headers.get("x-request-id"));
        let categories: string[] = [];
        try {
          const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
          const { data } = await db.from("api_connectors").select("category").eq("active", true);
          categories = (data ?? []).map((r) => String(r.category));
        } catch {
          categories = [];
        }
        return apiJson({ success: true, request_id: requestId, types: listPublicTypes(categories) }, 200, requestId, {
          "cache-control": "public, max-age=60",
        });
      },
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS_HEADERS }),
    },
  },
});
