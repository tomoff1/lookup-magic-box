const DISCORD_EPOCH_MS = 1420070400000n;
const SNOWFLAKE_RE = /^\d{17,20}$/;

export function isDiscordSnowflake(value: string): boolean {
  return SNOWFLAKE_RE.test(value.trim());
}

export function discordSnowflakeToDate(id: string): Date | null {
  if (!isDiscordSnowflake(id)) return null;
  try {
    const ms = Number((BigInt(id.trim()) >> 22n) + DISCORD_EPOCH_MS);
    if (!Number.isFinite(ms) || ms <= 0) return null;
    return new Date(ms);
  } catch {
    return null;
  }
}

export interface EvaluatedDiscordMember {
  accountCreatedAt: Date;
  joinedAt: Date;
  accountAgeHours: number;
  isRecentAccount: boolean;
  isRecentJoin: boolean;
}

export function evaluateDiscordMemberAge(params: {
  userId: string;
  joinedAt: string;
  minAgeDays: number;
  nowMs?: number;
  lookbackHours?: number;
}): EvaluatedDiscordMember | null {
  const accountCreatedAt = discordSnowflakeToDate(params.userId);
  if (!accountCreatedAt) return null;
  const joinedMs = Date.parse(params.joinedAt);
  if (!Number.isFinite(joinedMs)) return null;

  const nowMs = params.nowMs ?? Date.now();
  const lookbackHours = params.lookbackHours ?? 24;
  const ageMs = Math.max(0, joinedMs - accountCreatedAt.getTime());
  const accountAgeHours = Math.floor(ageMs / 3_600_000);
  const minAgeMs = Math.max(1, params.minAgeDays) * 86_400_000;
  const isRecentAccount = ageMs < minAgeMs;
  const isRecentJoin = nowMs - joinedMs <= lookbackHours * 3_600_000 && joinedMs <= nowMs + 60_000;

  return {
    accountCreatedAt,
    joinedAt: new Date(joinedMs),
    accountAgeHours,
    isRecentAccount,
    isRecentJoin,
  };
}

export function formatAccountAgeFr(hours: number): string {
  if (hours < 1) return "moins d'1 heure";
  if (hours < 24) return `${hours} heure${hours > 1 ? "s" : ""}`;
  const days = Math.floor(hours / 24);
  const rem = hours % 24;
  if (rem === 0) return `${days} jour${days > 1 ? "s" : ""}`;
  return `${days} jour${days > 1 ? "s" : ""} et ${rem} h`;
}