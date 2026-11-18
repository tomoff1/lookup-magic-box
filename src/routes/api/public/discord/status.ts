import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { classifyStatus, combineStates, type ModuleState } from "@/lib/module-status";

const GATEWAY = "https://connector-gateway.lovable.dev/discord";
const CHANNEL_ID = "1572556464722157568"; // #status du serveur LookupDB
const ICON: Record<ModuleState, string> = { ok: "✅", degraded: "🟡", down: "❌", unknown: "⚪" };

async function discord(path: string, init: RequestInit = {}) {
  const lk = process.env["LOVABLE_API_KEY"];
  const dk = process.env["DISCORD_API_KEY"];
  if (!lk || !dk) throw new Error("Discord non configuré");
  const res = await fetch(`${GATEWAY}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${lk}`, "X-Connection-Api-Key": dk, "Content-Type": "application/json" },
  });
  if (!res.ok) throw new Error(`Discord ${res.status}: ${await res.text()}`);
  return res.json();
}

async function buildEmbed() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("api_connectors").select("category,last_status,last_called_at").eq("active", true);
  const rows = data ?? [];
  const states = rows.map((r) => classifyStatus(r.last_status));
  const n = (s: ModuleState) => states.filter((x) => x === s).length;
  const byCat = new Map<string, ModuleState[]>();
  rows.forEach((r, i) => byCat.set(r.category, [...(byCat.get(r.category) ?? []), states[i]]));
  const cats = [...byCat.entries()].sort((a, b) => a[0].localeCompare(b[0]))
    .map(([c, s]) => `${ICON[combineStates(s)]} ${c}`);
  const last = rows.map((r) => r.last_called_at).filter(Boolean).sort().pop();
  const global = n("down") === 0 && n("degraded") === 0 ? ["🟢", "Tous les systèmes sont opérationnels", 0x22c55e]
    : n("ok") === 0 ? ["🔴", "Panne majeure du système", 0xef4444] : ["🟡", "Panne partielle du système", 0xeab308];
  const half = Math.ceil(cats.length / 2);
  return {
    title: "⚙️ LookupDB — Statut",
    url: "https://lookupdb.org/statut",
    color: global[2] as number,
    description: `${global[0]} **${global[1]}**`,
    fields: [
      { name: "Vue d'ensemble", value: [
        `✅ Services opérationnels : **${n("ok")}/${rows.length}**`,
        `🟡 Perturbés : **${n("degraded")}**`,
        `❌ En panne : **${n("down")}**`,
        `⚪ Non testés : **${n("unknown")}**`,
      ].map((l) => `> ${l}`).join("\n") },
      { name: "Catégories", value: cats.slice(0, half).join("\n") || "—", inline: true },
      { name: "\u200b", value: cats.slice(half).join("\n") || "\u200b", inline: true },
      { name: "📅 Dernière vérification", value: last ? `<t:${Math.floor(new Date(last).getTime() / 1000)}:R>` : "—" },
    ],
    footer: { text: "Ce panneau s'actualise automatiquement toutes les 5 minutes · lookupdb.org" },
    timestamp: new Date().toISOString(),
  };
}

export const Route = createFileRoute("/api/public/discord/status")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        try {
          const me = await discord("/users/@me");
          const msgs = (await discord(`/channels/${CHANNEL_ID}/messages?limit=50`)) as { id: string; author: { id: string } }[];
          const mine = msgs.find((m) => m.author.id === me.id);
          const body = JSON.stringify({ content: "", embeds: [await buildEmbed()] });
          if (mine) await discord(`/channels/${CHANNEL_ID}/messages/${mine.id}`, { method: "PATCH", body });
          else await discord(`/channels/${CHANNEL_ID}/messages`, { method: "POST", body });
          return Response.json({ ok: true, updated: !!mine });
        } catch (e) {
          console.error(e);
          return Response.json({ ok: false, error: String(e) }, { status: 502 });
        }
      },
    },
  },
});
