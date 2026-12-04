import { isDiscordId, sanitizeFootprint, type Footprint, type RawFootprint } from "./discord-footprint";

const BASE = "https://arees.top/api/external/v1/users";
const ROUTES: [keyof RawFootprint, string][] = [["profile", "profile"], ["names", "names"], ["servers", "servers"], ["pii", "detected-pii"]];

export type FootprintFetch = { ok: true; footprint: Footprint } | { ok: false; reason: "config" | "busy" };

/** Interroge le fournisseur pour UN identifiant : toujours celui du compte relié, jamais une saisie. */
export async function fetchOwnFootprint(discordId: string, apiKey: string): Promise<FootprintFetch> {
  if (!isDiscordId(discordId)) return { ok: false, reason: "config" };
  const raw: RawFootprint = {};
  let got = 0;
  for (const [field, path] of ROUTES) {
    let res: Response;
    try {
      res = await fetch(`${BASE}/${discordId}/${path}`, { headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" }, signal: AbortSignal.timeout(12_000) });
    } catch { continue; }
    if (res.status === 401 || res.status === 403) { console.error("[empreinte] accès fournisseur refusé", res.status); return { ok: false, reason: "config" }; }
    if (res.status === 429) { console.error("[empreinte] quota fournisseur atteint"); break; }
    if (res.status === 404) { raw[field] = {}; got++; continue; }
    if (!res.ok) continue;
    try { raw[field] = await res.json(); got++; } catch { /* rubrique ignorée */ }
  }
  if (!got) return { ok: false, reason: "busy" };
  return { ok: true, footprint: sanitizeFootprint(raw) };
}
