import { describe, expect, it } from "vitest";
import { summarizeReferrers } from "./referral-abuse";

const NOW = Date.parse("2026-12-04T12:00:00Z");
const at = (minutesAgo: number) => new Date(NOW - minutesAgo * 60000).toISOString();

describe("summarizeReferrers", () => {
  it("signale un parrain qui dépasse 5 filleuls en 24 h", () => {
    const rows = Array.from({ length: 6 }, (_, i) => ({ referrer_id: "a", created_at: at(i), referrer_bonus: 15 }));
    const [a] = summarizeReferrers(rows, NOW);
    expect(a).toMatchObject({ total: 6, last24h: 6, peak24h: 6, bonusCredits: 90, suspicious: true });
  });

  it("ne signale pas 5 filleuls en 24 h", () => {
    const rows = Array.from({ length: 5 }, (_, i) => ({ referrer_id: "a", created_at: at(i), referrer_bonus: 15 }));
    expect(summarizeReferrers(rows, NOW)[0]!.suspicious).toBe(false);
  });

  it("garde le pic passé même si les dernières 24 h sont calmes", () => {
    const rows = Array.from({ length: 8 }, (_, i) => ({ referrer_id: "a", created_at: at(5 * 1440 + i), referrer_bonus: 15 }));
    const [a] = summarizeReferrers(rows, NOW);
    expect(a).toMatchObject({ last24h: 0, peak24h: 8, suspicious: true });
  });

  it("signale plus de 25 filleuls au total, même étalés", () => {
    const rows = Array.from({ length: 26 }, (_, i) => ({ referrer_id: "a", created_at: at(i * 2 * 1440), referrer_bonus: 15 }));
    const [a] = summarizeReferrers(rows, NOW);
    expect(a).toMatchObject({ total: 26, peak24h: 1, suspicious: true });
  });

  it("place les comptes signalés en premier", () => {
    const rows = [
      ...Array.from({ length: 10 }, (_, i) => ({ referrer_id: "calme", created_at: at(i * 3 * 1440), referrer_bonus: 15 })),
      ...Array.from({ length: 6 }, (_, i) => ({ referrer_id: "rafale", created_at: at(i), referrer_bonus: 15 })),
    ];
    expect(summarizeReferrers(rows, NOW).map((r) => r.referrerId)).toEqual(["rafale", "calme"]);
  });
});
