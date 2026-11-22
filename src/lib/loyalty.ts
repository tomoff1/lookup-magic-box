export interface LevelInfo {
  tier: number;
  name: string;
  min: number;
  nextMin: number | null;
  progressPct: number;
  remaining: number;
}

const LEVELS: Array<{ name: string; min: number }> = [
  { name: "Recrue", min: 0 },
  { name: "Éclaireur", min: 10 },
  { name: "Analyste", min: 35 },
  { name: "Enquêteur", min: 100 },
  { name: "Expert OSINT", min: 250 },
  { name: "Maître", min: 500 },
  { name: "Légende", min: 1000 },
];

export function getUserLevel(totalSearches: number): LevelInfo {
  const count = Math.max(0, Math.floor(totalSearches));
  let idx = 0;
  for (let i = 0; i < LEVELS.length; i++) {
    if (count >= (LEVELS[i]?.min ?? 0)) idx = i;
  }
  const cur = LEVELS[idx] ?? { name: "Recrue", min: 0 };
  const next = LEVELS[idx + 1] ?? null;
  if (!next) {
    return { tier: idx + 1, name: cur.name, min: cur.min, nextMin: null, progressPct: 100, remaining: 0 };
  }
  const span = Math.max(1, next.min - cur.min);
  const progressPct = Math.min(100, Math.round(((count - cur.min) / span) * 100));
  return {
    tier: idx + 1,
    name: cur.name,
    min: cur.min,
    nextMin: next.min,
    progressPct,
    remaining: Math.max(0, next.min - count),
  };
}

export interface BadgeItem {
  id: string;
  label: string;
  description: string;
  unlocked: boolean;
  progress: string;
}

export function getUserBadges(input: {
  totalSearches: number;
  hitsCount: number;
  dossiersCount: number;
  bestStreak: number;
  referralsCount: number;
}): BadgeItem[] {
  const s = Math.max(0, input.totalSearches);
  const h = Math.max(0, input.hitsCount);
  const d = Math.max(0, input.dossiersCount);
  const st = Math.max(0, input.bestStreak);
  const r = Math.max(0, input.referralsCount);

  return [
    { id: "first_search", label: "Première trace", description: "Lancer 1 recherche", unlocked: s >= 1, progress: `${Math.min(s, 1)}/1` },
    { id: "search_10", label: "Chercheur actif", description: "Effectuer 10 recherches", unlocked: s >= 10, progress: `${Math.min(s, 10)}/10` },
    { id: "search_50", label: "Analyste confirmé", description: "Effectuer 50 recherches", unlocked: s >= 50, progress: `${Math.min(s, 50)}/50` },
    { id: "search_200", label: "Vétéran OSINT", description: "Effectuer 200 recherches", unlocked: s >= 200, progress: `${Math.min(s, 200)}/200` },
    { id: "hits_25", label: "Œil de lynx", description: "25 recherches avec résultats", unlocked: h >= 25, progress: `${Math.min(h, 25)}/25` },
    { id: "dossier_1", label: "Archiviste", description: "Sauvegarder 1 dossier", unlocked: d >= 1, progress: `${Math.min(d, 1)}/1` },
    { id: "streak_3", label: "Fidèle 3 jours", description: "3 jours de connexion d'affilée", unlocked: st >= 3, progress: `${Math.min(st, 3)}/3 j` },
    { id: "streak_7", label: "Semaine parfaite", description: "7 jours de connexion d'affilée", unlocked: st >= 7, progress: `${Math.min(st, 7)}/7 j` },
    { id: "streak_30", label: "Indétrônable", description: "30 jours de connexion d'affilée", unlocked: st >= 30, progress: `${Math.min(st, 30)}/30 j` },
    { id: "referral_1", label: "Ambassadeur", description: "Parrainer 1 membre", unlocked: r >= 1, progress: `${Math.min(r, 1)}/1` },
  ];
}

export function getStreakReward(day: number): number {
  const d = Math.max(1, Math.floor(day));
  if (d === 3) return 3;
  if (d === 7) return 5;
  if (d === 14) return 10;
  if (d === 30) return 20;
  if (d > 30 && d % 7 === 0) return 5;
  return 1;
}

export const STREAK_MILESTONES: Array<{ day: number; credits: number; label: string }> = [
  { day: 1, credits: 1, label: "Jour 1" },
  { day: 3, credits: 3, label: "Jour 3" },
  { day: 7, credits: 5, label: "Jour 7" },
  { day: 14, credits: 10, label: "Jour 14" },
  { day: 30, credits: 20, label: "Jour 30" },
];

export function parisDateString(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function isStreakClaimedToday(lastCheckinDay: string | null, now: Date = new Date()): boolean {
  if (!lastCheckinDay) return false;
  return lastCheckinDay.slice(0, 10) === parisDateString(now);
}