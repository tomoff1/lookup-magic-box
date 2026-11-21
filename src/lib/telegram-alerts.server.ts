const GATEWAY = "https://connector-gateway.lovable.dev/telegram";

export type AlertKind = "order" | "signup" | "module_down" | "discord_new_account";

const COLUMN: Record<
  AlertKind,
  "alert_on_order" | "alert_on_signup" | "alert_on_module_down" | "discord_guard_enabled"
> = {
  order: "alert_on_order",
  signup: "alert_on_signup",
  module_down: "alert_on_module_down",
  discord_new_account: "discord_guard_enabled",
};

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function sendAdminTelegramAlert(kind: AlertKind, html: string): Promise<boolean> {
  const lk = process.env["LOVABLE_API_KEY"];
  const tk = process.env["TELEGRAM_API_KEY"];
  const adminChat = process.env["TELEGRAM_ADMIN_ID"];
  if (!lk || !tk || !adminChat) return false;

  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("payment_settings")
      .select("alert_on_order, alert_on_signup, alert_on_module_down, discord_guard_enabled")
      .eq("id", 1)
      .maybeSingle();

    if (data && data[COLUMN[kind]] === false) return false;

    const res = await fetch(`${GATEWAY}/sendMessage`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lk}`,
        "X-Connection-Api-Key": tk,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id: adminChat,
        text: html,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}