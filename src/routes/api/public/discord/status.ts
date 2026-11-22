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

const LOGO = "https://lookupdb.org/__l5e/assets-v1/7bc4958f-c4a4-4df3-b1d6-8a6b0520082e/lookup-ip-exe-logo.png";
const BUTTONS = [{ type: 1, components: [
  { type: 2, style: 5, label: "Site", emoji: { name: "🌐" }, url: "https://lookupdb.org" },
  { type: 2, style: 5, label: "Statut en direct", emoji: { name: "📊" }, url: "https://lookupdb.org/statut" },
  { type: 2, style: 5, label: "Tarifs", emoji: { name: "💎" }, url: "https://lookupdb.org/tarifs" },
  { type: 2, style: 5, label: "Telegram", emoji: { name: "✈️" }, url: "https://t.me/lookupdb1" },
] }];

async function buildEmbed() {
  const t0 = Date.now();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("api_connectors").select("category,last_status,last_called_at").eq("active", true);
  const ping = Date.now() - t0;
  const rows = data ?? [];
  const { count: searches24h } = await supabaseAdmin.from("search_logs").select("*", { count: "exact", head: true })
    .gte("created_at", new Date(Date.now() - 86400000).toISOString());
  const states = rows.map((r) => classifyStatus(r.last_status));
  const n = (s: ModuleState) => states.filter((x) => x === s).length;
  const byCat = new Map<string, ModuleState[]>();
  rows.forEach((r, i) => byCat.set(r.category, [...(byCat.get(r.category) ?? []), states[i]]));
  const currentDown = [...byCat.entries()]
    .filter(([, s]) => combineStates(s) === "down")
    .map(([c]) => c)
    .sort();
  const { data: ps } = await supabaseAdmin
    .from("payment_settings")
    .select("last_down_modules")
    .eq("id", 1)
    .maybeSingle();
  const prevDown = new Set(ps?.last_down_modules ?? []);
  const newlyDown = currentDown.filter((c) => !prevDown.has(c));
  const recovered = [...prevDown].filter((c) => !currentDown.includes(c));
  if (newlyDown.length > 0) {
    const { sendAdminTelegramAlert, escapeHtml } = await import("@/lib/telegram-alerts.server");
    await sendAdminTelegramAlert(
      "module_down",
      `🚨 <b>Module en panne détecté</b>\n\n❌ Hors ligne : <b>${escapeHtml(newlyDown.join(", "))}</b>\n📊 Voir https://lookupdb.org/statut`,
    );
  }
  if (recovered.length > 0) {
    const { sendAdminTelegramAlert, escapeHtml } = await import("@/lib/telegram-alerts.server");
    await sendAdminTelegramAlert(
      "module_down",
      `✅ <b>Module rétabli</b>\n\n🟢 De retour en ligne : <b>${escapeHtml(recovered.join(", "))}</b>\n📊 Voir https://lookupdb.org/statut`,
    );
  }
  if (JSON.stringify(currentDown) !== JSON.stringify(ps?.last_down_modules ?? [])) {
    await supabaseAdmin.from("payment_settings").update({ last_down_modules: currentDown }).eq("id", 1);
  }
  const cats = [...byCat.entries()].sort((a, b) => a[0].localeCompare(b[0]))
    .map(([c, s]) => `${ICON[combineStates(s)]} ${c}`);
  const last = rows.map((r) => r.last_called_at).filter(Boolean).sort().pop();
  const global = n("down") === 0 && n("degraded") === 0 ? ["🟢", "Tous les systèmes sont opérationnels", 0x22c55e]
    : n("ok") === 0 ? ["🔴", "Panne majeure du système", 0xef4444] : ["🟡", "Panne partielle du système", 0xeab308];
  const third = Math.ceil(cats.length / 3);
  const pct = rows.length ? Math.round((n("ok") / rows.length) * 100) : 0;
  const bar = "🟩".repeat(Math.round(pct / 10)) + "⬛".repeat(10 - Math.round(pct / 10));
  return {
    author: { name: "LookupDB · Centre de statut", icon_url: LOGO, url: "https://lookupdb.org" },
    thumbnail: { url: LOGO },
    title: "⚙️ LookupDB — Statut",
    url: "https://lookupdb.org/statut",
    color: global[2] as number,
    description: `${global[0]} **${global[1]}**\n\n${bar} **${pct}%** disponibles`,
    fields: [
      { name: "Vue d'ensemble", value: [
        `✅ Services opérationnels : **${n("ok")}/${rows.length}**`,
        `🟡 Perturbés : **${n("degraded")}**`,
        `❌ En panne : **${n("down")}**`,
        `⚪ Non testés : **${n("unknown")}**`,
      ].map((l) => `> ${l}`).join("\n") },
      { name: "⚡ Latence", value: `\`${ping} ms\``, inline: true },
      { name: "🔎 Recherches 24 h", value: `\`${searches24h ?? 0}\``, inline: true },
      { name: "🧩 Modules", value: `\`${rows.length}\``, inline: true },
      { name: "📂 Catégories", value: cats.slice(0, third).join("\n") || "—", inline: true },
      { name: "\u200b", value: cats.slice(third, third * 2).join("\n") || "\u200b", inline: true },
      { name: "\u200b", value: cats.slice(third * 2).join("\n") || "\u200b", inline: true },
      { name: "📅 Dernière vérification", value: last ? `<t:${Math.floor(new Date(last).getTime() / 1000)}:R>` : "—" },
    ],
    footer: { icon_url: LOGO, text: "Ce panneau s'actualise automatiquement toutes les 5 minutes · lookupdb.org" },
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
          const body = JSON.stringify({ content: "", embeds: [await buildEmbed()], components: BUTTONS });
          if (mine) await discord(`/channels/${CHANNEL_ID}/messages/${mine.id}`, { method: "PATCH", body });
          else await discord(`/channels/${CHANNEL_ID}/messages`, { method: "POST", body });
          const { runDiscordNewAccountScan } = await import("@/lib/discord-guard.server");
          const guard = await runDiscordNewAccountScan().catch((err) => ({
            ok: false,
            checked: 0,
            alerted: 0,
            error: String(err),
          }));
          return Response.json({ ok: true, updated: !!mine, guard });
        } catch (e) {
          console.error(e);
          return Response.json({ ok: false, error: String(e) }, { status: 502 });
        }
      },
    },
  },
});
