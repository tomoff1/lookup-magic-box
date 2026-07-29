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
  confidence: number;
}

function interpolate(template: string, query: string, apiKey: string | null): string {
  return template
    .replaceAll("{query}", encodeURIComponent(query))
    .replaceAll("{raw_query}", query)
    .replaceAll("{key}", apiKey ?? "");
}

export function buildRequest(
  connector: ConnectorConfig,
  query: string,
): { url: string; init: RequestInit } {
  const method = (connector.method || "GET").toUpperCase();
  let url = interpolate(connector.url_template, query, connector.api_key);
  const headers: Record<string, string> = { Accept: "application/json" };

  const key = connector.api_key?.trim();
  if (key) {
    if (connector.key_location === "query" && !connector.url_template.includes("{key}")) {
      url += `${url.includes("?") ? "&" : "?"}${encodeURIComponent(connector.key_param || "key")}=${encodeURIComponent(key)}`;
    } else if (connector.key_location === "header") {
      headers[connector.key_param || "X-API-Key"] = key;
    } else if (connector.key_location === "bearer") {
      headers.Authorization = `Bearer ${key}`;
    }
  }

  const init: RequestInit = { method, headers };
  if (method !== "GET" && method !== "HEAD") {
    headers["Content-Type"] = "application/json";
    init.body = connector.body_template
      ? interpolate(connector.body_template, query, key ?? null)
      : JSON.stringify({ query });
  }
  return { url, init };
}

function getPath(value: unknown, path: string | null): unknown {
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
    value.slice(0, 5).forEach((v, i) => flatten(v, prefix ? `${prefix}.${i + 1}` : String(i + 1), out));
    return out;
  }
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    flatten(v, prefix ? `${prefix}.${k}` : k, out);
  }
  return out;
}

export function extractRecords(
  connector: ConnectorConfig,
  payload: unknown,
): ConnectorRecord[] {
  const target = getPath(payload, connector.results_path);
  const items = Array.isArray(target) ? target : target ? [target] : [];
  return items.slice(0, 25).map((item) => {
    const fields = flatten(item);
    const trimmed: Record<string, string> = {};
    for (const [k, v] of Object.entries(fields).slice(0, 24)) {
      trimmed[k] = v.length > 300 ? `${v.slice(0, 300)}…` : v;
    }
    return {
      source: connector.name,
      category: connector.category,
      fields: trimmed,
      confidence: 100,
    };
  });
}

export async function callConnector(
  connector: ConnectorConfig,
  query: string,
  timeoutMs = 12000,
): Promise<{ records: ConnectorRecord[]; status: string }> {
  const { url, init } = buildRequest(connector, query);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const text = await res.text();
    if (!res.ok) {
      return { records: [], status: `HTTP ${res.status}: ${text.slice(0, 200)}` };
    }
    let payload: unknown;
    try {
      payload = JSON.parse(text);
    } catch {
      return { records: [], status: "Réponse non-JSON" };
    }
    const records = extractRecords(connector, payload);
    return { records, status: `OK (${records.length})` };
  } catch (err) {
    return {
      records: [],
      status: err instanceof Error ? err.message.slice(0, 200) : "Erreur inconnue",
    };
  } finally {
    clearTimeout(timer);
  }
}
