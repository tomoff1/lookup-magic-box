import { createServerFn } from "@tanstack/react-start";
import { buildPublicModules } from "./provider-status";
export type { PublicModule } from "./provider-status";

// Public : ne renvoie que la catégorie, l'état et la date (jamais de clé ni d'URL fournisseur).
export const getModuleStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { fetchProviderStatus } = await import("./provider-status.server");
  const [connectors, provider] = await Promise.all([supabaseAdmin
    .from("api_connectors")
    .select("category,url_template,last_status,last_called_at")
    .eq("active", true), fetchProviderStatus()]);
  if (connectors.error) throw new Error("Impossible de charger les modules.");
  const modules = buildPublicModules(connectors.data ?? [], provider);
  return { modules, generatedAt: new Date().toISOString(), providerAvailable: provider !== null };
});
