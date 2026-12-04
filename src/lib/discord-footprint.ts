/** « Mon empreinte Discord » : un membre ne voit que les traces de SON compte Discord relié. */
export const FOOTPRINT_REFRESH_HOURS = 24;
const SNOWFLAKE = /^\d{15,25}$/;

export function isDiscordId(value: unknown): value is string {
  return typeof value === "string" && SNOWFLAKE.test(value);
}

export type FootprintPii = { type: string; value: string; platform: string | null; server: string | null; detectedAt: string | null };
export type FootprintServer = { name: string; messages: number | null };
export type Footprint = {
  profile: { username: string | null; displayName: string | null; avatarUrl: string | null; bio: string | null; accountCreatedAt: string | null; lastSeenAt: string | null; counts: { label: string; value: number }[] } | null;
  usernames: string[];
  displayNames: string[];
  servers: FootprintServer[];
  pii: FootprintPii[];
  /** Rubriques que le fournisseur n'a pas pu renvoyer cette fois-ci. */
  missing: string[];
};

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown, max = 300): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const pick = (o: Rec, keys: string[], max = 300): string | null => {
  for (const k of keys) { const s = str(o[k], max); if (s) return s; }
  return null;
};
const uniq = (list: (string | null)[], cap: number) => [...new Set(list.filter((s): s is string => !!s))].slice(0, cap);

const names = (v: unknown) => uniq(arr(v).map(x => (typeof x === "string" ? str(x, 80) : pick(rec(x), ["value", "name", "username", "displayName"], 80))), 30);

/** Les infos d'un tiers (type identity_dump) ne sont jamais affichées : la page ne montre que ce qui concerne le membre. */
export const HIDDEN_PII_TYPES = new Set(["identity_dump"]);

export type RawFootprint = { profile?: unknown; names?: unknown; servers?: unknown; pii?: unknown };

export function sanitizeFootprint(raw: RawFootprint): Footprint {
  const missing: string[] = [];
  let profile: Footprint["profile"] = null;
  if (raw.profile === undefined) missing.push("profil");
  else {
    const p = rec(raw.profile);
    const counts = Object.entries(rec(p["counts"]))
      .filter((e): e is [string, number] => typeof e[1] === "number" && Number.isFinite(e[1]) && e[1] > 0)
      .slice(0, 12).map(([label, value]) => ({ label, value }));
    profile = { username: str(p["username"], 80), displayName: str(p["displayName"], 80), avatarUrl: /^https:\/\//.test(String(p["avatarUrl"] ?? "")) ? str(p["avatarUrl"], 500) : null, bio: str(p["bio"], 500), accountCreatedAt: str(p["accountCreatedAt"], 40), lastSeenAt: str(p["lastSeenAt"], 40), counts };
  }
  if (raw.names === undefined) missing.push("pseudos");
  const n = rec(raw.names);
  if (raw.servers === undefined) missing.push("serveurs");
  const s = rec(raw.servers);
  const seen = new Set<string>();
  const servers: FootprintServer[] = [];
  for (const item of [...arr(s["archivedServers"]), ...arr(s["serverMemberships"])]) {
    const o = rec(item);
    const name = pick(o, ["guildName", "name", "serverName"], 100) ?? pick(o, ["guildId", "id"], 30);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    const m = o["messageCount"];
    servers.push({ name, messages: typeof m === "number" && Number.isFinite(m) ? m : null });
    if (servers.length >= 100) break;
  }
  if (raw.pii === undefined) missing.push("infos personnelles");
  const pii: FootprintPii[] = [];
  for (const item of arr(rec(raw.pii)["items"])) {
    const o = rec(item);
    const type = str(o["type"], 30), value = str(o["value"], 200);
    if (!type || !value || HIDDEN_PII_TYPES.has(type)) continue;
    pii.push({ type, value, platform: str(o["platform"], 40), server: str(o["guildName"], 100), detectedAt: str(o["detectedAt"], 40) });
    if (pii.length >= 100) break;
  }
  return { profile, usernames: names(n["usernames"]), displayNames: names(n["displayNames"]), servers, pii, missing };
}

/** Prochaine analyse autorisée, ou null si elle est possible maintenant. */
export function nextFootprintRefresh(fetchedAt: string | null, now: Date): string | null {
  if (!fetchedAt) return null;
  const next = new Date(fetchedAt).getTime() + FOOTPRINT_REFRESH_HOURS * 3_600_000;
  return Number.isFinite(next) && next > now.getTime() ? new Date(next).toISOString() : null;
}

export function isFootprintEmpty(f: Footprint): boolean {
  return !f.profile?.username && !f.profile?.displayName && !f.usernames.length && !f.displayNames.length && !f.servers.length && !f.pii.length && !(f.profile?.counts.length);
}
