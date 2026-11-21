import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { discordSnowflakeToDate, evaluateDiscordMemberAge, formatAccountAgeFr } from "./discord-guard";

const DISCORD_EPOCH = 1420070400000n;
function makeSnowflake(timestampMs: number): string {
  return ((BigInt(timestampMs) - DISCORD_EPOCH) << 22n).toString();
}

describe("discord-guard", () => {
  it("converts a Discord snowflake to its exact UTC creation date", () => {
    const ts = Date.UTC(2026, 10, 20, 12, 0, 0);
    const date = discordSnowflakeToDate(makeSnowflake(ts));
    assert.equal(date?.getTime(), ts);
    assert.equal(discordSnowflakeToDate("not-a-snowflake"), null);
  });

  it("flags a recent account (< 7 days) that joined within the last 24h", () => {
    const now = Date.UTC(2026, 10, 21, 12, 0, 0);
    const joined = now - 2 * 3_600_000; // joined 2h ago
    const created = joined - 18 * 3_600_000; // account 18h old at join
    const result = evaluateDiscordMemberAge({
      userId: makeSnowflake(created),
      joinedAt: new Date(joined).toISOString(),
      minAgeDays: 7,
      nowMs: now,
    });
    assert.equal(result?.isRecentAccount, true);
    assert.equal(result?.isRecentJoin, true);
    assert.equal(result?.accountAgeHours, 18);
  });

  it("does not flag an account older than the configured threshold", () => {
    const now = Date.UTC(2026, 10, 21, 12, 0, 0);
    const joined = now - 3_600_000;
    const created = joined - 10 * 86_400_000; // 10 days old
    const result = evaluateDiscordMemberAge({
      userId: makeSnowflake(created),
      joinedAt: new Date(joined).toISOString(),
      minAgeDays: 7,
      nowMs: now,
    });
    assert.equal(result?.isRecentAccount, false);
    assert.equal(result?.isRecentJoin, true);
  });

  it("ignores members who joined more than 24h ago", () => {
    const now = Date.UTC(2026, 10, 21, 12, 0, 0);
    const joined = now - 48 * 3_600_000; // joined 2 days ago
    const created = joined - 6 * 3_600_000; // account was 6h old
    const result = evaluateDiscordMemberAge({
      userId: makeSnowflake(created),
      joinedAt: new Date(joined).toISOString(),
      minAgeDays: 7,
      nowMs: now,
    });
    assert.equal(result?.isRecentAccount, true);
    assert.equal(result?.isRecentJoin, false);
  });

  it("formats account ages cleanly in French", () => {
    assert.equal(formatAccountAgeFr(0), "moins d'1 heure");
    assert.equal(formatAccountAgeFr(5), "5 heures");
    assert.equal(formatAccountAgeFr(48), "2 jours");
    assert.equal(formatAccountAgeFr(51), "2 jours et 3 h");
  });
});