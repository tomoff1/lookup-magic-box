/**
 * Bot Telegram LookupDB : menu à boutons, recherches, quotas, menu admin.
 * Bilingue : chaque utilisateur choisit français ou anglais (/langue).
 * Exécuté côté serveur uniquement (webhook /api/public/telegram/webhook).
 */
import { SEARCH_TYPES, getSearchType } from "./search-types";
import { validateQuery } from "./query-validation";
import { groupFields } from "./field-labels";
import { parseAdminStatus, adminStatusText } from "./admin-presence";
import {
  formatTempExpiry,
  getTempApiKeySecret,
  parseDurationSpec,
  signTempApiKey,
  verifyTempApiKey,
} from "./temp-api-keys";
import { FALLBACK_CATEGORIES, canSearchWithoutDatabase, getFallbackConnectors, hasFallbackLookupKey } from "./fallback-connectors";
import type { ConnectorConfig } from "./connector-runtime";
import {
  canRunTelegramSearch,
  getTelegramSiteAccess,
  type TelegramAccessDatabase,
} from "./telegram-access.server";

const GATEWAY = "https://connector-gateway.lovable.dev/telegram";
const DISCORD_URL = "https://discord.gg/lookupdb";
const DEFAULT_DAILY = 25;

const DIRECT_MODULE_CMDS: Record<string, string> = {
  "/all": "all", "/identite": "identite", "/nom": "identite", "/tel": "telephone", "/telephone": "telephone",
  "/mail": "email", "/email": "email", "/pseudo": "pseudo", "/discord": "discord", "/ip": "ip",
  "/domaine": "domain", "/domain": "domain", "/plaque": "plaque", "/adresse": "adresse",
  "/fivem": "fivem", "/snapchat": "snapchat", "/snap": "snapchat", "/tiktok": "tiktok",
  "/intelx": "intelx", "/ulp": "ulp", "/advanced": "advanced",
};

/** Mémoire légère par instance Worker pour le mode secours quand la base est en pause. */
const memUpdates = new Set<number>();
const memUsers = new Map<number, { lang: Lang; pending_type: string | null }>();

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

type Lang = "fr" | "en";

const T = {
  fr: {
    myAccount: "👤 Mon compte",
    menu: "🏠 Menu",
    backMenu: "⬅️ Menu",
    searchAll: "Recherche ALL",
    hi: "Salut",
    credits: "⚡ Crédits",
    onlineLine: "🟢 En ligne",
    onSite: "sur le site",
    onBot: "sur le bot",
    botSearches: "🔎 Recherches faites sur le bot",
    activeModules: "🧩 Modules actifs",
    chooseModule: "👇 Choisis un module :",
    helpText: "Appuie sur un module du menu, puis envoie la valeur à chercher (numéro, email, pseudo…).\n/menu — menu · /compte — mes crédits · /langue — langue",
    unknownCommand: "Commande inconnue. Utilise /menu.",
    maintenanceTitle: "🚧 <b>LookupDB est en maintenance.</b>",
    banned: "🚫 Ton accès est suspendu.",
    accountTitle: "<b>👤 Mon compte</b>",
    creditsToday: "⚡ Crédits aujourd’hui",
    totalSearches: "🔎 Recherches totales",
    creditsReload: "Les crédits se rechargent chaque jour.",
    unknownModule: "Module inconnu.",
    noCredits: "⛔ Plus de crédits aujourd’hui",
    linkRequired: "🔐 Pour faire une recherche, relie d’abord Telegram à ton compte LookupDB dans Mon compte → Discord & Telegram.",
    accountCheckUnavailable: "⏸ Impossible de vérifier ton compte pour le moment. Aucun crédit utilisé.",
    comeBackTomorrow: "Reviens demain.",
    perDay: "/jour",
    noActiveApi: "Aucune API active pour ce module. Aucun crédit utilisé.",
    noCreditUsed: "Aucun crédit utilisé.",
    invalidFormat: "Format invalide.",
    apisDown: "❌ Les API sont indisponibles pour le moment. Aucun crédit utilisé.",
    creditsExhausted: "⛔ Crédits épuisés ou compte suspendu.",
    creditsLeft: "⚡ Crédits restants",
    noResult: "Aucun résultat.",
    results: "résultat(s)",
    sources: "source(s)",
    newSearch: "🔁 Nouvelle recherche",
    moreInFile: "📄 La suite est dans le fichier joint.",
    fullResults: "📄 Résultats complets",
    result: "Résultat",
    search: "Recherche",
    example: "Exemple",
    sendSearch: "Envoie maintenant ta recherche 👇",
    errorGeneric: "❌ Une erreur est survenue. Réessaie dans un instant.",
    langTitle: "🌍 <b>Langue / Language</b>\nChoisis ta langue · Choose your language :",
    langSetFr: "✅ Langue : <b>Français</b> 🇫🇷",
    langSetEn: "✅ Language: <b>English</b> 🇬🇧",
    langButton: "🌍 Langue",
    step1: "Connexion aux bases…",
    step2: "Interrogation des sources…",
    step3: "Analyse des sources…",
    step4: "Croisement des données…",
    step5: "Mise en forme…",
  },
  en: {
    myAccount: "👤 My account",
    menu: "🏠 Menu",
    backMenu: "⬅️ Menu",
    searchAll: "ALL search",
    hi: "Hi",
    credits: "⚡ Credits",
    onlineLine: "🟢 Online",
    onSite: "on the site",
    onBot: "on the bot",
    botSearches: "🔎 Searches made on the bot",
    activeModules: "🧩 Active modules",
    chooseModule: "👇 Pick a module:",
    helpText: "Tap a module in the menu, then send the value to look up (number, email, username…).\n/menu — menu · /compte — my credits · /langue — language",
    unknownCommand: "Unknown command. Use /menu.",
    maintenanceTitle: "🚧 <b>LookupDB is under maintenance.</b>",
    banned: "🚫 Your access is suspended.",
    accountTitle: "<b>👤 My account</b>",
    creditsToday: "⚡ Credits today",
    totalSearches: "🔎 Total searches",
    creditsReload: "Credits refill every day.",
    unknownModule: "Unknown module.",
    noCredits: "⛔ No credits left today",
    linkRequired: "🔐 To search, first link Telegram to your LookupDB account under My account → Discord & Telegram.",
    accountCheckUnavailable: "⏸ Your account cannot be verified right now. No credit used.",
    comeBackTomorrow: "Come back tomorrow.",
    perDay: "/day",
    noActiveApi: "No active API for this module. No credit used.",
    noCreditUsed: "No credit used.",
    invalidFormat: "Invalid format.",
    apisDown: "❌ The APIs are unavailable right now. No credit used.",
    creditsExhausted: "⛔ Credits exhausted or account suspended.",
    creditsLeft: "⚡ Credits left",
    noResult: "No result.",
    results: "result(s)",
    sources: "source(s)",
    newSearch: "🔁 New search",
    moreInFile: "📄 The rest is in the attached file.",
    fullResults: "📄 Full results",
    result: "Result",
    search: "Search",
    example: "Example",
    sendSearch: "Now send your search 👇",
    errorGeneric: "❌ Something went wrong. Try again in a moment.",
    langTitle: "🌍 <b>Langue / Language</b>\nChoisis ta langue · Choose your language:",
    langSetFr: "✅ Langue : <b>Français</b> 🇫🇷",
    langSetEn: "✅ Language: <b>English</b> 🇬🇧",
    langButton: "🌍 Language",
    step1: "Connecting to databases…",
    step2: "Querying sources…",
    step3: "Analyzing sources…",
    step4: "Cross-checking data…",
    step5: "Formatting…",
  },
} as const;

type TKey = keyof (typeof T)["fr"];
const tr = (lang: Lang, key: TKey) => T[lang][key] ?? T.fr[key];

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
  is_admin?: boolean;
  telegram_id: number;
  credits: number;
  daily_credits: number;
  banned: boolean;
  pending_type: string | null;
  total_searches: number;
  last_reset: string;
  first_name?: string | null;
  language?: string | null;
}

const langOf = (user?: TgUser | null): Lang => (user?.language === "en" ? "en" : "fr");

async function ensureUser(from: { id: number; username?: string; first_name?: string }): Promise<TgUser> {
  const today = new Date().toISOString().slice(0, 10);
  const mem = memUsers.get(from.id);
  const fallback = (): TgUser => ({
    telegram_id: from.id,
    credits: DEFAULT_DAILY,
    daily_credits: DEFAULT_DAILY,
    banned: false,
    pending_type: mem?.pending_type ?? null,
    total_searches: 0,
    last_reset: today,
    first_name: from.first_name ?? null,
    language: mem?.lang ?? "fr",
  });
  try {
    const supabase = await db();
    const { data: existing, error: selErr } = await supabase.from("telegram_users").select("*").eq("telegram_id", from.id).maybeSingle();
    if (selErr) return fallback();
    if (!existing) {
      const { data, error: insErr } = await supabase
        .from("telegram_users")
        .insert({ telegram_id: from.id, username: from.username ?? null, first_name: from.first_name ?? null, credits: DEFAULT_DAILY, daily_credits: DEFAULT_DAILY })
        .select("*")
        .single();
      return insErr || !data ? fallback() : (data as TgUser);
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
  } catch {
    return fallback();
  }
}

async function getMaintenance() {
  try {
    const supabase = await db();
    const { data, error } = await supabase.from("site_settings").select("maintenance_active, maintenance_message").eq("id", 1).maybeSingle();
    if (error) return { active: false, message: "" };
    return { active: !!data?.maintenance_active, message: data?.maintenance_message ?? "" };
  } catch {
    return { active: false, message: "" };
  }
}

async function activeTypes(): Promise<Set<string>> {
  try {
    const supabase = await db();
    const { data, error } = await supabase.from("api_connectors").select("category, last_status").eq("active", true);
    if (!error && data?.length) return new Set(data.map((r) => r.category as string));
  } catch {
    // Base en pause : bascule sur les modules de secours.
  }
  return new Set(FALLBACK_CATEGORIES);
}

async function languageMenu(chatId: number) {
  await say(chatId, tr("fr", "langTitle"), [
    [{ text: "🇫🇷 Français", callback_data: "lang:fr" }, { text: "🇬🇧 English", callback_data: "lang:en" }],
    [{ text: tr("fr", "backMenu"), callback_data: "menu" }],
  ]);
}

async function setLanguage(chatId: number, telegramId: number, lang: Lang) {
  const prev = memUsers.get(telegramId);
  memUsers.set(telegramId, { lang, pending_type: prev?.pending_type ?? null });
  try {
    const supabase = await db();
    await supabase.from("telegram_users").update({ language: lang }).eq("telegram_id", telegramId);
  } catch {
    // Ignoré en mode secours sans base.
  }
  await say(chatId, tr(lang, lang === "fr" ? "langSetFr" : "langSetEn"), [[{ text: tr(lang, "menu"), callback_data: "menu" }]]);
}

async function mainMenu(chatId: number, isAdmin: boolean, user?: TgUser) {
  const lang = langOf(user);
  const types = await activeTypes();
  const available = SEARCH_TYPES.filter((t) => types.has(t.id));
  const rows: Kb = [];
  const all = available.find((t) => t.id === "all");
  if (all) rows.push([{ text: `${EMOJI.all} ${tr(lang, "searchAll")}`, callback_data: "t:all" }]);
  const others = available.filter((t) => t.id !== "all");
  for (let i = 0; i < others.length; i += 2) {
    rows.push(others.slice(i, i + 2).map((t) => ({ text: `${EMOJI[t.id] ?? "🔹"} ${t.label}`, callback_data: `t:${t.id}` })));
  }
  rows.push([
    { text: tr(lang, "myAccount"), callback_data: "me" },
    { text: tr(lang, "langButton"), callback_data: "lang" },
  ]);
  rows.push([{ text: lang === "fr" ? "💬 Rejoindre le Discord officiel" : "💬 Join official Discord", url: DISCORD_URL }]);
  if (isAdmin) rows.push([{ text: "🛠 Menu admin", callback_data: "adm" }]);
  let onBot = 0;
  let onSite = 0;
  let totalSearch = 0;
  let adminLine = lang === "fr" ? "🟢 Bot actif (mode Telegram)" : "🟢 Bot active (Telegram mode)";
  try {
    const supabase = await db();
    const since = new Date(Date.now() - 5 * 60000).toISOString();
    const [botRes, siteRes, searchRes, presence] = await Promise.all([
      supabase.from("telegram_users").select("telegram_id", { count: "exact", head: true }).gte("last_seen_at", since),
      supabase.from("site_visits").select("visitor_id").gte("created_at", since).limit(1000),
      supabase.from("telegram_search_logs").select("*", { count: "exact", head: true }),
      supabase.rpc("public_admin_status"),
    ]);
    if (!botRes.error) onBot = botRes.count ?? 0;
    if (!siteRes.error) onSite = new Set((siteRes.data ?? []).map((v: { visitor_id: string }) => v.visitor_id)).size;
    if (!searchRes.error) totalSearch = searchRes.count ?? 0;
    if (!presence.error) adminLine = adminStatusText(parseAdminStatus(presence.data), lang);
  } catch {
    // Base en pause : on affiche le menu sans bloquer.
  }
  const name = user?.first_name ? esc(user.first_name) : "toi";
  const fill = user ? Math.max(0, Math.min(10, Math.round((user.credits / Math.max(user.daily_credits, 1)) * 10))) : 0;
  const credits = user ? `\n${tr(lang, "credits")} : <b>${user.credits}</b>/${user.daily_credits}  ${"▰".repeat(fill)}${"▱".repeat(10 - fill)}` : "";
  const certification = lang === "fr" ? "☑️ Admin certifié LookupDB" : "☑️ Verified LookupDB admin";
  const discordLine =
    lang === "fr"
      ? `💬 Discord officiel : <a href="${DISCORD_URL}">discord.gg/lookupdb</a>`
      : `💬 Official Discord: <a href="${DISCORD_URL}">discord.gg/lookupdb</a>`;
  await say(
    chatId,
    `<b>🗄 L O O K U P D B</b>\n━━━━━━━━━━━━━━━\n👋 ${tr(lang, "hi")} <b>${name}</b> !${isAdmin ? `\n<b>${certification}</b>` : ""}${credits}\n\n<b>${certification}</b>\n${adminLine}\n${discordLine}\n\n${tr(lang, "onlineLine")} : <b>${onSite}</b> ${tr(lang, "onSite")} · <b>${onBot}</b> ${tr(lang, "onBot")}\n${tr(lang, "botSearches")} : <b>${totalSearch}</b>\n${tr(lang, "activeModules")} : <b>${available.length}</b>\n━━━━━━━━━━━━━━━\n${tr(lang, "chooseModule")}`,
    rows,
  );
}

async function adminMenu(chatId: number) {
  await say(
    chatId,
    "<b>🛠 Administration LookupDB</b>\n\n" +
      "🔑 <b>Clés API (marche même site en pause)</b> :\n" +
      "<code>/genapi 24h NomClient</code> — créer une clé API (1h, 24h, 7j, 30j, 90j, illimite)\n" +
      "<code>/verifapi CLE</code> — vérifier validité et expiration\n\n" +
      "<code>/ban ID</code> · <code>/unban ID</code>\n" +
      "<code>/credits ID NOMBRE</code> — définir les crédits du jour\n" +
      "<code>/limite ID NOMBRE</code> — quota quotidien d’un utilisateur\n" +
      "<code>/user ID</code> — fiche utilisateur\n<code>/enligne</code> — qui est en ligne\n" +
      "<code>/annonce TEXTE</code> — message à tous\n" +
      "<code>/maintenance on MESSAGE</code> · <code>/maintenance off</code>",
    [
      [{ text: "🔑 Créer une clé API", callback_data: "a:api" }],
      [{ text: "🟢 Qui est en ligne", callback_data: "a:online" }],
      [{ text: "📊 Statistiques", callback_data: "a:stats" }, { text: "👥 Derniers users", callback_data: "a:users" }],
      [{ text: "🚧 Maintenance ON", callback_data: "a:mon" }, { text: "✅ Maintenance OFF", callback_data: "a:moff" }],
      [{ text: "⬅️ Menu", callback_data: "menu" }],
    ],
  );
}

async function apiKeyMenu(chatId: number) {
  const keyReady = hasFallbackLookupKey();
  await say(
    chatId,
    "<b>🔑 Générateur de clés API LookupDB</b>\n" +
      "Choisis une durée ci-dessous, ou envoie :\n" +
      "<code>/genapi 24h NomClient</code>\n" +
      "<code>/genapi 7j Revendeur</code>\n" +
      "<code>/genapi 30j VIP</code>\n" +
      "<code>/genapi illimite Partenaire</code>\n" +
      (keyReady ? "" : "\n⚠️ <i>Pense à enregistrer ta clé fournisseur LOOKUP2BZ_API_KEY pour que les appels API retournent des résultats pendant la pause du site.</i>"),
    [
      [{ text: "⏱ 24 heures", callback_data: "a:mkapi:24h" }, { text: "📅 7 jours", callback_data: "a:mkapi:7j" }],
      [{ text: "📆 30 jours", callback_data: "a:mkapi:30j" }, { text: "🗓 90 jours", callback_data: "a:mkapi:90j" }],
      [{ text: "♾ Illimitée", callback_data: "a:mkapi:illimite" }],
      [{ text: "⬅️ Admin", callback_data: "adm" }],
    ],
  );
}

async function sendGeneratedApiKey(chatId: number, durationSpec: string, label: string) {
  const seconds = parseDurationSpec(durationSpec);
  if (seconds === null) {
    return void (await say(
      chatId,
      "⚠️ Durée invalide.\nExemples : <code>/genapi 24h Client1</code>, <code>/genapi 7j VIP</code>, <code>/genapi 30j Pro</code>, <code>/genapi illimite Admin</code>.",
    ));
  }
  const created = await signTempApiKey(getTempApiKeySecret(), { label, durationSeconds: seconds });
  const expiryText = formatTempExpiry(created.expiresAt);
  const curl = `curl -H "x-api-key: ${created.key}" "https://lookupdb.org/api/public/v1/search?type=all&query=test"`;
  await say(
    chatId,
    `✅ <b>Clé API créée</b>\n` +
      `👤 Client : <b>${esc(created.label)}</b>\n` +
      `⏳ Expiration : <b>${esc(expiryText)}</b>\n\n` +
      `🔑 Clé à donner :\n<code>${esc(created.key)}</code>\n\n` +
      `📡 Exemple d’appel :\n<code>${esc(curl)}</code>`,
    [[{ text: "🔑 Autre clé", callback_data: "a:api" }, { text: "⬅️ Admin", callback_data: "adm" }]],
  );
}

async function sendVerifiedApiKey(chatId: number, token: string) {
  const res = await verifyTempApiKey(getTempApiKeySecret(), token.trim());
  if (!res.ok) {
    return void (await say(
      chatId,
      res.reason === "expired" ? "⛔ Cette clé API est <b>expirée</b>." : "❌ Clé API <b>invalide</b>.",
      [[{ text: "⬅️ Admin", callback_data: "adm" }]],
    ));
  }
  await say(
    chatId,
    `✅ <b>Clé API valide</b>\n👤 Client : <b>${esc(res.label)}</b>\n📅 Créée : ${esc(formatTempExpiry(res.createdAt))}\n⏳ Expiration : <b>${esc(formatTempExpiry(res.expiresAt))}</b>`,
    [[{ text: "⬅️ Admin", callback_data: "adm" }]],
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
  const lang = langOf(user);
  const def = getSearchType(typeId);
  if (!def) return void (await say(chatId, tr(lang, "unknownModule")));
  const check = validateQuery(typeId, rawQuery);
  if (!check.ok) {
    return void (await say(chatId, `⚠️ ${esc(check.message ?? tr(lang, "invalidFormat"))}\n${tr(lang, "noCreditUsed")}`, [[{ text: tr(lang, "backMenu"), callback_data: "menu" }]]));
  }
  if (user.credits < 1) {
    return void (await say(chatId, `${tr(lang, "noCredits")} (${user.daily_credits}${tr(lang, "perDay")}). ${tr(lang, "comeBackTomorrow")}`, [[{ text: "💬 Discord", url: DISCORD_URL }]]));
  }
  let connectors: ConnectorConfig[] = [];
  let usingFallback = false;
  let supabase: Awaited<ReturnType<typeof db>> | null = null;
  try {
    supabase = await db();
    const access = await getTelegramSiteAccess(user.telegram_id, supabase as unknown as TelegramAccessDatabase);
    if (access === "not_linked") {
      return void (await say(chatId, tr(lang, "linkRequired"), [[{ text: "🌐 LookupDB — Mon compte", url: "https://lookupdb.org/compte" }]]));
    }
    if (access === "suspended") return void (await say(chatId, tr(lang, "banned")));
    if (!canRunTelegramSearch(access, isAdmin)) {
      return void (await say(chatId, tr(lang, "accountCheckUnavailable"), [[{ text: tr(lang, "backMenu"), callback_data: "menu" }]]));
    }
    const { data, error } = await supabase.from("api_connectors").select("*").eq("active", true).eq("category", typeId);
    if (!error && data?.length) {
      connectors = data as unknown as ConnectorConfig[];
    } else if (error) {
      usingFallback = true;
    }
  } catch {
    usingFallback = true;
    if (!canRunTelegramSearch("unavailable", isAdmin)) {
      return void (await say(chatId, tr(lang, "accountCheckUnavailable"), [[{ text: tr(lang, "backMenu"), callback_data: "menu" }]]));
    }
  }
  if (usingFallback && !canSearchWithoutDatabase(isAdmin)) {
    return void (await say(
      chatId,
      lang === "fr"
        ? "⏸ Les recherches sont en pause pendant la remise en route du site. Elles reviennent bientôt — suis les nouvelles sur Discord."
        : "⏸ Searches are paused while the site is being restored. They will be back soon — follow the news on Discord.",
      [[{ text: "💬 Discord", url: DISCORD_URL }]],
    ));
  }
  if (!connectors.length && usingFallback) {
    connectors = getFallbackConnectors(typeId);
    if (!connectors.length && !hasFallbackLookupKey()) {
      return void (await say(
        chatId,
        isAdmin
          ? "⚠️ Mode secours actif (base en pause) : ajoute ta clé fournisseur <code>LOOKUP2BZ_API_KEY</code> dans les réglages secrets pour activer les recherches."
          : tr(lang, "apisDown"),
      ));
    }
  }
  if (!connectors.length) return void (await say(chatId, tr(lang, "noActiveApi")));

  await tg("sendChatAction", { chat_id: chatId, action: "typing" });
  await say(chatId, `${EMOJI[typeId] ?? "🔎"} ${tr(lang, "search")} <b>${esc(def.label)}</b>\n<code>▱▱▱▱▱▱▱▱▱▱</code> 0 %\n${tr(lang, "step1")}`);
  const loadingId = lastResult?.message_id;
  const steps = [tr(lang, "step1"), tr(lang, "step2"), tr(lang, "step3"), tr(lang, "step4"), tr(lang, "step5")];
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
      await tg("editMessageText", { chat_id: chatId, message_id: loadingId, parse_mode: "HTML", text: `${EMOJI[typeId] ?? "🔎"} ${tr(lang, "search")} <b>${esc(def.label)}</b>\n<code>${bar}</code> ${pct} %\n${spin} ${steps[Math.floor(tick / 3) % steps.length]}` });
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
      if (!usingFallback && supabase) {
        await supabase.from("api_connectors").update({ last_status: res.status, last_called_at: new Date().toISOString() }).eq("id", c.id);
      }
      return res;
    }),
  );
  await stopLoading();
  const ok = results.filter((r) => r.ok);
  if (!ok.length) {
    return void (await say(chatId, `${tr(lang, "apisDown")}\n${esc(results.map((r) => r.status).join(" · ")).slice(0, 500)}`));
  }
  const seen = new Set<string>();
  const records = ok.flatMap((r) => r.records).filter((rec) => {
    const k = JSON.stringify(rec.fields);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  let footer = "";
  if (!usingFallback && supabase) {
    const { data: left, error: creditErr } = await supabase.rpc("tg_consume_credit", { _tid: user.telegram_id });
    if (!creditErr) {
      if (typeof left !== "number" || left < 0) {
        return void (await say(chatId, tr(lang, "creditsExhausted")));
      }
      await supabase.from("telegram_search_logs").insert({ telegram_id: user.telegram_id, search_type: typeId, query: check.value, result_count: records.length });
      await supabase.from("telegram_users").update({ pending_type: typeId }).eq("telegram_id", user.telegram_id);
      footer = `\n\n${tr(lang, "creditsLeft")} : <b>${left}</b>/${user.daily_credits}`;
    }
  } else {
    memUsers.set(user.telegram_id, { lang, pending_type: typeId });
  }
  const kb: Kb = [[{ text: `${tr(lang, "newSearch")} ${def.label}`, callback_data: `t:${typeId}` }, { text: tr(lang, "menu"), callback_data: "menu" }]];
  if (!records.length) {
    return void (await say(chatId, `🔍 <b>${esc(def.label)}</b> · <code>${esc(check.value)}</code>\n\n${tr(lang, "noResult")}${footer}`, kb));
  }

  const fileBlocks = records.map((rec, i) => {
    const groups = groupFields(rec.fields);
    const body = groups
      .map((g) => (g.title ? `  [${g.title}]\n` : "") + g.items.map((f) => `  ${f.label} : ${f.value}`).join("\n"))
      .join("\n");
    return `══ ${tr(lang, "result")} #${i + 1} ══\n${body}`;
  });
  const full = `LookupDB — ${def.label} — ${check.value}\n${new Date().toLocaleString(lang === "en" ? "en-GB" : "fr-FR")}\n${records.length} ${tr(lang, "results")}\n\n${fileBlocks.join("\n\n")}`;

  // Rendu Telegram : tout afficher, découpé en plusieurs messages (max 15).
  const chunks: string[] = [];
  let current = `✅ <b>${esc(def.label)}</b> · <code>${esc(check.value)}</code>\n📦 <b>${records.length}</b> ${tr(lang, "results")} · ${ok.length} ${tr(lang, "sources")}\n━━━━━━━━━━━━━━━`;
  const push = (piece: string) => {
    if (current.length + piece.length > 3800) {
      chunks.push(current);
      current = "";
    }
    current += piece;
  };
  records.forEach((rec, i) => {
    push(`\n\n<b>🗂 ${tr(lang, "result")} #${i + 1}</b>`);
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
    const text = shown[i] + (last ? `${truncated ? `\n\n${tr(lang, "moreInFile")}` : ""}\n━━━━━━━━━━━━━━━${footer}` : "");
    await say(chatId, text, last ? kb : undefined);
  }
  if (truncated || records.length > 1) {
    await sendDocument(chatId, `lookupdb-${typeId}-${Date.now()}.txt`, full, `${tr(lang, "fullResults")} (${records.length})`);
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
  const lang = langOf(user);
  const [cmdRaw, ...rest] = text.split(/\s+/);
  const ALIASES: Record<string, string> = { "/credit": "/credits", "/credis": "/credits", "/crédits": "/credits", "/crédit": "/credits", "/credi": "/credits", "/limit": "/limite", "/online": "/enligne", "/annonces": "/annonce", "/unbann": "/unban", "/bann": "/ban", "/language": "/langue", "/lang": "/langue", "/api": "/genapi", "/cle": "/genapi", "/clé": "/genapi", "/key": "/genapi" };
  const cmd0 = cmdRaw.startsWith("/") ? cmdRaw.split("@")[0].toLowerCase() : "";
  const cmd = ALIASES[cmd0] ?? cmd0;
  const arg = rest.join(" ");

  const maint = await getMaintenance();
  if (maint.active && !isAdmin) {
    return void (await say(chatId, `${tr(lang, "maintenanceTitle")}\n${esc(maint.message)}`, [[{ text: "💬 Discord", url: DISCORD_URL }]]));
  }
  if (user.banned && !isAdmin) return void (await say(chatId, tr(lang, "banned")));

  if (cmd === "/start" && arg.startsWith("link_")) {
    const { consumeTelegramPairing } = await import("./member-notifications.server");
    const linked = await consumeTelegramPairing(arg.slice(5), msg.from.id);
    return void (await say(chatId, linked ? "✅ Ton Telegram est relié à ton compte LookupDB. Active tes notifications depuis Mon compte → Discord & Telegram." : "❌ Ce lien est expiré, déjà utilisé ou ce compte est déjà lié. Demande un nouveau lien depuis le site.", [[{ text: "🌐 Mon compte LookupDB", url: "https://lookupdb.org/compte" }]]));
  }
  if (cmd === "/start" || cmd === "/menu") return mainMenu(chatId, isAdmin, user);
  if (cmd === "/langue") return languageMenu(chatId);
  if (cmd === "/aide" || cmd === "/help") {
    return void (await say(chatId, tr(lang, "helpText"), [[{ text: tr(lang, "menu"), callback_data: "menu" }]]));
  }
  if (cmd === "/compte") return accountCard(chatId, user, isAdmin);

  if (isAdmin && cmd) {
    const [a, b] = rest;
    const id = Number(a);
    switch (cmd) {
      case "/admin": return adminMenu(chatId);
      case "/genapi":
        return a ? sendGeneratedApiKey(chatId, a, rest.slice(1).join(" ") || "Client") : apiKeyMenu(chatId);
      case "/verifapi":
        return a ? sendVerifiedApiKey(chatId, a) : void (await say(chatId, "Usage : <code>/verifapi CLE</code>"));
      case "/stats": return stats(chatId);
      case "/enligne": return online(chatId);
      case "/user": return Number.isFinite(id) ? userCard(chatId, id) : void (await say(chatId, "Usage : /user ID"));
      case "/ban": return Number.isFinite(id) ? setBan(chatId, id, true, adminId ?? 0) : void (await say(chatId, "Usage : /ban ID"));
      case "/unban": return Number.isFinite(id) ? setBan(chatId, id, false, adminId ?? 0) : void (await say(chatId, "Usage : /unban ID"));
      case "/credits":
      case "/limite": {
        const n = Number(b);
        if (!Number.isFinite(id) || !Number.isInteger(n) || n < 0 || n > 100000) return void (await say(chatId, `Usage : ${cmd} ID NOMBRE`));
        if (id === adminId) return void (await say(chatId, "Tu ne peux pas modifier tes propres crédits ou ton propre quota."));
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
  const directType = cmd ? DIRECT_MODULE_CMDS[cmd] : undefined;
  if (directType) {
    if (!arg) {
      memUsers.set(msg.from.id, { lang, pending_type: directType });
      const def = getSearchType(directType);
      return void (await say(chatId, `${EMOJI[directType] ?? "🔎"} <b>${esc(def?.label ?? directType)}</b>\n${tr(lang, "sendSearch")}\n<i>Ou directement :</i> <code>${esc(cmd)} valeur</code>`, [[{ text: tr(lang, "backMenu"), callback_data: "menu" }]]));
    }
    return runSearch(chatId, user, directType, arg, isAdmin);
  }
  if (cmd) return void (await say(chatId, tr(lang, "unknownCommand"), [[{ text: tr(lang, "menu"), callback_data: "menu" }]]));

  // Texte libre : recherche dans le module choisi
  const pending = user.pending_type;
  if (!pending) return mainMenu(chatId, isAdmin, user);
  return runSearch(chatId, user, pending, text, isAdmin);
}

async function accountCard(chatId: number, user: TgUser, isAdmin: boolean) {
  const lang = langOf(user);
  await say(
    chatId,
    `${tr(lang, "accountTitle")}${isAdmin ? `\n☑️ <b>${lang === "fr" ? "Admin certifié" : "Verified admin"}</b>` : ""}\nID : <code>${user.telegram_id}</code>\n${tr(lang, "creditsToday")} : <b>${user.credits}</b>/${user.daily_credits}\n${tr(lang, "totalSearches")} : <b>${user.total_searches}</b>\n\n${tr(lang, "creditsReload")}`,
    [[{ text: tr(lang, "menu"), callback_data: "menu" }]],
  );
}

async function handleCallback(cb: TgCallback, isAdmin: boolean, adminId: number | null) {
  await tg("answerCallbackQuery", { callback_query_id: cb.id });
  const chatId = cb.message?.chat.id;
  const data = cb.data ?? "";
  if (!chatId || chatId !== cb.from.id) return;
  const user = await ensureUser(cb.from);
  const lang = langOf(user);

  if (data === "lang") return languageMenu(chatId);
  if (data === "lang:fr" || data === "lang:en") return setLanguage(chatId, cb.from.id, data === "lang:en" ? "en" : "fr");

  const maint = await getMaintenance();
  if (maint.active && !isAdmin) {
    return void (await say(chatId, `${tr(lang, "maintenanceTitle")}\n${esc(maint.message)}`));
  }
  if (user.banned && !isAdmin) return void (await say(chatId, tr(lang, "banned")));

  if (data === "menu") return mainMenu(chatId, isAdmin, user);
  if (data === "me") return accountCard(chatId, user, isAdmin);

  if (data.startsWith("t:")) {
    const typeId = data.slice(2);
    const def = getSearchType(typeId);
    if (!def) return;
    memUsers.set(cb.from.id, { lang, pending_type: typeId });
    try {
      const supabase = await db();
      await supabase.from("telegram_users").update({ pending_type: typeId }).eq("telegram_id", cb.from.id);
    } catch {
      // Mode secours sans base.
    }
    return void (await say(chatId, `${EMOJI[typeId] ?? "🔎"} <b>${esc(def.label)}</b>\n${esc(def.hint)}\n${tr(lang, "example")} : <code>${esc(def.placeholder)}</code>\n\n${tr(lang, "sendSearch")}`, [[{ text: tr(lang, "backMenu"), callback_data: "menu" }]]));
  }

  if (!isAdmin) return;
  if (data === "adm") return adminMenu(chatId);
  if (data === "a:api") return apiKeyMenu(chatId);
  if (data.startsWith("a:mkapi:")) return sendGeneratedApiKey(chatId, data.slice("a:mkapi:".length), "Client");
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
  if (memUpdates.has(update.update_id)) return;
  memUpdates.add(update.update_id);
  if (memUpdates.size > 500) {
    const first = memUpdates.values().next().value;
    if (typeof first === "number") memUpdates.delete(first);
  }
  let dbReachable = true;
  let supabase: Awaited<ReturnType<typeof db>> | null = null;
  try {
    supabase = await db();
    const { error } = await supabase.from("telegram_updates").insert({ update_id: update.update_id });
    if (error) {
      if (error.code === "23505") return; // déjà traité (nouvelle livraison Telegram)
      dbReachable = false;
    }
  } catch {
    dbReachable = false;
  }

  const env = getEnv();
  const fromId = update.callback_query?.from.id ?? update.message?.from?.id;
  let adminId = env.adminId;
  if (dbReachable && supabase && fromId && fromId !== adminId) {
    try {
      const { data: row } = await supabase.from("telegram_users").select("is_admin").eq("telegram_id", fromId).maybeSingle();
      if (row?.is_admin) adminId = fromId;
    } catch {
      dbReachable = false;
    }
  }
  try {
    if (dbReachable && supabase && fromId && fromId === adminId) {
      // Sync the configured administrator for the safe public presence RPC.
      await ensureUser(update.callback_query?.from ?? update.message?.from ?? { id: fromId });
      await supabase.from("telegram_users").update({ is_admin: true }).eq("telegram_id", fromId);
    }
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
    if (chatId) await say(chatId, "❌ Une erreur est survenue. Réessaie dans un instant. / Something went wrong, try again.");
  }
}
