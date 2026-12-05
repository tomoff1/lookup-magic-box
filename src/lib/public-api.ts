/**
 * Règles communes de l'API publique LookupDB v1 (/api/public/v1/*).
 * Fonctions pures : testées dans public-api.test.ts.
 */
import { SEARCH_TYPES } from "./search-types";

export const API_VERSION = "1.2.0";
export const DEFAULT_PAGE_LIMIT = 100;
export const MAX_PAGE_LIMIT = 500;

export type ApiErrorCode =
  | "UNAUTHORIZED"
  | "KEY_EXPIRED"
  | "KEY_DISABLED"
  | "CREDITS_EXHAUSTED"
  | "RATE_LIMITED"
  | "TYPE_NOT_ALLOWED"
  | "IP_NOT_ALLOWED"
  | "INVALID_PARAMETER"
  | "UNKNOWN_TYPE"
  | "INVALID_QUERY"
  | "MODULE_UNAVAILABLE"
  | "PROVIDER_ERROR"
  | "SERVICE_UNAVAILABLE"
  | "NOT_FOUND";

export const ERROR_STATUS: Record<ApiErrorCode, number> = {
  UNAUTHORIZED: 401,
  KEY_EXPIRED: 403,
  KEY_DISABLED: 403,
  CREDITS_EXHAUSTED: 429,
  RATE_LIMITED: 429,
  TYPE_NOT_ALLOWED: 403,
  IP_NOT_ALLOWED: 403,
  INVALID_PARAMETER: 400,
  UNKNOWN_TYPE: 400,
  INVALID_QUERY: 400,
  MODULE_UNAVAILABLE: 503,
  PROVIDER_ERROR: 502,
  SERVICE_UNAVAILABLE: 503,
  NOT_FOUND: 404,
};

export const ERROR_DESCRIPTIONS: Record<ApiErrorCode, string> = {
  UNAUTHORIZED: "Clé absente, mal formée ou inconnue.",
  KEY_EXPIRED: "La clé a dépassé sa date d'expiration.",
  KEY_DISABLED: "La clé a été désactivée par l'administrateur.",
  CREDITS_EXHAUSTED: "Plus de crédits pour aujourd'hui ; ils reviennent à minuit UTC.",
  RATE_LIMITED: "Trop d'appels : limite par minute de la clé (ou limite horaire d'une clé temporaire) atteinte. Aucun crédit décompté.",
  TYPE_NOT_ALLOWED: "Cette clé n'a pas accès à ce type de recherche. Aucun crédit décompté.",
  IP_NOT_ALLOWED: "Cette clé n'est pas autorisée depuis cette adresse IP. Aucun crédit décompté.",
  INVALID_PARAMETER: "Paramètre manquant ou mal formé (type, query, limit, offset, format).",
  UNKNOWN_TYPE: "Type de recherche inconnu : voir /api/public/v1/types.",
  INVALID_QUERY: "La requête ne correspond pas au format attendu par ce type.",
  MODULE_UNAVAILABLE: "Aucun module actif pour ce type en ce moment. Aucun crédit décompté.",
  PROVIDER_ERROR: "Toutes les sources ont échoué. Le crédit est rendu.",
  SERVICE_UNAVAILABLE: "Service momentanément indisponible. Aucun crédit décompté.",
  NOT_FOUND: "Route inconnue.",
};

/** Codes d'erreur pour lesquels aucun crédit n'est jamais décompté. */
export const FREE_ERROR_CODES: ApiErrorCode[] = [
  "UNAUTHORIZED",
  "KEY_EXPIRED",
  "KEY_DISABLED",
  "CREDITS_EXHAUSTED",
  "RATE_LIMITED",
  "TYPE_NOT_ALLOWED",
  "IP_NOT_ALLOWED",
  "INVALID_PARAMETER",
  "UNKNOWN_TYPE",
  "INVALID_QUERY",
  "MODULE_UNAVAILABLE",
  "PROVIDER_ERROR",
  "SERVICE_UNAVAILABLE",
];

export interface ApiErrorBody {
  success: false;
  error: string;
  code: ApiErrorCode;
  request_id: string;
  credits_left?: number;
  hint?: string;
}

export function buildError(
  code: ApiErrorCode,
  message: string,
  requestId: string,
  extra: { credits_left?: number; hint?: string } = {},
): { status: number; body: ApiErrorBody } {
  return {
    status: ERROR_STATUS[code],
    body: { success: false, error: message, code, request_id: requestId, ...extra },
  };
}

/** Anciens noms acceptés, renvoyés vers leur type réel. */
export const TYPE_ALIASES: Record<string, string> = {
  tiktok_contact: "tiktok",
  phone: "telephone",
  mail: "email",
  username: "pseudo",
  name: "identite",
};

export function resolveType(raw: string): string | null {
  const id = raw.trim().toLowerCase();
  const real = TYPE_ALIASES[id] ?? id;
  return SEARCH_TYPES.some((t) => t.id === real) ? real : null;
}

export interface PublicTypeInfo {
  type: string;
  label: string;
  query_format: string;
  example: string;
  available: boolean;
  aliases: string[];
  cost: number;
}

export function listPublicTypes(activeCategories: Iterable<string>): PublicTypeInfo[] {
  const active = new Set(activeCategories);
  return SEARCH_TYPES.map((t) => ({
    type: t.id,
    label: t.label,
    query_format: t.hint,
    example: t.placeholder,
    available: active.has(t.id),
    aliases: Object.entries(TYPE_ALIASES).filter(([, v]) => v === t.id).map(([k]) => k),
    cost: 1,
  }));
}

export interface PageParams {
  limit: number;
  offset: number;
}

export function parsePage(rawLimit: unknown, rawOffset: unknown): PageParams | { error: string } {
  const toInt = (v: unknown, fallback: number) => {
    if (v === undefined || v === null || v === "") return fallback;
    const n = typeof v === "number" ? v : Number(String(v));
    return Number.isInteger(n) ? n : NaN;
  };
  const limit = toInt(rawLimit, DEFAULT_PAGE_LIMIT);
  const offset = toInt(rawOffset, 0);
  if (Number.isNaN(limit) || limit < 1) return { error: `limit doit être un entier entre 1 et ${MAX_PAGE_LIMIT}.` };
  if (Number.isNaN(offset) || offset < 0) return { error: "offset doit être un entier positif ou nul." };
  return { limit: Math.min(limit, MAX_PAGE_LIMIT), offset };
}

export function paginate<T>(items: T[], page: PageParams) {
  const slice = items.slice(page.offset, page.offset + page.limit);
  const end = page.offset + slice.length;
  return {
    total: items.length,
    count: slice.length,
    offset: page.offset,
    limit: page.limit,
    has_more: end < items.length,
    next_offset: end < items.length ? end : null,
    items: slice,
  };
}

/** Répare le texte UTF-8 relu en Latin-1 (« Ã© » → « é »). */
export function fixMojibake(value: string): string {
  if (!/[ÃÂ][\u0080-\u00BF]/.test(value)) return value;
  if ([...value].some((c) => c.charCodeAt(0) > 0xff)) return value;
  try {
    const bytes = Uint8Array.from([...value].map((c) => c.charCodeAt(0)));
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return value;
  }
}

/** Nom de champ propre : minuscules, sans accent, séparateur « _ ». */
export function cleanKey(key: string): string {
  const k = fixMojibake(key)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return k || "valeur";
}

type Json = string | Json[] | { [k: string]: Json };

/**
 * Reconstruit un objet JSON imbriqué à partir des champs aplatis
 * (« phones.1.number » → { phones: [{ number }] }), sans clé contenant de point.
 */
export function unflattenFields(fields: Record<string, string>): Record<string, Json> {
  const root: Record<string, Json> = {};
  for (const [rawKey, rawValue] of Object.entries(fields)) {
    const value = fixMojibake(rawValue);
    const parts = rawKey.split(".").map((p) => (/^\d+$/.test(p) ? Number(p) - 1 : cleanKey(p)));
    let node: Record<string, Json> | Json[] = root;
    let ok = true;
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i] as string | number;
      const nextIsIndex = typeof parts[i + 1] === "number";
      const current: Json | undefined = Array.isArray(node) ? node[part as number] : (node as Record<string, Json>)[part as string];
      if (current === undefined) {
        const created: Json = nextIsIndex ? [] : {};
        if (Array.isArray(node)) node[part as number] = created;
        else (node as Record<string, Json>)[part as string] = created;
        node = created as Record<string, Json> | Json[];
      } else if (typeof current === "object") {
        node = current as Record<string, Json> | Json[];
      } else {
        ok = false;
        break;
      }
    }
    const last = parts[parts.length - 1] as string | number;
    if (ok && Array.isArray(node) === (typeof last === "number")) {
      if (Array.isArray(node)) node[last as number] = value;
      else (node as Record<string, Json>)[last as string] = value;
    } else {
      root[parts.map(String).join("_")] = value;
    }
  }
  return compactArrays(root) as Record<string, Json>;
}

function compactArrays(v: Json): Json {
  if (Array.isArray(v)) return v.filter((x) => x !== undefined).map(compactArrays);
  if (typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, compactArrays(x)]));
  return v;
}

export interface PublicRecord {
  dataset: string | null;
  data: Record<string, Json>;
}

/** Fiche publique : base d'origine séparée des données, puis fiches regroupées par base. */
export function normalizeRecords(records: Array<Record<string, string>>): PublicRecord[] {
  const out = records.map((fields) => {
    const { source_dataset: dataset, ...rest } = fields;
    return { dataset: dataset ? fixMojibake(dataset) : null, data: unflattenFields(rest) };
  });
  const order = new Map<string, number>();
  out.forEach((r) => {
    const k = r.dataset ?? "";
    if (!order.has(k)) order.set(k, order.size);
  });
  return out
    .map((r, i) => ({ r, i }))
    .sort((a, b) => (order.get(a.r.dataset ?? "") ?? 0) - (order.get(b.r.dataset ?? "") ?? 0) || a.i - b.i)
    .map(({ r }) => r);
}

/** Ancien format plat, conservé avec format=flat (accents réparés). */
export function flatRecords(records: Array<Record<string, string>>): Array<Record<string, string>> {
  return records.map((f) => Object.fromEntries(Object.entries(f).map(([k, v]) => [fixMojibake(k), fixMojibake(v)])));
}

export function nextUtcMidnightEpoch(now = new Date()): number {
  return Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1) / 1000);
}

export function makeRequestId(clientValue: string | null): string {
  if (clientValue && /^[A-Za-z0-9_-]{1,64}$/.test(clientValue)) return clientValue;
  return crypto.randomUUID();
}
