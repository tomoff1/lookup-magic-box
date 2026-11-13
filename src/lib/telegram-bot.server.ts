/**
 * Bot Telegram LookupDB : menu à boutons, recherches, quotas, menu admin.
 * Exécuté côté serveur uniquement (webhook /api/public/telegram/webhook).
 */
import { SEARCH_TYPES, getSearchType } from "./search-types";
import { validateQuery } from "./query-validation";
import { groupFields } from "./field-labels";

const GATEWAY = "https://connector-gateway.lovable.dev/telegram";
const DISCORD_URL = "https://discord.gg/lookupdb";
const DEFAULT_DAILY = 25;

const EMOJI: Record<string, string> = {
  all: "🌐", identite: "🪪", telephone: "📞", email: "📧", pseudo: "🕵️", discord: "💬", ip: "📡",
  domain: "🌍", advanced: "🎛", intelx: "🔎", fivem: "🎮", roblox: "🧱", minecraft: "⛏", steam: "🚂",
  xbox: "🟩", twitch: "🟣", youtube: "▶️", reddit: "🤖", github: "🐙", medal: "🏅", snapchat: "👻",
  tiktok: "🎵", ulp: "🔑", plaque: "🚗", vin: "🔧", adresse: "🏠", siren: "🏢", iban: "💳",
  bic: "🏦", nir: "🛡", imei: "📱", crypto: "₿",
};

const TYPE_MAPPING: Record<string, string> = {
  identite: "name", telephone: "phone", email: "mail", pseudo: "username", discord: "discord", ip: "ip",
  ulp: "ulp", plaque: "plate", adresse: "address", advanced: "advanced", intelx: "intelx", domain: "domain",
  fivem: "fivem", snapchat: "snapchat", tiktok: "tiktok",
};

type Kb = { text: string; callback_data?: string; url?: string }[][];

interface Env {
  lovableKey: string;
  tgKey: string;
  adminId: number | null;
}

function getEnv(): Env {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const tgKey = process.env["TELEGRAM_API_KEY"];
  if (!lovableKey || !tgKey) throw new Error("Telegram connector not configured");
  const adminRaw = process.env["TELEGRAM_ADMIN_ID"];
  const adminId = adminRaw && /^\d+$/.test(adminRaw.trim()) ? Number(adminRaw.trim()) : null;
  return { lovableKey, tgKey, adminId };
}

export async function deriveWebhookSecret(tgKey: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`telegram-webhook:${tgKey}`));
  let bin = "";
  new Uint8Array(buf).forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function expectedSecret(): Promise<string> {
  return deriveWebhookSecret(getEnv().tgKey);
}

let lastResult: { message_id?: number } | null = null;

async function tg(method: string, body: Record<string, unknown>) {
  const env = getEnv();
  const res = await fetch(`${GATEWAY}/${method}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.lovableKey}`,
      "X-Connection-Api-Key": env.tgKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const txt = await res.text();
  if (!res.ok) console.error(`Telegram ${method} failed [${res.status}]`, txt.slice(0, 300));
  lastResult = res.ok ? (JSON.parse(txt) as { result?: { message_id?: number } }).result ?? null : null;
  return res.ok;
}

async function sendDocument(chatId: number, filename: string, content: string, caption: string) {
  const env = getEnv();
  const form = new FormData();
  form.append("chat_id", String(chatId));
  form.append("caption", caption);
  form.append("document", new Blob([content], { type: "text/plain" }), filename);
  const res = await fetch(`${GATEWAY}/sendDocument`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.lovableKey}`, "X-Connection-Api-Key": env.tgKey },
    body: form,
  });
  if (!res.ok) console.error("Telegram sendDocument failed", res.status, (await res.text()).slice(0, 300));
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function say(chatId: number, text: string, keyboard?: Kb) {
  return tg("sendMessage", {
    chat_id: chatId,
    text: text.slice(0, 4000),
    parse_mode: "HTML",
    disable_web_page_preview: true,
    ...(keyboard ? { reply_markup: { inline_keyboard: keyboard } } : {}),
  });
}

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

interface TgUser {
  telegram_id: number;
  credits: number;
  daily_credits: number;
  banned: boolean;
  pending_type: string | null;
  total_searches: number;
  last_reset: string;
  first_name?: string | null;
}

async function ensureUser(from: { id: number; username?: string; first_name?: string }): Promise<TgUser> {
  const supabase = await db();
  const today = new Date().toISOString().slice(0, 10);
  const { data: existing } = await supabase.from("telegram_users").select("*").eq("telegram_id", from.id).maybeSingle();
  if (!existing) {
    const { data } = await supabase
      .from("telegram_users")
      .insert({ telegram_id: from.id, username: from.username ?? null, first_name: from.first_name ?? null, credits: DEFAULT_DAILY, daily_credits: DEFAULT_DAILY })
      .select("*")
      .single();
    return data as TgUser;
  }
  const patch: { last_seen_at: string; username: string | null; first_name: string | null; credits?: number; last_reset?: string } = { last_seen_at: new Date().toISOString(), username: from.username ?? null, first_name: from.first_name ?? null };
  const user = existing as TgUser;
  if (user.last_reset < today) {
    patch.credits = user.daily_credits;
    patch.last_reset = today;
    user.credits = user.daily_credits;
  }
  await supabase.from("telegram_users").update(patch).eq("telegram_id", from.id);
  return user;
}

async function getMaintenance() {
  const supabase = await db();
  const { data } = await supabase.from("site_settings").select("maintenance_active, maintenance_message").eq("id", 1).maybeSingle();
  return { active: !!data?.maintenance_active, message: data?.maintenance_message ?? "" };
}

async function activeTypes(): Promise<Set<string>> {
  const supabase = await db();
  const { data } = await supabase.from("api_connectors").select("category, last_status").eq("active", true);
  return new Set((data ?? []).map((r) => r.category as string));
}

async function mainMenu(chatId: number, isAdmin: boolean, user?: TgUser) {
  const types = await activeTypes();
  const available = SEARCH_TYPES.filter((t) => types.has(t.id));
  const rows: Kb = [];
  const all = available.find((t) => t.id === "all");
  if (all) rows.push([{ text: `${EMOJI.all} Recherche ALL`, callback_data: "t:all" }]);
  const others = available.filter((t) => t.id !== "all");
  for (let i = 0; i < others.length; i += 2) {
    rows.push(others.slice(i, i + 2).map((t) => ({ text: `${EMOJI[t.id] ?? "🔹"} ${t.label}`, callback_data: `t:${t.id}` })));
  }
  rows.push([
    { text: "👤 Mon compte", callback_data: "me" },
    { text: "💬 Discord", url: DISCORD_URL },
  ]);
  if (isAdmin) rows.push([{ text: "🛠 Menu admin", callback_data: "adm" }]);
  const supabase = await db();
  const since = new Date(Date.now() - 5 * 60000).toISOString();
  const [{ count: onBot }, { data: siteNow }, { count: totalSearch }] = await Promise.all([
    supabase.from("telegram_users").select("telegram_id", { count: "exact", head: true }).gte("last_seen_at", since),
    supabase.from("site_visits").select("visitor_id").gte("created_at", since).limit(1000),
    supabase.from("telegram_search_logs").select("*", { count: "exact", head: true }),
  ]);
  const onSite = new Set((siteNow ?? []).map((v: { visitor_id: string }) => v.visitor_id)).size;
  const name = user?.first_name ? esc(user.first_name) : "toi";
  const credits = user ? `\n⚡ Crédits : <b>${user.credits}</b>/${user.daily_credits}  ${"▰".repeat(Math.round((user.credits / Math.max(user.daily_credits, 1)) * 10))}${"▱".repeat(10 - Math.round((user.credits / Math.max(user.daily_credits, 1)) * 10))}` : "";
  await say(
    chatId,
    `<b>🗄 L O O K U P D B</b>\n━━━━━━━━━━━━━━━\n👋 Salut <b>${name}</b> !${credits}\n\n🟢 En ligne : <b>${onSite}</b> sur le site · <b>${onBot ?? 0}</b> sur le bot\n🔎 Recherches faites sur le bot : <b>${totalSearch ?? 0}</b>\n🧩 Modules actifs : <b>${available.length}</b>\n━━━━━━━━━━━━━━━\n👇 Choisis un module :`,
    rows,
  );
}

async function adminMenu(chatId: number) {
  await say(
    chatId,
    "<b>🛠 Administration LookupDB</b>\n\n" +
      "<code>/ban ID</code> · <code>/unban ID</code>\n" +
      "<code>/credits ID NOMBRE</code> — définir les crédits du jour\n" +
      "<code>/limite ID NOMBRE</code> — quota quotidien d’un utilisateur\n" +
      "<code>/user ID</code> — fiche utilisateur\n<code>/enligne</code> — qui est en ligne\n" +
      "<code>/annonce TEXTE</code> — message à tous\n" +
      "<code>/maintenance on MESSAGE</code> · <code>/maintenance off</code>",
    [
      [{ text: "🟢 Qui est en ligne", callback_data: "a:online" }],
      [{ text: "📊 Statistiques", callback_data: "a:stats" }, { text: "👥 Derniers users", callback_data: "a:users" }],
      [{ text: "🚧 Maintenance ON", callback_data: "a:mon" }, { text: "✅ Maintenance OFF", callback_data: "a:moff" }],
      [{ text: "⬅️ Menu", callback_data: "menu" }],
    ],
  );
}

async function stats(chatId: number) {
  const supabase = await db();
  const since = new Date(Date.now() - 86400000).toISOString();
  const [users, banned, searches, today, active] = await Promise.all([
    supabase.from("telegram_users").select("telegram_id", { count: "exact", head: true }),
    supabase.from("telegram_users").select("telegram_id", { count: "exact", head: true }).eq("banned", true),
    supabase.from("telegram_search_logs").select("*", { count: "exact", head: true }),
    supabase.from("telegram_search_logs").select("*", { count: "exact", head: true }).gte("created_at", since),
    supabase.from("telegram_users").select("telegram_id", { count: "exact", head: true }).gte("last_seen_at", since),
  ]);
  const m = await getMaintenance();
  await say(
    chatId,
    `<b>📊 Statistiques du bot</b>\n👥 Utilisateurs : <b>${users.count ?? 0}</b>\n🟢 Actifs 24 h : <b>${active.count ?? 0}</b>\n🚫 Bannis : <b>${banned.count ?? 0}</b>\n🔎 Recherches (total) : <b>${searches.count ?? 0}</b>\n🔎 Recherches 24 h : <b>${today.count ?? 0}</b>\n🚧 Maintenance : <b>${m.active ? "ACTIVE" : "non"}</b>`,
    [[{ text: "⬅️ Admin", callback_data: "adm" }]],
  );
}

async function online(chatId: number) {
  const supabase = await db();
  const since = new Date(Date.now() - 5 * 60000).toISOString();
  const [{ data: tgRows }, { data: visits }] = await Promise.all([
    supabase.from("telegram_users").select("telegram_id, username, first_name, last_seen_at").gte("last_seen_at", since).order("last_seen_at", { ascending: false }).limit(30),
    supabase.from("site_visits").select("visitor_id, user_id, path, device, country, created_at").gte("created_at", since).order("created_at", { ascending: false }).limit(1000),
  ]);
  const byVisitor = new Map<string, { user_id: string | null; path: string; device: string | null; country: string | null; created_at: string }>();
  for (const v of visits ?? []) if (!byVisitor.has(v.visitor_id)) byVisitor.set(v.visitor_id, v);
  const site = [...byVisitor.values()];
  const userIds = [...new Set(site.map((v) => v.user_id).filter(Boolean))] as string[];
  const names = new Map<string, string>();
  if (userIds.length) {
    const { data: profs } = await supabase.from("profiles").select("id, username, display_name").in("id", userIds);
    for (const p of profs ?? []) names.set(p.id, p.username ?? p.display_name ?? "compte");
  }
  const ago = (iso: string) => {
    const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
    return s < 60 ? `${s} s` : `${Math.round(s / 60)} min`;
  };
  const dev = (d: string | null) => (d === "mobile" ? "📱" : d === "tablet" ? "📟" : "💻");
  const siteLines = site.slice(0, 25).map((v) => `${dev(v.device)} ${v.user_id ? "<b>" + esc(names.get(v.user_id) ?? "compte") + "</b>" : "visiteur"} · <code>${esc(v.path)}</code>${v.country ? " · " + esc(v.country) : ""} · ${ago(v.created_at)}`);
  const tgLines = (tgRows ?? []).map((r) => `🤖 ${r.username ? "@" + esc(r.username) : esc(r.first_name ?? "?")} · <code>${r.telegram_id}</code> · ${ago(r.last_seen_at)}`);
  const accounts = site.filter((v) => v.user_id).length;
  await say(
    chatId,
    `<b>🟢 En ligne maintenant</b> (5 dernières min)\n\n🌐 <b>Site : ${site.length}</b> (dont ${accounts} connectés)\n${siteLines.join("\n") || "Personne."}${site.length > 25 ? `\n… +${site.length - 25}` : ""}\n\n🤖 <b>Bot Telegram : ${tgLines.length}</b>\n${tgLines.join("\n") || "Personne."}`,
    [[{ text: "🔄 Actualiser", callback_data: "a:online" }, { text: "⬅️ Admin", callback_data: "adm" }]],
  );
}

async function userCard(chatId: number, id: number) {
  const supabase = await db();
  const { data } = await supabase.from("telegram_users").select("*").eq("telegram_id", id).maybeSingle();
  if (!data) return void (await say(chatId, "Utilisateur introuvable."));
  await say(
    chatId,
    `<b>👤 ${esc(data.first_name ?? "?")}</b> ${data.username ? "@" + esc(data.username) : ""}\nID : <code>${data.telegram_id}</code>\nCrédits : ${data.credits}/${data.daily_credits}\nRecherches : ${data.total_searches}\nStatut : ${data.banned ? "🚫 banni" : "✅ actif"}\nDernière activité : ${new Date(data.last_seen_at).toLocaleString("fr-FR")}`,
    [[
      data.banned
        ? { text: "✅ Débannir", callback_data: `a:unban:${id}` }
        : { text: "🚫 Bannir", callback_data: `a:ban:${id}` },
      { text: "⬅️ Admin", callback_data: "adm" },
    ]],
  );
}

async function setBan(chatId: number, id: number, banned: boolean, adminId: number) {
  if (id === adminId) return void (await say(chatId, "Tu ne peux pas te bannir toi-même."));
  const supabase = await db();
  const { data } = await supabase.from("telegram_users").update({ banned }).eq("telegram_id", id).select("telegram_id");
  if (!data?.length) return void (await say(chatId, "Utilisateur introuvable."));
  await say(chatId, banned ? `🚫 <code>${id}</code> est banni.` : `✅ <code>${id}</code> est débanni.`);
}

async function broadcast(chatId: number, text: string) {
  const supabase = await db();
  const { data } = await supabase.from("telegram_users").select("telegram_id").eq("banned", false).order("last_seen_at", { ascending: false }).limit(900);
  const ids = (data ?? []).map((r) => r.telegram_id as number);
  let sent = 0;
  for (let i = 0; i < ids.length; i += 15) {
    const results = await Promise.all(
      ids.slice(i, i + 15).map((id) => say(id, `📢 <b>LookupDB</b>\n\n${esc(text)}`, [[{ text: "💬 Discord", url: DISCORD_URL }]])),
    );
    sent += results.filter(Boolean).length;
  }
  await say(chatId, `📢 Annonce envoyée à <b>${sent}</b>/${ids.length} utilisateurs.`);
}

async function setMaintenance(chatId: number, on: boolean, message?: string) {
  const supabase = await db();
  const patch: { maintenance_active: boolean; updated_at: string; maintenance_started_at?: string; maintenance_message?: string } = { maintenance_active: on, updated_at: new Date().toISOString() };
  if (on) {
    patch.maintenance_started_at = new Date().toISOString();
    if (message) patch.maintenance_message = message.slice(0, 500);
  }
  const { error } = await supabase.from("site_settings").update(patch).eq("id", 1);
  if (error) {
    console.error("Maintenance update failed", error);
    return void (await say(chatId, "❌ Impossible de changer la maintenance."));
  }
  await say(chatId, on ? "🚧 Maintenance <b>activée</b> (site + bot)." : "✅ Site et bot <b>remis en ligne</b>.");
}

async function runSearch(chatId: number, user: TgUser, typeId: string, rawQuery: string, isAdmin: boolean) {
  const def = getSearchType(typeId);
  if (!def) return void (await say(chatId, "Module inconnu."));
  const check = validateQuery(typeId, rawQuery);
  if (!check.ok) {
    return void (await say(chatId, `⚠️ ${esc(check.message ?? "Format invalide.")}\nAucun crédit utilisé.`, [[{ text: "⬅️ Menu", callback_data: "menu" }]]));
  }
  if (user.credits < 1) {
    return void (await say(chatId, `⛔ Plus de crédits aujourd’hui (${user.daily_credits}/jour). Reviens demain.`, [[{ text: "💬 Discord", url: DISCORD_URL }]]));
  }
  const supabase = await db();
  const { data: connectors } = await supabase.from("api_connectors").select("*").eq("active", true).eq("category", typeId);
  if (!connectors?.length) return void (await say(chatId, "Aucune API active pour ce module. Aucun crédit utilisé."));

  await tg("sendChatAction", { chat_id: chatId, action: "typing" });
  await say(chatId, `${EMOJI[typeId] ?? "🔎"} Recherche <b>${esc(def.label)}</b>\n<code>▱▱▱▱▱▱▱▱▱▱</code> 0 %\nConnexion aux bases…`);
  const loadingId = lastResult?.message_id;
  const steps = ["Connexion aux bases…", "Interrogation des sources…", "Analyse des fuites…", "Croisement des données…", "Mise en forme…"];
  let tick = 0;
  let done = false;
  const animate = (async () => {
    while (!done && loadingId && tick < 25) {
      await new Promise((r) => setTimeout(r, 1200));
      if (done) break;
      tick++;
      const pct = Math.min(95, tick * 6);
      const spin = ["◐", "◓", "◑", "◒"][tick % 4];
      const bar = "▰".repeat(Math.round(pct / 10)) + "▱".repeat(10 - Math.round(pct / 10));
      await tg("editMessageText", { chat_id: chatId, message_id: loadingId, parse_mode: "HTML", text: `${EMOJI[typeId] ?? "🔎"} Recherche <b>${esc(def.label)}</b>\n<code>${bar}</code> ${pct} %\n${spin} ${steps[Math.floor(tick / 3) % steps.length]}` });
      await tg("sendChatAction", { chat_id: chatId, action: "typing" });
    }
  })();
  const stopLoading = async () => {
    done = true;
    await animate.catch(() => undefined);
    if (loadingId) await tg("deleteMessage", { chat_id: chatId, message_id: loadingId });
  };

  const { callConnector } = await import("./connector-runtime");
  const results = await Promise.all(
    connectors.map(async (c) => {
      const res = await callConnector(c as never, check.value, TYPE_MAPPING[typeId] || typeId);
      await supabase.from("api_connectors").update({ last_status: res.status, last_called_at: new Date().toISOString() }).eq("id", c.id);
      return res;
    }),
  );
  await stopLoading();
  const ok = results.filter((r) => r.ok);
  if (!ok.length) {
    return void (await say(chatId, `❌ Les API sont indisponibles pour le moment. Aucun crédit utilisé.\n${esc(results.map((r) => r.status).join(" · ")).slice(0, 500)}`));
  }
  const seen = new Set<string>();
  const records = ok.flatMap((r) => r.records).filter((rec) => {
    const k = JSON.stringify(rec.fields);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  const { data: left } = await supabase.rpc("tg_consume_credit", { _tid: user.telegram_id });
  if (typeof left !== "number" || left < 0) {
    return void (await say(chatId, "⛔ Crédits épuisés ou compte suspendu."));
  }
  await supabase.from("telegram_search_logs").insert({ telegram_id: user.telegram_id, search_type: typeId, query: check.value, result_count: records.length });
  await supabase.from("telegram_users").update({ pending_type: typeId }).eq("telegram_id", user.telegram_id);

  const footer = `\n\n⚡ Crédits restants : <b>${left}</b>/${user.daily_credits}`;
  const kb: Kb = [[{ text: `🔁 Nouvelle recherche ${def.label}`, callback_data: `t:${typeId}` }, { text: "🏠 Menu", callback_data: "menu" }]];
  if (!records.length) {
    return void (await say(chatId, `🔍 <b>${esc(def.label)}</b> · <code>${esc(check.value)}</code>\n\nAucun résultat.${footer}`, kb));
  }

  const fileBlocks = records.map((rec, i) => {
    const groups = groupFields(rec.fields);
    const body = groups
      .map((g) => (g.title ? `  [${g.title}]\n` : "") + g.items.map((f) => `  ${f.label} : ${f.value}`).join("\n"))
      .join("\n");
    return `══ Résultat #${i + 1} ══\n${body}`;
  });
  const full = `LookupDB — ${def.label} — ${check.value}\n${new Date().toLocaleString("fr-FR")}\n${records.length} résultat(s)\n\n${fileBlocks.join("\n\n")}`;

  // Rendu Telegram : tout afficher, découpé en plusieurs messages (max 6).
  const chunks: string[] = [];
  let current = `✅ <b>${esc(def.label)}</b> · <code>${esc(check.value)}</code>\n📦 <b>${records.length}</b> résultat(s) · ${ok.length} source(s)\n━━━━━━━━━━━━━━━`;
  const push = (piece: string) => {
    if (current.length + piece.length > 3800) {
      chunks.push(current);
      current = "";
    }
    current += piece;
  };
  records.forEach((rec, i) => {
    push(`\n\n<b>🗂 Résultat #${i + 1}</b>`);
    for (const g of groupFields(rec.fields)) {
      if (g.title) push(`\n\n<b>▸ ${esc(g.title)}</b>`);
      g.items.forEach((f, j) => {
        const branch = j === g.items.length - 1 ? "└" : "├";
        push(`\n${branch} <b>${esc(f.label)}</b> : <code>${esc(f.value.slice(0, 3000))}</code>`);
      });
    }
  });
  chunks.push(current);
  const shown = chunks.slice(0, 15);
  const truncated = chunks.length > shown.length;
  for (let i = 0; i < shown.length; i++) {
    const last = i === shown.length - 1;
    const text = shown[i] + (last ? `${truncated ? "\n\n📄 La suite est dans le fichier joint." : ""}\n━━━━━━━━━━━━━━━${footer}` : "");
    await say(chatId, text, last ? kb : undefined);
  }
  if (truncated || records.length > 1) {
    await sendDocument(chatId, `lookupdb-${typeId}-${Date.now()}.txt`, full, `📄 Résultats complets (${records.length})`);
  }
  void isAdmin;
}

interface TgMessage {
  chat: { id: number };
  from?: { id: number; username?: string; first_name?: string };
  text?: string;
}
interface TgCallback {
  id: string;
  from: { id: number; username?: string; first_name?: string };
  data?: string;
  message?: { chat: { id: number } };
}

async function handleCommandOrText(msg: TgMessage, isAdmin: boolean, adminId: number | null) {
  const chatId = msg.chat.id;
  if (!msg.from || msg.chat.id !== msg.from.id) return; // messages privés uniquement
  const text = (msg.text ?? "").trim();
  if (!text) return;
  const user = await ensureUser(msg.from);
  const [cmdRaw, ...rest] = text.split(/\s+/);
  const ALIASES: Record<string, string> = { "/credit": "/credits", "/credis": "/credits", "/crédits": "/credits", "/crédit": "/credits", "/credi": "/credits", "/limit": "/limite", "/online": "/enligne", "/annonces": "/annonce", "/unbann": "/unban", "/bann": "/ban" };
  const cmd0 = cmdRaw.startsWith("/") ? cmdRaw.split("@")[0].toLowerCase() : "";
  const cmd = ALIASES[cmd0] ?? cmd0;
  const arg = rest.join(" ");

  const maint = await getMaintenance();
  if (maint.active && !isAdmin) {
    return void (await say(chatId, `🚧 <b>LookupDB est en maintenance.</b>\n${esc(maint.message)}`, [[{ text: "💬 Discord", url: DISCORD_URL }]]));
  }
  if (user.banned && !isAdmin) return void (await say(chatId, "🚫 Ton accès est suspendu."));

  if (cmd === "/start" || cmd === "/menu") return mainMenu(chatId, isAdmin, user);
  if (cmd === "/aide" || cmd === "/help") {
    return void (await say(chatId, "Appuie sur un module du menu, puis envoie la valeur à chercher (numéro, email, pseudo…).\n/menu — menu · /compte — mes crédits", [[{ text: "🏠 Menu", callback_data: "menu" }]]));
  }
  if (cmd === "/compte") return accountCard(chatId, user);

  if (isAdmin && cmd) {
    const [a, b] = rest;
    const id = Number(a);
    switch (cmd) {
      case "/admin": return adminMenu(chatId);
      case "/stats": return stats(chatId);
      case "/enligne": return online(chatId);
      case "/user": return Number.isFinite(id) ? userCard(chatId, id) : void (await say(chatId, "Usage : /user ID"));
      case "/ban": return Number.isFinite(id) ? setBan(chatId, id, true, adminId ?? 0) : void (await say(chatId, "Usage : /ban ID"));
      case "/unban": return Number.isFinite(id) ? setBan(chatId, id, false, adminId ?? 0) : void (await say(chatId, "Usage : /unban ID"));
      case "/credits":
      case "/limite": {
        const n = Number(b);
        if (!Number.isFinite(id) || !Number.isInteger(n) || n < 0 || n > 100000) return void (await say(chatId, `Usage : ${cmd} ID NOMBRE`));
        const supabase = await db();
        const patch = cmd === "/credits" ? { credits: n } : { daily_credits: n };
        const { data } = await supabase.from("telegram_users").update(patch).eq("telegram_id", id).select("telegram_id");
        return void (await say(chatId, data?.length ? `✅ ${cmd === "/credits" ? "Crédits" : "Quota quotidien"} de <code>${id}</code> : <b>${n}</b>` : "Utilisateur introuvable."));
      }
      case "/annonce":
        return arg ? broadcast(chatId, arg) : void (await say(chatId, "Usage : /annonce TEXTE"));
      case "/maintenance": {
        if (a === "on") return setMaintenance(chatId, true, rest.slice(1).join(" ") || undefined);
        if (a === "off") return setMaintenance(chatId, false);
        return void (await say(chatId, "Usage : /maintenance on MESSAGE ou /maintenance off"));
      }
    }
  }
  if (cmd) return void (await say(chatId, "Commande inconnue. Utilise /menu.", [[{ text: "🏠 Menu", callback_data: "menu" }]]));

  // Texte libre : recherche dans le module choisi
  const pending = user.pending_type;
  if (!pending) return mainMenu(chatId, isAdmin, user);
  return runSearch(chatId, user, pending, text, isAdmin);
}

async function accountCard(chatId: number, user: TgUser) {
  await say(
    chatId,
    `<b>👤 Mon compte</b>\nID : <code>${user.telegram_id}</code>\n⚡ Crédits aujourd’hui : <b>${user.credits}</b>/${user.daily_credits}\n🔎 Recherches totales : <b>${user.total_searches}</b>\n\nLes crédits se rechargent chaque jour.`,
    [[{ text: "🏠 Menu", callback_data: "menu" }]],
  );
}

async function handleCallback(cb: TgCallback, isAdmin: boolean, adminId: number | null) {
  await tg("answerCallbackQuery", { callback_query_id: cb.id });
  const chatId = cb.message?.chat.id;
  const data = cb.data ?? "";
  if (!chatId || chatId !== cb.from.id) return;
  const user = await ensureUser(cb.from);

  const maint = await getMaintenance();
  if (maint.active && !isAdmin) {
    return void (await say(chatId, `🚧 <b>LookupDB est en maintenance.</b>\n${esc(maint.message)}`));
  }
  if (user.banned && !isAdmin) return void (await say(chatId, "🚫 Ton accès est suspendu."));

  if (data === "menu") return mainMenu(chatId, isAdmin, user);
  if (data === "me") return accountCard(chatId, user);

  if (data.startsWith("t:")) {
    const typeId = data.slice(2);
    const def = getSearchType(typeId);
    if (!def) return;
    const supabase = await db();
    await supabase.from("telegram_users").update({ pending_type: typeId }).eq("telegram_id", cb.from.id);
    return void (await say(chatId, `${EMOJI[typeId] ?? "🔎"} <b>${esc(def.label)}</b>\n${esc(def.hint)}\nExemple : <code>${esc(def.placeholder)}</code>\n\nEnvoie maintenant ta recherche 👇`, [[{ text: "⬅️ Menu", callback_data: "menu" }]]));
  }

  if (!isAdmin) return;
  if (data === "adm") return adminMenu(chatId);
  if (data === "a:stats") return stats(chatId);
  if (data === "a:online") return online(chatId);
  if (data === "a:moff") return setMaintenance(chatId, false);
  if (data === "a:mon") return setMaintenance(chatId, true);
  if (data === "a:users") {
    const supabase = await db();
    const { data: rows } = await supabase.from("telegram_users").select("telegram_id, username, first_name, banned, total_searches").order("last_seen_at", { ascending: false }).limit(10);
    const list = (rows ?? []).map((r) => `${r.banned ? "🚫" : "🟢"} <code>${r.telegram_id}</code> ${r.username ? "@" + esc(r.username) : esc(r.first_name ?? "")} · ${r.total_searches}`).join("\n");
    return void (await say(chatId, `<b>👥 10 derniers utilisateurs</b>\n${list || "Aucun."}\n\nFiche : <code>/user ID</code>`, [[{ text: "⬅️ Admin", callback_data: "adm" }]]));
  }
  const m = data.match(/^a:(ban|unban):(\d+)$/);
  if (m) return setBan(chatId, Number(m[2]), m[1] === "ban", adminId ?? 0);
}

export async function handleUpdate(update: {
  update_id: number;
  message?: TgMessage;
  callback_query?: TgCallback;
}) {
  const supabase = await db();
  const { error } = await supabase.from("telegram_updates").insert({ update_id: update.update_id });
  if (error) return; // déjà traité (nouvelle livraison Telegram)

  const env = getEnv();
  const fromId = update.callback_query?.from.id ?? update.message?.from?.id;
  let adminId = env.adminId;
  if (fromId && fromId !== adminId) {
    const { data: row } = await supabase.from("telegram_users").select("is_admin").eq("telegram_id", fromId).maybeSingle();
    if (row?.is_admin) adminId = fromId;
  }
  try {
    if (update.callback_query) {
      const isAdmin = adminId !== null && update.callback_query.from.id === adminId;
      await handleCallback(update.callback_query, isAdmin, adminId);
    } else if (update.message?.from) {
      const isAdmin = adminId !== null && update.message.from.id === adminId;
      await handleCommandOrText(update.message, isAdmin, adminId);
    }
  } catch (e) {
    console.error("Telegram bot error", e);
    const chatId = update.message?.chat.id ?? update.callback_query?.message?.chat.id;
    if (chatId) await say(chatId, "❌ Une erreur est survenue. Réessaie dans un instant.");
  }
}
