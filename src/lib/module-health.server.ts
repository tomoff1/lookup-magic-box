import { classifyStatus, combineStates } from "./module-status";
import { sendAdminTelegramAlert, escapeHtml } from "./telegram-alerts.server";
import { queueRecoveredModules } from "./member-notifications.server";

export async function monitorModuleHealth() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [{ data: connectors }, { data: settings }] = await Promise.all([
    supabaseAdmin.from("api_connectors").select("category,last_status").eq("active", true),
    supabaseAdmin.from("payment_settings").select("last_down_modules").eq("id", 1).maybeSingle(),
  ]);
  const grouped = new Map<string, ReturnType<typeof classifyStatus>[]>();
  for (const c of connectors ?? []) grouped.set(c.category, [...(grouped.get(c.category) ?? []), classifyStatus(c.last_status)]);
  const currentDown = [...grouped.entries()].filter(([, states]) => combineStates(states) === "down").map(([category]) => category).sort();
  const previous = settings?.last_down_modules ?? [];
  const newlyDown = currentDown.filter(category => !previous.includes(category));
  // Unknown is not proof of recovery: notify only on an observed operational response.
  const recovered = previous.filter(category => combineStates(grouped.get(category) ?? []) === "ok");
  const changed = JSON.stringify(currentDown) !== JSON.stringify(previous);
  let alerted = false;
  if (changed) {
    const { data: claimed } = await supabaseAdmin.from("payment_settings").update({ last_down_modules: currentDown }).eq("id", 1).filter("last_down_modules", "eq", `{${previous.map(category => JSON.stringify(category)).join(",")}}`).select("id");
    if (claimed?.length) {
      if (recovered.length) await queueRecoveredModules(recovered);
      if (newlyDown.length || recovered.length) alerted = await sendAdminTelegramAlert("module_down", `${newlyDown.length ? `🚨 Modules indisponibles : <b>${escapeHtml(newlyDown.join(", "))}</b>\n` : ""}${recovered.length ? `✅ Modules rétablis : <b>${escapeHtml(recovered.join(", "))}</b>\n` : ""}📊 https://lookupdb.org/statut`);
    }
  }
  return { totalModules: grouped.size, downModules: currentDown, newlyDown, recovered, alerted };
}