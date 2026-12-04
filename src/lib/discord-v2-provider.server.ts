import { z } from "zod";
import type { DiscordV2Profile } from "./discord-v2";

// Fixed route from the supplied Arès external API v1.1.0 specification.
const ORIGIN = "https://arees.top";
const MAX_BYTES = 128 * 1024;
const snowflake = z.string().regex(/^\d{15,25}$/);
const date = z.string().datetime({ offset: true }).nullable();
const profileSchema = z.object({
  success: z.literal(true),
  userId: snowflake,
  accountCreatedAt: date,
  lastSeenAt: date,
  username: z.string().max(200).nullable(),
  displayName: z.string().max(200).nullable(),
  avatarUrl: z.string().max(2000).nullable().optional(),
  badges: z.array(z.string().max(200)).max(100).optional(),
  counts: z.record(z.unknown()),
});

export class DiscordV2ProviderError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly retryAt: string | null = null,
  ) {
    super(message);
    this.name = "DiscordV2ProviderError";
  }
}

export function retryAtFromHeader(
  value: string | null,
  now: number,
  fallbackSeconds: number,
): string {
  const parsed = value && /^\d+$/.test(value) ? now + Number(value) * 1000 : NaN;
  const at = Number.isFinite(parsed)
    ? Math.min(now + 40 * 86400000, Math.max(now + 1000, parsed))
    : now + fallbackSeconds * 1000;
  return new Date(at).toISOString();
}

function safeAvatar(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.search &&
      ["cdn.discordapp.com", "media.discordapp.net"].includes(url.hostname) &&
      /^\/(avatars|embed\/avatars)\/[A-Za-z0-9_./-]+$/.test(url.pathname)
      ? url.href
      : null;
  } catch {
    return null;
  }
}

async function boundedJson(response: Response): Promise<unknown> {
  if (!response.body) throw new Error("Missing body");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BYTES) throw new Error("Oversized body");
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  const merged = new Uint8Array(bytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder().decode(merged));
}

function quotaPause(headers: Headers, now: number): string | null {
  if (headers.get("X-Quota-Remaining") === "0") {
    const scope = headers.get("X-Quota-Scope");
    if (scope !== "daily" && scope !== "monthly")
      return retryAtFromHeader(headers.get("Retry-After"), now, 60);
    const next = new Date(now);
    next.setUTCHours(0, 0, 0, 0);
    if (scope === "daily") next.setUTCDate(next.getUTCDate() + 1);
    else {
      next.setUTCDate(1);
      next.setUTCMonth(next.getUTCMonth() + 1);
    }
    return next.toISOString();
  }
  if (headers.get("X-RateLimit-Remaining") === "0") {
    const raw = headers.get("X-RateLimit-Reset");
    const reset = raw && /^\d+$/.test(raw) ? Number(raw) * 1000 : NaN;
    return Number.isFinite(reset) && reset > now && reset <= now + 86400000
      ? new Date(reset).toISOString()
      : new Date(now + 60000).toISOString();
  }
  return null;
}

export async function fetchDiscordV2Profile(
  userId: string,
  requestId: string,
  options: {
    key?: string;
    fetcher?: typeof fetch;
    now?: number;
  } = {},
): Promise<{ profile: DiscordV2Profile | null; blockedUntil: string | null }> {
  snowflake.parse(userId);
  z.string().uuid().parse(requestId);
  const key = options.key ?? process.env["DISCORD_V2_API_KEY"];
  if (!key?.trim())
    throw new DiscordV2ProviderError(
      "NOT_CONFIGURED",
      "Discord V2 attend sa configuration serveur.",
    );
  const now = options.now ?? Date.now();
  let response: Response;
  try {
    response = await (options.fetcher ?? fetch)(
      `${ORIGIN}/api/external/v1/users/${userId}/profile`,
      {
        headers: {
          Authorization: `Bearer ${key.trim()}`,
          Accept: "application/json",
          "X-Request-Id": requestId,
        },
        redirect: "manual",
        signal: AbortSignal.timeout(10000),
      },
    );
  } catch {
    throw new DiscordV2ProviderError(
      "UNAVAILABLE",
      "Le fournisseur ne répond pas. Aucun crédit facturé.",
      retryAtFromHeader(null, now, 30),
    );
  }
  let body: unknown;
  try {
    body = await boundedJson(response);
  } catch {
    body = null;
  }
  if (!response.ok) {
    const parsed = z.object({ code: z.string() }).safeParse(body);
    const code = parsed.success ? parsed.data.code : "INVALID_RESPONSE";
    const retry =
      response.status === 429 || response.status === 503
        ? retryAtFromHeader(response.headers.get("Retry-After"), now, 60)
        : response.status === 401 || response.status === 403
          ? retryAtFromHeader(null, now, 300)
          : null;
    const message =
      code === "QUOTA_EXCEEDED"
        ? "Quota du fournisseur épuisé."
        : code === "RATE_LIMITED" || response.status === 429
          ? "Limite de requêtes du fournisseur atteinte."
          : response.status === 401 || response.status === 403
            ? "L’accès au fournisseur nécessite une vérification par l’administrateur."
            : "Le fournisseur est momentanément indisponible.";
    // Neither provider error text nor response body is exposed or logged.
    throw new DiscordV2ProviderError(code, `${message} Aucun crédit facturé.`, retry);
  }
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success || parsed.data.userId !== userId) {
    throw new DiscordV2ProviderError(
      "INVALID_RESPONSE",
      "Réponse fournisseur invalide. Aucun crédit facturé.",
    );
  }
  const data = parsed.data;
  const avatarUrl = safeAvatar(data.avatarUrl);
  const badges = data.badges ?? [];
  // An ID and its derivable creation date do not establish an observed profile.
  const hasResult = !!(data.username || data.displayName || avatarUrl || badges.length);
  return {
    profile: hasResult
      ? {
          userId: data.userId,
          username: data.username,
          displayName: data.displayName,
          accountCreatedAt: data.accountCreatedAt,
          avatarUrl,
          badges,
        }
      : null,
    blockedUntil: quotaPause(response.headers, now),
  };
}
