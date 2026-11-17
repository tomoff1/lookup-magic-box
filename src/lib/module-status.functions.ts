import { createServerFn } from "@tanstack/react-start";
import { classifyStatus, combineStates, type ModuleState } from "./module-status";

export type PublicModule = { category: string; state: ModuleState; lastCheck: string | null };

// Public : ne renvoie que la catégorie, l'état et la date (jamais de clé ni d'URL fournisseur).
export const getModuleStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("api_connectors")
    .select("category,last_status,last_called_at")
    .eq("active", true);
  const byCat = new Map<string, { states: ModuleState[]; last: string | null }>();
  for (const row of data ?? []) {
    const e = byCat.get(row.category) ?? { states: [], last: null };
    e.states.push(classifyStatus(row.last_status));
    if (row.last_called_at && (!e.last || row.last_called_at > e.last)) e.last = row.last_called_at;
    byCat.set(row.category, e);
  }
  const modules: PublicModule[] = [...byCat.entries()]
    .map(([category, e]) => ({ category, state: combineStates(e.states), lastCheck: e.last }))
    .sort((a, b) => a.category.localeCompare(b.category));
  return { modules, generatedAt: new Date().toISOString() };
});
