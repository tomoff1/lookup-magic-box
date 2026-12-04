import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/v1/docs")({
  server: {
    handlers: {
      GET: async ({ request }) => new Response(null, { status: 301, headers: { Location: new URL("/docs", request.url).toString() } }),
    },
  },
});
