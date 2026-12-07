/**
 * Runtime générique pour connecteurs API configurables.
 * L'admin fournit une URL avec le placeholder {query} et éventuellement une clé.
 * Aucun code spécifique par fournisseur : tout est piloté par la configuration.
 */

export interface ConnectorConfig {
  id: string;
  name: string;
  category: string;
  method: string;
  url_template: string;
  api_key: string | null;
  key_location: string; // "query" | "header" | "bearer" | "none"
  key_param: string;
  body_template: string | null;
  results_path: string | null;
  active: boolean;
}

export interface ConnectorRecord {
  source: string;
  category: string;
  fields: Record<string, string>;
}

export interface ConnectorCallResult {
  records: ConnectorRecord[];
  status: string;
  ok: boolean;
  httpStatus: number | null;
  latencyMs: number;
}

function providerErrorMessage(httpStatus: number, body: string): string {
  let detail = "";
  try {
    const parsed = JSON.parse(body) as Record<string, unknown>;
    const providerDetail = [parsed.error, parsed.message].find((value) => typeof value === "string");
    detail = typeof providerDetail === "string" ? providerDetail : "";
  } catch {
    detail = body;
  }

  const normalized = detail.toLowerCase();
  if (normalized.includes("endpoint bloqué") || normalized.includes("endpoint bloque")) {
    return "Module non inclus dans l’accès de cette clé API";
  }
  if (httpStatus === 401 || normalized.includes("clé api invalide") || normalized.includes("cle api invalide")) {
    return "Clé API absente ou invalide";
  }
  if (httpStatus === 403) return "Accès refusé par le fournisseur";
  if (httpStatus === 429) return "Quota quotidien du fournisseur atteint";
  if (httpStatus >= 500) return "Service fournisseur temporairement indisponible";
  return httpStatus >= 400 ? `Requête refusée par le fournisseur (${httpStatus})` : "Réponse fournisseur invalide";
}

/**
 * {smart_query} : certaines sources (X4LT) ne gèrent pas les requêtes multi-mots
 * sur le paramètre `query`. Pour un « nom prénom », on bascule automatiquement
 * sur les paramètres dédiés nom= / prenom=.
 */
function buildSmartQuery(query: string, swap: boolean): string {
  const parts = query.trim().split(/\s+/).filter(Boolean);
  if (parts.length !== 2) return `query=${encodeURIComponent(query)}`;
  const [a, b] = swap ? [parts[1], parts[0]] : parts;
  return `nom=${encodeURIComponent(a)}&prenom=${encodeURIComponent(b)}`;
}

export function isSmartQueryRetryable(connector: ConnectorConfig, query: string): boolean {
  return (
    connector.url_template.includes("{smart_query}") &&
    query.trim().split(/\s+/).filter(Boolean).length === 2
  );
}

function interpolate(template: string, query: string, apiKey: string | null, type?: string, swap = false): string {
  return template
    .replaceAll("{smart_query}", buildSmartQuery(query, swap))
    .replaceAll("{query}", encodeURIComponent(query))
    .replaceAll("{raw_query}", query)
    .replaceAll("{type}", type ?? "")
    .replaceAll("{key}", apiKey ?? "");
}


function interpolateJson(template: string, query: string, apiKey: string | null, type?: string): string {
  const escapeJsonString = (value: string) => JSON.stringify(value).slice(1, -1);
  return template
    .replaceAll("{query}", escapeJsonString(query))
    .replaceAll("{raw_query}", escapeJsonString(query))
    .replaceAll("{type}", escapeJsonString(type ?? ""))
    .replaceAll("{key}", escapeJsonString(apiKey ?? ""));
}

function isPrivateIpv4(host: string): boolean {
  return (
    host === "0.0.0.0" ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  );
}

function isBlockedIpv6(host: string): boolean {
  if (!host.includes(":")) return false;
  // Loopback / unspecified
  if (host === "::1" || host === "::") return true;
  // IPv4-mapped (::ffff:127.0.0.1) or IPv4-compatible (::127.0.0.1)
  const mapped = host.match(/^::(?:ffff:(?:0{1,4}:)?)?((?:\d{1,3}\.){3}\d{1,3})$/);
  if (mapped) return isPrivateIpv4(mapped[1]);
  // Hex-encoded IPv4-mapped form (::ffff:7f00:1)
  const hexMapped = host.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (hexMapped) {
    const hi = parseInt(hexMapped[1], 16);
    const lo = parseInt(hexMapped[2], 16);
    const ipv4 = `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
    return isPrivateIpv4(ipv4);
  }
  // Unique-local fc00::/7 and link-local fe80::/10
  const first = host.split(":")[0];
  if (!first) return false;
  const block = parseInt(first, 16);
  if (Number.isNaN(block)) return false;
  if ((block & 0xfe00) === 0xfc00) return true; // fc00::/7
  if ((block & 0xffc0) === 0xfe80) return true; // fe80::/10
  return false;
}

function assertSafeConnectorUrl(value: string): void {
  const parsed = new URL(value);
  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const blockedHostname =
    hostname === "localhost" ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".internal") ||
    isPrivateIpv4(hostname) ||
    isBlockedIpv6(hostname);

  if (parsed.protocol !== "https:" || blockedHostname) {
    throw new Error("URL de connecteur refusée : HTTPS public requis");
  }
}

const BRIXHUB_HOSTS = new Set(["brixhub.ru", "www.brixhub.ru", "brixhub.cc"]);
const BRIXHUB_GATEWAY = "https://connector-gateway.lovable.dev/udc_brixhub";

function connectorHost(connector: ConnectorConfig): string {
  try {
    return new URL(connector.url_template).hostname.toLowerCase();
  } catch {
    return "";
  }
}

/** BrixHub passe par la connexion sécurisée : sa clé n'est jamais lue depuis la base. */
export function isBrixHubConnector(connector: ConnectorConfig): boolean {
  return BRIXHUB_HOSTS.has(connectorHost(connector));
}

/** La clé Lookup2BZ ne quitte jamais le coffre de secrets, même pour un connecteur en base. */
export function resolveConnectorApiKey(connector: ConnectorConfig): string | null {
  if (isBrixHubConnector(connector)) return null;
  try {
    if (new URL(connector.url_template).hostname.toLowerCase() === "api.lookup2bz.xyz") {
      return (process.env["LOOKUP2BZ_API_KEY"] ?? "").trim() || null;
    }
  } catch {
    // buildRequest effectue ensuite la validation complète de l'URL.
  }
  return connector.api_key;
}

export function buildRequest(
  connector: ConnectorConfig,
  query: string,
  type?: string,
  swap = false,
): { url: string; init: RequestInit } {
  const method = (connector.method || "GET").toUpperCase();
  const apiKey = resolveConnectorApiKey(connector);
  let url = interpolate(connector.url_template, query, apiKey, type, swap);
  assertSafeConnectorUrl(url);
  
  
  // Standard User-Agent to avoid Cloudflare/WAF blocking common in OSINT APIs.
  const headers: Record<string, string> = { 
    Accept: "application/json",
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
  };

  const key = apiKey?.trim();
  if (key) {
    if (connector.key_location === "query" && !connector.url_template.includes("{key}")) {
      url += `${url.includes("?") ? "&" : "?"}${encodeURIComponent(connector.key_param || "key")}=${encodeURIComponent(key)}`;
    } else if (connector.key_location === "header") {
      headers[connector.key_param || "X-API-Key"] = key;
    } else if (connector.key_location === "bearer") {
      headers.Authorization = `Bearer ${key}`;
    }
  }

  if (isBrixHubConnector(connector)) {
    const target = new URL(url);
    url = `${BRIXHUB_GATEWAY}${target.pathname.replace(/^\/api\/v1/, "")}${target.search}`;
    const lovableKey = (process.env["LOVABLE_API_KEY"] ?? "").trim();
    const connectionKey = (process.env["UDC_BRIXHUB_API_KEY"] ?? "").trim();
    if (lovableKey && connectionKey) {
      headers["Authorization"] = `Bearer ${lovableKey}`;
      headers["X-Connection-Api-Key"] = connectionKey;
    }
  }

  const init: RequestInit = { method, headers };
  if (method !== "GET" && method !== "HEAD") {
    headers["Content-Type"] = "application/json";
    init.body = connector.body_template
      ? interpolateJson(connector.body_template, query, key ?? null, type)
      : JSON.stringify({ query });
  }
  return { url, init };
}

function getPath(value: unknown, path: string | null): unknown {
  if (!path && value && typeof value === "object") {
    const envelope = value as Record<string, unknown>;
    if (Array.isArray(envelope.results)) return envelope.results;
  }
  if (!path) return value;
  return path
    .split(".")
    .filter(Boolean)
    .reduce<unknown>((acc, part) => {
      if (acc && typeof acc === "object") return (acc as Record<string, unknown>)[part];
      return undefined;
    }, value);
}

function flatten(value: unknown, prefix = "", out: Record<string, string> = {}): Record<string, string> {
  if (value === null || value === undefined) return out;
  if (typeof value !== "object") {
    out[prefix || "valeur"] = String(value);
    return out;
  }
  if (Array.isArray(value)) {
    if (value.every((v) => typeof v !== "object")) {
      out[prefix || "valeurs"] = value.join(", ");
      return out;
    }
    value.slice(0, 500).forEach((v, i) => flatten(v, prefix ? `${prefix}.${i + 1}` : String(i + 1), out));
    return out;
  }
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    flatten(v, prefix ? `${prefix}.${k}` : k, out);
  }
  return out;
}

/** Déplie les enveloppes d'agrégateurs (sous-réponses, {data}, {results}) en fiches exploitables. */
function expandItems(items: unknown[], depth = 0): unknown[] {
  if (depth > 3) return items;
  const out: unknown[] = [];
  for (const item of items) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      out.push(item);
      continue;
    }
    const obj = item as Record<string, unknown>;
    // Sous-réponse d'agrégateur : { name, status, body }
    if ("body" in obj && ("status" in obj || "name" in obj)) {
      const status = typeof obj.status === "number" ? obj.status : 200;
      if (status >= 400 || obj.body == null) continue;
      const body = obj.body;
      const inner = Array.isArray(body)
        ? body
        : typeof body === "object" && Array.isArray((body as Record<string, unknown>).results)
          ? ((body as Record<string, unknown>).results as unknown[])
          : [body];
      out.push(...expandItems(inner, depth + 1));
      continue;
    }
    // Fiche encapsulée : { id, source, data }
    if (obj.data && typeof obj.data === "object" && !Array.isArray(obj.data)) {
      const merged = { ...(obj.data as Record<string, unknown>) };
      if (typeof obj.source === "string") merged.source_dataset = obj.source;
      out.push(merged);
      continue;
    }
    out.push(obj);
  }
  return out;
}

export function extractRecords(
  connector: ConnectorConfig,
  payload: unknown,
): ConnectorRecord[] {
  const target = getPath(payload, connector.results_path);
  const raw = Array.isArray(target) ? target : target ? [target] : [];
  const items = expandItems(raw);
  return items.slice(0, 1000).map((item) => {

    const fields = flatten(item);
    const trimmed: Record<string, string> = {};
    for (const [k, v] of Object.entries(fields).slice(0, 5000)) {
      trimmed[k] = v.length > 20000 ? `${v.slice(0, 20000)}…` : v;
    }
    return {
      source: "LookupDB",
      category: connector.category,
      fields: trimmed,
    };
  });
}

export async function callConnector(
  connector: ConnectorConfig,
  query: string,
  type?: string,
  timeoutMs = 40000,
): Promise<ConnectorCallResult> {
  const first = await callConnectorOnce(connector, query, type, timeoutMs, false);
  // « nom prénom » : si l'ordre inversé peut donner un résultat, on retente une fois.
  if (first.ok && first.records.length === 0 && isSmartQueryRetryable(connector, query)) {
    const second = await callConnectorOnce(connector, query, type, timeoutMs, true);
    if (second.ok && second.records.length > 0) return second;
  }
  return first;
}

async function callConnectorOnce(
  connector: ConnectorConfig,
  query: string,
  type: string | undefined,
  timeoutMs: number,
  swap: boolean,
): Promise<ConnectorCallResult> {
  const { url, init } = buildRequest(connector, query, type, swap);
  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    // Cloudflare Workers explicitly does not support the 'cache' property in RequestInit.
    // 'redirect: error' can also cause issues in some runtimes; 'manual' is safer for outbound.
    const res = await fetch(url, { ...init, redirect: "manual", signal: controller.signal });
    
    if (res.status >= 300 && res.status < 400) {
      return { records: [], status: "Redirection inattendue du fournisseur", ok: false, httpStatus: res.status, latencyMs: Date.now() - startedAt };
    }

    const contentLength = Number(res.headers.get("content-length") ?? 0);
    if (contentLength > 2_000_000) {
      return { records: [], status: "Réponse fournisseur trop volumineuse", ok: false, httpStatus: res.status, latencyMs: Date.now() - startedAt };
    }
    const reader = res.body?.getReader();
    const decoder = new TextDecoder();
    let text = "";
    let received = 0;
    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.byteLength;
        if (received > 2_000_000) {
          controller.abort();
          return { records: [], status: "Réponse fournisseur trop volumineuse", ok: false, httpStatus: res.status, latencyMs: Date.now() - startedAt };
        }
        text += decoder.decode(value, { stream: true });
      }
      text += decoder.decode();
    }
    if (!res.ok) {
      return { records: [], status: providerErrorMessage(res.status, text), ok: false, httpStatus: res.status, latencyMs: Date.now() - startedAt };
    }
    let payload: unknown;
    try {
      payload = JSON.parse(text);
    } catch {
      const isCloudflare = text.toLowerCase().includes("cloudflare") || text.toLowerCase().includes("ray-id");
      return {
        records: [],
        status: isCloudflare ? "Source momentanément bloquée" : "La source a renvoyé une réponse invalide",
        ok: false,
        httpStatus: res.status,
        latencyMs: Date.now() - startedAt,
      };
    }
    if (payload && typeof payload === "object") {
      const envelope = payload as Record<string, unknown>;
      if (envelope.success === false || (envelope.error && !getPath(payload, connector.results_path))) {
        const detail = typeof envelope.message === "string" ? envelope.message : typeof envelope.error === "string" ? envelope.error : "Erreur signalée par l’API";
        return { records: [], status: providerErrorMessage(res.status, JSON.stringify({ error: detail })), ok: false, httpStatus: res.status, latencyMs: Date.now() - startedAt };
      }
    }
    const records = extractRecords(connector, payload);
    const latencyMs = Date.now() - startedAt;
    return { records, status: `OK · ${records.length} résultat${records.length > 1 ? "s" : ""} · ${latencyMs} ms`, ok: true, httpStatus: res.status, latencyMs };
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "AbortError";
    // Sanitize error message to avoid technical leakage (like "Invalid redirect value").
    let status = "La source a rencontré une erreur réseau";
    if (timedOut) {
      status = `Source temporairement saturée (${Math.round(timeoutMs / 1000)} s)`;
    } else {
      console.error(`Connector call failed for ${connector.name}:`, err);
    }
    return { records: [], status, ok: false, httpStatus: null, latencyMs: Date.now() - startedAt };
  } finally {
    clearTimeout(timer);
  }
}
