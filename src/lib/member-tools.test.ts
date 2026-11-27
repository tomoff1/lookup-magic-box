import { describe, expect, it } from "vitest";
import { DISCORD_LINK_BONUS, DISCORD_LINK_SCOPES, giftSchema, ticketSchema, isAllowedAppOrigin, hashLinkToken, notificationSchema, discordJoinIntent, discordStateHashInput, DISCORD_GUILDS } from "./member-tools";
describe("member tools rules", () => {
  it("binds consent to one browser state and one configured guild", () => {
    expect(discordJoinIntent("state", "state:backup")).toBe("backup");
    expect(DISCORD_GUILDS.backup).toBe("1566209420277321809");
    expect(discordStateHashInput("state", "backup")).not.toBe(discordStateHashInput("state", "main"));
    expect(() => discordJoinIntent("state", "other:backup")).toThrow();
    expect(() => discordJoinIntent("state", "state:arbitrary-guild")).toThrow();
  });
  it("never implies joining from a plain Discord link", () => {
    expect(discordJoinIntent("state", undefined)).toBe("none");
    expect(discordStateHashInput("state", "none")).toBe("state");
  });
  it("requests Discord guilds.join while preserving identity and membership verification", () => {
    const params = new URLSearchParams({ scope: DISCORD_LINK_SCOPES });
    expect(params.get("scope")?.split(" ")).toEqual(["identify", "guilds.members.read", "guilds.join"]);
  });
  it("offers exactly the confirmed five Discord credits", () => { expect(DISCORD_LINK_BONUS).toBe(5); });
  it("accepts only bounded positive integer gifts", () => {
    const gift = { requestId: "00000000-0000-4000-8000-000000000001", recipientId: "00000000-0000-4000-8000-000000000002", amount: 5, reason: "Concours Discord" };
    expect(giftSchema.parse(gift).amount).toBe(5);
    for (const amount of [0, -1, 1.5, 10001]) expect(giftSchema.safeParse({ ...gift, amount }).success).toBe(false);
  });
  it("rejects blank or excessively long private ticket messages", () => {
    expect(ticketSchema.safeParse({ subject: "Paiement", category: "payment", body: "Bonjour" }).success).toBe(true);
    for (const body of [" ", "x".repeat(4001)]) expect(ticketSchema.safeParse({ subject: "Paiement", category: "payment", body }).success).toBe(false);
  });
  it("does not allow an external origin to receive a linking callback", () => {
    expect(isAllowedAppOrigin("https://lookupdb.org")).toBe(true);
    expect(isAllowedAppOrigin("https://breachscan.bio")).toBe(true);
    for (const origin of ["https://lookupdb.org.evil.test", "http://lookupdb.org", "https://lookupdb.org/path", "https://other.lovable.app"]) expect(isAllowedAppOrigin(origin)).toBe(false);
  });
  it("keeps link tokens separate and stores only hashes", async () => {
    const first = await hashLinkToken("a".repeat(64)), second = await hashLinkToken("b".repeat(64));
    expect(first).toHaveLength(64);
    expect(first).not.toEqual(second);
    expect(first).not.toEqual("a".repeat(64));
  });
  it("requires explicit notification choices", () => { expect(notificationSchema.safeParse({}).success).toBe(false); expect(notificationSchema.parse({ credits: false, modules: false }).disconnect).toBe(false); });
});