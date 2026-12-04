import { createFileRoute } from "@tanstack/react-router";
import { buildOpenApiSpec } from "@/lib/public-api-spec";
import { CORS_HEADERS } from "@/lib/public-api.server";

export const Route = createFileRoute("/api/public/v1/openapi.json")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        new Response(JSON.stringify(buildOpenApiSpec(new URL(request.url).origin), null, 2), {
          headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300", ...CORS_HEADERS },
        }),
    },
  },
});
