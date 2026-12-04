import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireActiveAccount } from "./account-auth";
import { giftSchema, ticketSchema, notificationSchema, originSchema, hashLinkToken, newLinkToken, DISCORD_LINK_SCOPES, discordJoinTargetSchema, discordStateHashInput, DISCORD_GUILDS } from "./member-tools";
import type { Database } from "@/integrations/supabase/types";

export const listSupportTickets = createServerFn({ method: "GET" })
  .middleware([requireActiveAccount])
  .inputValidator((input: unknown) => z.object({ admin: z.boolean().default(false), page: z.number().int().min(0).default(0) }).parse(input))
  .handler(async ({ data, context }) => {
    if (data.admin) {
      const { data: allowed, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
      if (error || !allowed) throw new Error("Accès refusé");
    }
    let query = context.supabase.from("support_tickets").select("*", { count: "exact" }).order("updated_at", { ascending: false });
    if (!data.admin) query = query.eq("user_id", context.userId);
    const { data: rows, count, error } = await query.range(data.page * 30, data.page * 30 + 29);
    if (error) throw new Error("Impossible de charger les tickets");
    return { rows: rows ?? [], total: count ?? 0 };
  });

export const getSupportThread = createServerFn({ method: "GET" })
  .middleware([requireActiveAccount])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: ticket, error } = await context.supabase.from("support_tickets").select("*").eq("id", data.id).maybeSingle();
    if (error || !ticket) throw new Error("Ticket inaccessible");
    const { data: messages, error: messageError } = await context.supabase.from("support_messages").select("id,body,is_admin,created_at").eq("ticket_id", data.id).order("created_at");
    if (messageError) throw new Error("Impossible de charger la conversation");
    return { ticket, messages: messages ?? [] };
  });

export const createSupportTicket = createServerFn({ method: "POST" })
  .middleware([requireActiveAccount]).inputValidator((input: unknown) => ticketSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: id, error } = await context.supabase.rpc("create_support_ticket", { _subject: data.subject, _category: data.category, _body: data.body });
    if (error || !id) throw new Error("Impossible de créer le ticket");
    return { id };
  });

export const replySupportTicket = createServerFn({ method: "POST" })
  .middleware([requireActiveAccount])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), body: z.string().trim().max(4000), close: z.boolean().default(false) }).refine(d => d.close || d.body.length > 0).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("reply_support_ticket", { _ticket: data.id, _body: data.body, _close: data.close });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const grantMemberGift = createServerFn({ method: "POST" })
  .middleware([requireActiveAccount]).inputValidator((input: unknown) => giftSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || !allowed) throw new Error("Accès refusé");
    if (data.recipientId === context.userId) throw new Error("Un administrateur ne peut pas s'offrir de crédits à lui-même.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: granted, error } = await supabaseAdmin.rpc("grant_credit_gift", { _id: data.requestId, _recipient: data.recipientId, _admin: context.userId, _amount: data.amount, _reason: data.reason });
    if (error) throw new Error(error.message);
    return { granted: !!granted };
  });

export const listMemberGifts = createServerFn({ method: "GET" }).middleware([requireActiveAccount]).handler(async ({ context }) => {
  const { data: allowed } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!allowed) throw new Error("Accès refusé");
  const { data, error } = await context.supabase.from("credit_gifts").select("id,recipient_id,amount,reason,created_at").order("created_at", { ascending: false }).limit(50);
  if (error) throw new Error("Impossible de charger les cadeaux");
  return data ?? [];
});

export const getMemberIntegrations = createServerFn({ method: "GET" }).middleware([requireActiveAccount]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.from("member_integrations").select("discord_name,discord_reward_claimed,telegram_id,notify_credits,notify_modules").eq("user_id", context.userId).maybeSingle();
  if (error) throw new Error("Impossible de charger les liaisons");
  return { settings: data, discordReady: !!process.env["DISCORD_CLIENT_ID"] && !!process.env["DISCORD_CLIENT_SECRET"] };
});

export const saveMemberNotifications = createServerFn({ method: "POST" }).middleware([requireActiveAccount])
  .inputValidator((input: unknown) => notificationSchema.parse(input)).handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("save_notification_preferences", { _credits: data.credits, _modules: data.modules, _disconnect: data.disconnect });
    if (error) throw new Error("Impossible d’enregistrer les préférences");
    return { ok: true };
  });

export const startMemberLink = createServerFn({ method: "POST" }).middleware([requireActiveAccount])
  .inputValidator((input: unknown) => z.object({ kind: z.enum(["telegram", "discord"]), origin: originSchema, joinTarget: discordJoinTargetSchema.default("none") }).refine(d => d.kind === "discord" || d.joinTarget === "none").parse(input))
  .handler(async ({ data, context }) => {
    const clientId = process.env["DISCORD_CLIENT_ID"];
    if (data.kind === "discord" && (!clientId || !process.env["DISCORD_CLIENT_SECRET"])) throw new Error("La liaison Discord attend sa configuration par l’administrateur.");
    if (data.joinTarget !== "none") {
      const lk = process.env["LOVABLE_API_KEY"], dk = process.env["DISCORD_API_KEY"];
      if (!lk || !dk) throw new Error("Bot Discord non configuré");
      const headers = { Authorization: `Bearer ${lk}`, "X-Connection-Api-Key": dk };
      const botResponse = await fetch("https://connector-gateway.lovable.dev/discord/users/@me", { headers });
      if (!botResponse.ok) throw new Error(`Bot Discord indisponible (${botResponse.status})`);
      const bot = await botResponse.json() as { id?: string };
      if (bot.id !== clientId) throw new Error("L’application Discord de liaison doit être celle du bot connecté. Contacte l’administrateur.");
      const guild = await fetch(`https://connector-gateway.lovable.dev/discord/guilds/${DISCORD_GUILDS[data.joinTarget]}`, { headers });
      if (!guild.ok) throw new Error(`Le bot doit être invité dans le serveur ${data.joinTarget === "backup" ? "de secours" : "officiel"} avant l’adhésion (${guild.status}).`);
    }
    const token = newLinkToken();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const callback = `${data.origin}/api/public/discord/link`;
    const { error } = await supabaseAdmin.from("member_link_requests").insert({ token_hash: await hashLinkToken(discordStateHashInput(token, data.joinTarget)), user_id: context.userId, kind: data.kind, expires_at: new Date(Date.now() + 600000).toISOString(), callback_url: data.kind === "discord" ? callback : null });
    if (error) throw new Error("Impossible de préparer la liaison");
    if (data.kind === "telegram") {
      const { telegramRequest } = await import("./member-notifications.server");
      const me = await telegramRequest("getMe", {}) as { result?: { username?: string } };
      if (!me.result?.username) throw new Error("Bot Telegram indisponible");
      return { url: `https://t.me/${me.result.username}?start=link_${token}` };
    }
    const { setCookie, deleteCookie } = await import("@tanstack/react-start/server");
    deleteCookie("lookupdb_discord_join", { path: "/" });
    if (data.joinTarget !== "none") setCookie("lookupdb_discord_join", `${token}:${data.joinTarget}`, { httpOnly: true, secure: data.origin.startsWith("https:"), sameSite: "lax", path: "/", maxAge: 600 });
    setCookie("lookupdb_discord_link", token, { httpOnly: true, secure: data.origin.startsWith("https:"), sameSite: "lax", path: "/", maxAge: 600 });
    const params = new URLSearchParams({ client_id: clientId ?? "", response_type: "code", redirect_uri: callback, scope: DISCORD_LINK_SCOPES, state: token, prompt: "consent" });
    return { url: `https://discord.com/oauth2/authorize?${params}` };
  });

export const verifyDiscordMembership = createServerFn({ method: "POST" }).middleware([requireActiveAccount]).handler(async ({ context }) => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: integration } = await supabaseAdmin.from("member_integrations").select("discord_id,discord_name").eq("user_id", context.userId).maybeSingle();
  if (!integration?.discord_id) throw new Error("Relie d’abord ton compte Discord");
  const lk = process.env["LOVABLE_API_KEY"], dk = process.env["DISCORD_API_KEY"];
  if (!lk || !dk) throw new Error("Discord indisponible");
  const response = await fetch(`https://connector-gateway.lovable.dev/discord/guilds/1565161283056042174/members/${integration.discord_id}`, { headers: { Authorization: `Bearer ${lk}`, "X-Connection-Api-Key": dk } });
  if (response.status === 404) return { member: false, reward: 0 };
  if (!response.ok) throw new Error(`Vérification Discord indisponible (${response.status})`);
  const { data: reward, error } = await supabaseAdmin.rpc("complete_discord_link", { _user: context.userId, _discord: integration.discord_id, _name: integration.discord_name ?? "Discord", _member: true });
  if (error) throw new Error("Récompense indisponible");
  return { member: true, reward: reward ?? 0 };
});

export const getPlatformStats = createServerFn({ method: "GET" }).handler(async () => {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? "";
  const client = createClient<Database>(process.env["SUPABASE_URL"] ?? "", key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => { const headers = new Headers(init?.headers); if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization"); headers.set("apikey", key); return fetch(input, { ...init, headers }); } } });
  const { data, error } = await client.rpc("public_platform_stats");
  if (error) throw new Error("Statistiques momentanément indisponibles");
  const stats = z.object({ members: z.number(), searches_today: z.number(), searches_total: z.number() }).parse(data);
  return { ...stats, generatedAt: new Date().toISOString() };
});