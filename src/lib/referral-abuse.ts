/** Plafonds de parrainage autorisés (identiques à ceux appliqués côté base). */
export const REFERRAL_DAILY_CAP = 5;
export const REFERRAL_TOTAL_CAP = 25;

export type ReferralRow = { referrer_id: string; created_at: string; referrer_bonus: number | null };

export type ReferrerSummary = {
  referrerId: string;
  total: number;
  last24h: number;
  /** Plus grand nombre de filleuls obtenus sur 24 h glissantes. */
  peak24h: number;
  bonusCredits: number;
  lastAt: string;
  suspicious: boolean;
};

const DAY_MS = 864e5;

/** Regroupe les parrainages par parrain et signale ceux qui dépassent les plafonds. */
export function summarizeReferrers(rows: ReferralRow[], now = Date.now()): ReferrerSummary[] {
  const byReferrer = new Map<string, ReferralRow[]>();
  for (const row of rows) {
    const list = byReferrer.get(row.referrer_id);
    if (list) list.push(row);
    else byReferrer.set(row.referrer_id, [row]);
  }

  const out: ReferrerSummary[] = [];
  for (const [referrerId, list] of byReferrer) {
    const times = list.map((r) => new Date(r.created_at).getTime()).sort((a, b) => a - b);
    let peak24h = 0;
    let start = 0;
    for (let end = 0; end < times.length; end++) {
      while (times[end]! - times[start]! > DAY_MS) start++;
      peak24h = Math.max(peak24h, end - start + 1);
    }
    const total = list.length;
    out.push({
      referrerId,
      total,
      last24h: times.filter((t) => now - t <= DAY_MS).length,
      peak24h,
      bonusCredits: list.reduce((sum, r) => sum + (r.referrer_bonus ?? 0), 0),
      lastAt: new Date(times[times.length - 1]!).toISOString(),
      suspicious: peak24h > REFERRAL_DAILY_CAP || total > REFERRAL_TOTAL_CAP,
    });
  }
  return out.sort((a, b) => Number(b.suspicious) - Number(a.suspicious) || b.total - a.total);
}
