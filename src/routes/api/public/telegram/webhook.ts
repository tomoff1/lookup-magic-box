import { createFileRoute } from "@tanstack/react-router";

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const Route = createFileRoute("/api/public/telegram/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const bot = await import("@/lib/telegram-bot.server");
        const expected = await bot.expectedSecret();
        const actual = request.headers.get("X-Telegram-Bot-Api-Secret-Token") ?? "";
        if (!safeEqual(actual, expected)) return new Response("Unauthorized", { status: 401 });

        let update: Parameters<typeof bot.handleUpdate>[0];
        try {
          update = await request.json();
        } catch {
          return new Response("Bad request", { status: 400 });
        }
        if (typeof update?.update_id !== "number") return Response.json({ ok: true, ignored: true });

        await bot.handleUpdate(update);
        return Response.json({ ok: true });
      },
    },
  },
});
