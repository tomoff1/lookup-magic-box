import { evaluateDiscordMemberAge, formatAccountAgeFr, isDiscordSnowflake } from "./discord-guard";
import { escapeHtml, sendAdminTelegramAlert } from "./telegram-alerts.server";

const GATEWAY = "https://connector-gateway.lovable.dev/discord";
const GUILD_ID = "1565161283056042174"; // Serveur LookupDB

interface DiscordGuildMember {
  joined_at: string;
  user?: {
    id: string;
    username: string;
    global_name?: string | null;
    bot?: boolean;
  };
}

async function discordRequest(path: string, init: RequestInit = {}) {
  const lk = process.env["LOVABLE_API_KEY"];
  const dk = process.env["DISCORD_API_KEY"];
  if (!lk || !dk) throw new Error("Discord non configuré");
  return fetch(`${GATEWAY}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${lk}`,
      "X-Connection-Api-Key": dk,
      "Content-Type": "application/json",
    },
  });
}

export interface DiscordGuardResult {
  ok: boolean;
  skipped?: boolean;
  missingIntent?: boolean;
  checked: number;
  alerted: number;
  error?: string;
}

export async function runDiscordNewAccountScan(options?: { force?: boolean }): Promise<DiscordGuardResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: settings } = await supabaseAdmin
    .from("payment_settings")
    .select("discord_guard_enabled, discord_guard_min_age_days, discord_guard_channel_id")
    .eq("id", 1)
    .maybeSingle();

  const enabled = settings?.discord_guard_enabled ?? true;
  if (!enabled && !options?.force) {
    return { ok: true, skipped: true, checked: 0, alerted: 0 };
  }

  const minAgeDays = Math.max(1, Math.min(365, settings?.discord_guard_min_age_days ?? 7));
  const channelId = (settings?.discord_guard_channel_id ?? "").trim();
  const nowIso = new Date().toISOString();

  const members: DiscordGuildMember[] = [];
  let after = "0";
  for (let page = 0; page < 5; page++) {
    const res = await discordRequest(`/guilds/${GUILD_ID}/members?limit=1000&after=${after}`);
    if (!res.ok) {
      const body = await res.text();
      const missingIntent = res.status === 403 && body.includes("50001");
      const message = missingIntent
        ? "Autorisation « Server Members Intent » désactivée sur Discord Developer Portal."
        : `Erreur Discord (${res.status})`;
      await supabaseAdmin
        .from("payment_settings")
        .update({ discord_guard_last_check_at: nowIso, discord_guard_last_error: message })
        .eq("id", 1);
      return { ok: false, missingIntent, checked: members.length, alerted: 0, error: message };
    }
    const batch = (await res.json()) as DiscordGuildMember[];
    members.push(...batch);
    if (batch.length < 1000) break;
    const lastId = batch[batch.length - 1]?.user?.id;
    if (!lastId) break;
    after = lastId;
  }

  const nowMs = Date.now();
  const candidates = members
    .filter((m) => m.user && !m.user.bot)
    .map((m) => ({
      member: m,
      eval: evaluateDiscordMemberAge({
        userId: m.user!.id,
        joinedAt: m.joined_at,
        minAgeDays,
        nowMs,
        lookbackHours: 24,
      }),
    }))
    .filter((x): x is { member: DiscordGuildMember; eval: NonNullable<typeof x.eval> } =>
      Boolean(x.eval && x.eval.isRecentJoin && x.eval.isRecentAccount),
    );

  let alerted = 0;
  if (candidates.length > 0) {
    const ids = candidates.map((c) => c.member.user!.id);
    const { data: existing } = await supabaseAdmin
      .from("discord_new_account_alerts")
      .select("discord_user_id")
      .eq("guild_id", GUILD_ID)
      .in("discord_user_id", ids);
    const alreadySeen = new Set((existing ?? []).map((r) => r.discord_user_id));

    for (const c of candidates) {
      const user = c.member.user!;
      if (alreadySeen.has(user.id)) continue;

      const display = user.global_name?.trim() || user.username;
      const ageText = formatAccountAgeFr(c.eval.accountAgeHours);
      const createdUnix = Math.floor(c.eval.accountCreatedAt.getTime() / 1000);
      const joinedUnix = Math.floor(c.eval.joinedAt.getTime() / 1000);
      const createdFr = c.eval.accountCreatedAt.toLocaleString("fr-FR", { timeZone: "Europe/Paris" });

      const tgHtml = [
        `⚠️ <b>Compte Discord récent détecté</b>`,
        ``,
        `👤 Membre : <b>${escapeHtml(display)}</b> (<code>@${escapeHtml(user.username)}</code>)`,
        `🆔 ID Discord : <code>${escapeHtml(user.id)}</code>`,
        `⏳ Âge du compte : <b>${escapeHtml(ageText)}</b> (seuil : ${minAgeDays} j)`,
        `📅 Créé le : ${escapeHtml(createdFr)}`,
      ].join("\n");
      const notifiedTelegram = await sendAdminTelegramAlert("discord_new_account", tgHtml);

      let notifiedDiscord = false;
      if (isDiscordSnowflake(channelId)) {
        const postRes = await discordRequest(`/channels/${channelId}/messages`, {
          method: "POST",
          body: JSON.stringify({
            embeds: [
              {
                title: "⚠️ Compte Discord récent détecté",
                color: 0xf59e0b,
                description: `<@${user.id}> (**${display}** · \`@${user.username}\`) vient de rejoindre avec un compte récent.`,
                fields: [
                  { name: "⏳ Âge du compte", value: `**${ageText}**`, inline: true },
                  { name: "🆔 ID", value: `\`${user.id}\``, inline: true },
                  { name: "📅 Compte créé", value: `<t:${createdUnix}:F> (<t:${createdUnix}:R>)` },
                  { name: "🚪 Arrivé sur le serveur", value: `<t:${joinedUnix}:R>` },
                ],
                footer: { text: `Seuil d'alerte : moins de ${minAgeDays} jour${minAgeDays > 1 ? "s" : ""}` },
                timestamp: nowIso,
              },
            ],
          }),
        });
        notifiedDiscord = postRes.ok;
      }

      const { error: insertErr } = await supabaseAdmin.from("discord_new_account_alerts").upsert(
        {
          guild_id: GUILD_ID,
          discord_user_id: user.id,
          username: user.username,
          display_name: display,
          account_created_at: c.eval.accountCreatedAt.toISOString(),
          joined_at: c.eval.joinedAt.toISOString(),
          account_age_hours: c.eval.accountAgeHours,
          notified_telegram: notifiedTelegram,
          notified_discord: notifiedDiscord,
        },
        { onConflict: "guild_id,discord_user_id" },
      );
      if (!insertErr) alerted++;
    }
  }

  await supabaseAdmin
    .from("payment_settings")
    .update({ discord_guard_last_check_at: nowIso, discord_guard_last_error: "" })
    .eq("id", 1);

  return { ok: true, checked: members.length, alerted };
}