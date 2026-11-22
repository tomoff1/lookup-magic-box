import { describe, expect, it } from "vitest";
import { getStreakReward, getUserBadges, getUserLevel, isStreakClaimedToday } from "./loyalty";
import { formatResultsAsCsv, formatResultsAsTxt } from "./result-export";

describe("loyalty levels and badges", () => {
  it("assigns progression levels from total searches", () => {
    expect(getUserLevel(0).name).toBe("Recrue");
    expect(getUserLevel(0).remaining).toBe(10);
    expect(getUserLevel(10).name).toBe("Éclaireur");
    expect(getUserLevel(100).name).toBe("Enquêteur");
    expect(getUserLevel(1200).name).toBe("Légende");
    expect(getUserLevel(1200).progressPct).toBe(100);
  });

  it("unlocks badges when milestones are reached", () => {
    const badges = getUserBadges({
      totalSearches: 55,
      hitsCount: 30,
      dossiersCount: 2,
      bestStreak: 7,
      referralsCount: 1,
    });
    const unlockedIds = badges.filter((b) => b.unlocked).map((b) => b.id);
    expect(unlockedIds).toContain("first_search");
    expect(unlockedIds).toContain("search_50");
    expect(unlockedIds).toContain("hits_25");
    expect(unlockedIds).toContain("dossier_1");
    expect(unlockedIds).toContain("streak_7");
    expect(unlockedIds).toContain("referral_1");
    expect(unlockedIds).not.toContain("search_200");
  });

  it("computes streak rewards matching milestone days", () => {
    expect(getStreakReward(1)).toBe(1);
    expect(getStreakReward(3)).toBe(3);
    expect(getStreakReward(7)).toBe(5);
    expect(getStreakReward(14)).toBe(10);
    expect(getStreakReward(30)).toBe(20);
    expect(getStreakReward(35)).toBe(5);
  });

  it("checks Paris calendar day for daily streak claim", () => {
    const ref = new Date("2026-11-22T23:30:00Z"); // 00:30 on Nov 23 in Europe/Paris
    expect(isStreakClaimedToday("2026-11-23", ref)).toBe(true);
    expect(isStreakClaimedToday("2026-11-22", ref)).toBe(false);
    expect(isStreakClaimedToday(null, ref)).toBe(false);
  });
});

describe("result export formatters", () => {
  it("formats readable TXT report with query and fields", () => {
    const txt = formatResultsAsTxt({
      query: "alice@example.com",
      searchType: "email",
      records: [{ source: "LookupDB", category: "email", fields: { email: "alice@example.com", city: "Lyon" } }],
    });
    expect(txt).toContain("LOOKUPDB — RAPPORT DE RECHERCHE");
    expect(txt).toContain("alice@example.com");
    expect(txt).toContain("Lyon");
  });

  it("escapes CSV formula characters", () => {
    const csv = formatResultsAsCsv([{ source: "LookupDB", fields: { note: "=SUM(A1:A2)" } }]);
    expect(csv).toContain(`"'=SUM(A1:A2)"`);
  });
});