import type { ConnectorConfig } from "./connector-runtime";

/**
 * Connecteurs de secours Lookup2BZ lus depuis process.env["LOOKUP2BZ_API_KEY"].
 * Utilisés automatiquement quand la base de données est en pause afin que le bot
 * Telegram et l'API /api/public/v1/search restent opérationnels.
 */
const ENDPOINTS: Record<string, { label: string; url: string; resultsPath: string | null }> = {
  all: { label: "Lookup2BZ", url: "https://api.lookup2bz.xyz/api/v1/search?query={query}", resultsPath: "data" },
  identite: { label: "Lookup2BZ (Identité)", url: "https://api.lookup2bz.xyz/api/v1/search?query={query}", resultsPath: "data" },
  telephone: { label: "Lookup2BZ (Téléphone)", url: "https://api.lookup2bz.xyz/api/v1/search?query={query}", resultsPath: "data" },
  email: { label: "Lookup2BZ (Email)", url: "https://api.lookup2bz.xyz/api/v1/search?query={query}", resultsPath: "data" },
  pseudo: { label: "Lookup2BZ (Pseudo)", url: "https://api.lookup2bz.xyz/api/v1/search?query={query}", resultsPath: "data" },
  ulp: { label: "Lookup2BZ (Identifiant)", url: "https://api.lookup2bz.xyz/api/v1/search?query={query}", resultsPath: "data" },
  plaque: { label: "Lookup2BZ (Plaque)", url: "https://api.lookup2bz.xyz/api/v1/search?query={query}", resultsPath: "data" },
  adresse: { label: "Lookup2BZ (Adresse)", url: "https://api.lookup2bz.xyz/api/v1/search?query={query}", resultsPath: "data" },
  discord: { label: "Lookup2BZ (Discord)", url: "https://api.lookup2bz.xyz/api/v1/discord?query={query}", resultsPath: "data" },
  ip: { label: "Lookup2BZ (IP)", url: "https://api.lookup2bz.xyz/api/v1/ip?query={query}", resultsPath: "data" },
  domain: { label: "Lookup2BZ (Domaine)", url: "https://api.lookup2bz.xyz/api/v1/domain?query={query}", resultsPath: "data" },
  fivem: { label: "Lookup2BZ (FiveM)", url: "https://api.lookup2bz.xyz/api/v1/fivem?query={query}", resultsPath: "data" },
  intelx: { label: "Lookup2BZ (IntelX)", url: "https://api.lookup2bz.xyz/api/v1/intelx?query={query}", resultsPath: "data" },
  advanced: { label: "Lookup2BZ (Avancée)", url: "https://api.lookup2bz.xyz/api/v1/advanced?display_name={query}", resultsPath: "remote.results" },
  snapchat: { label: "Lookup2BZ (Snapchat)", url: "https://api.lookup2bz.xyz/api/v1/snapchat?query={query}", resultsPath: "prevname_result" },
  tiktok: { label: "Lookup2BZ (TikTok)", url: "https://api.lookup2bz.xyz/api/v1/tiktok?query={query}", resultsPath: null },
};

export const FALLBACK_CATEGORIES = Object.keys(ENDPOINTS);

export function hasFallbackLookupKey(): boolean {
  return (process.env["LOOKUP2BZ_API_KEY"] ?? "").trim().length > 0;
}

export function getFallbackConnectors(category: string): ConnectorConfig[] {
  const apiKey = (process.env["LOOKUP2BZ_API_KEY"] ?? "").trim();
  if (!apiKey) return [];
  const spec = ENDPOINTS[category];
  if (!spec) return [];
  return [
    {
      id: `fallback-${category}`,
      name: spec.label,
      category,
      method: "GET",
      url_template: spec.url,
      api_key: apiKey,
      key_location: "query",
      key_param: "apikey",
      body_template: null,
      results_path: spec.resultsPath,
      active: true,
    },
  ];
}
/**
 * Sans base de données, ni les suspensions ni les crédits ne peuvent être vérifiés :
 * seules les recherches de l'administrateur restent autorisées sur le bot.
 */
export function canSearchWithoutDatabase(isAdmin: boolean): boolean {
  return isAdmin;
}

export const TEMP_KEY_HOURLY_LIMIT = 60;

/** Limite glissante en mémoire (par instance) pour les clés signées, faute de compteur en base. */
export function takeRateSlot(
  store: Map<string, number[]>,
  id: string,
  now: number,
  limit = TEMP_KEY_HOURLY_LIMIT,
  windowMs = 3_600_000,
): boolean {
  const recent = (store.get(id) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    store.set(id, recent);
    return false;
  }
  recent.push(now);
  store.set(id, recent);
  if (store.size > 2000) store.delete(store.keys().next().value as string);
  return true;
}
