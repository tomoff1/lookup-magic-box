import { hashLinkToken } from "./member-tools";

export async function telegramRequest(method: string, body: Record<string, unknown>) {
  const lk = process.env["LOVABLE_API_KEY"], tk = process.env["TELEGRAM_API_KEY"];
  if (!lk || !tk) throw new Error("Telegram non configuré");
  const response = await fetch(`https://connector-gateway.lovable.dev/telegram/${method}`, { method: "POST", headers: { Authorization: `Bearer ${lk}`, "X-Connection-Api-Key": tk, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`Telegram indisponible (${response.status})`);
  const result = await response.json() as { ok: boolean; result?: unknown; description?: string };
  if (!result.ok) throw new Error(result.description ?? "Telegram indisponible");
  return result;
}

export async function consumeTelegramPairing(token: string, telegramId: number) {
  if (!/^[a-f0-9]{64}$/.test(token) || !Number.isSafeInteger(telegramId) || telegramId <= 0) return false;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("consume_telegram_link", { _hash: await hashLinkToken(token), _telegram: telegramId });
  return !error && !!data;
}

export async function queueRecoveredModules(modules: string[]) {
  if (!modules.length) return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("member_integrations").select("user_id").eq("notify_modules", true).not("telegram_id", "is", null);
  const event = `recovery:${crypto.randomUUID()}`;
  const rows = (data ?? []).map(row => ({ user_id: row.user_id, event_key: event, kind: "module", message: `✅ LookupDB : ${modules.join(", ")} de nouveau disponible(s). https://lookupdb.org/statut` }));
  if (rows.length) { const { error } = await supabaseAdmin.from("member_notification_queue").insert(rows); if (error) throw error; }
}

export async function dispatchMemberNotifications() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: jobs, error } = await supabaseAdmin.rpc("claim_member_notifications", { _limit: 50 });
  if (error) throw error;
  let sent = 0;
  for (const job of jobs ?? []) {
    const [{ data: integration }, { data: profile }] = await Promise.all([
      supabaseAdmin.from("member_integrations").select("telegram_id,notify_credits,notify_modules").eq("user_id", job.user_id).maybeSingle(),
      supabaseAdmin.from("profiles").select("banned").eq("id", job.user_id).maybeSingle(),
    ]);
    const enabled = job.kind === "credits" ? integration?.notify_credits : integration?.notify_modules;
    if (!integration?.telegram_id || !profile || profile.banned || !enabled) {
      await supabaseAdmin.from("member_notification_queue").update({ status: "failed" }).eq("id", job.id);
      continue;
    }
    try {
      await telegramRequest("sendMessage", { chat_id: integration.telegram_id, text: job.message, disable_web_page_preview: true });
      await supabaseAdmin.from("member_notification_queue").update({ status: "sent" }).eq("id", job.id);
      sent++;
    } catch {
      await supabaseAdmin.from("member_notification_queue").update({ status: job.attempts >= 3 ? "failed" : "pending" }).eq("id", job.id);
    }
  }
  return { sent };
}