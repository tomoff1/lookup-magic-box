export function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url.slice(0, 60);
  }
}

export type RawVisit = {
  visitor_id: string;
  session_id: string | null;
  path: string;
  referrer: string | null;
  device: string | null;
  created_at: string;
};

export function aggregateVisits(visits: RawVisit[]) {
  const days: { day: string; views: number; visitors: number }[] = [];
  const perDayVisitors = new Map<string, Set<string>>();
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    days.push({ day: d, views: 0, visitors: 0 });
    perDayVisitors.set(d, new Set());
  }
  const dayIndex = new Map(days.map((d, i) => [d.day, i]));

  const paths = new Map<string, number>();
  const referrers = new Map<string, number>();
  const devices = new Map<string, number>();
  const uniqueToday = new Set<string>();
  const unique7 = new Set<string>();
  const unique30 = new Set<string>();
  const sessions = new Set<string>();
  let viewsToday = 0;
  let views7 = 0;
  let viewsPrev7 = 0;

  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const now = Date.now();

  for (const v of visits) {
    const t = new Date(v.created_at).getTime();
    const day = v.created_at.slice(0, 10);
    const idx = dayIndex.get(day);
    if (idx !== undefined) {
      days[idx]!.views += 1;
      perDayVisitors.get(day)!.add(v.visitor_id);
    }
    paths.set(v.path, (paths.get(v.path) ?? 0) + 1);
    const ref = v.referrer && v.referrer.length > 0 ? hostOf(v.referrer) : "Direct";
    referrers.set(ref, (referrers.get(ref) ?? 0) + 1);
    const dev = v.device ?? "inconnu";
    devices.set(dev, (devices.get(dev) ?? 0) + 1);
    unique30.add(v.visitor_id);
    if (v.session_id) sessions.add(v.session_id);
    if (t >= startOfDay.getTime()) {
      viewsToday += 1;
      uniqueToday.add(v.visitor_id);
    }
    if (t >= now - 7 * 86400000) {
      views7 += 1;
      unique7.add(v.visitor_id);
    } else if (t >= now - 14 * 86400000) {
      viewsPrev7 += 1;
    }
  }

  for (const d of days) d.visitors = perDayVisitors.get(d.day)!.size;

  const sorted = (m: Map<string, number>) =>
    [...m.entries()].sort((a, b) => b[1] - a[1]).map(([label, count]) => ({ label, count }));

  return {
    viewsToday,
    visitorsToday: uniqueToday.size,
    views7,
    visitors7: unique7.size,
    views30: visits.length,
    visitors30: unique30.size,
    sessions: sessions.size,
    growth:
      viewsPrev7 === 0 ? (views7 > 0 ? 100 : 0) : Math.round(((views7 - viewsPrev7) / viewsPrev7) * 100),
    pagesPerSession: sessions.size === 0 ? 0 : Math.round((visits.length / sessions.size) * 10) / 10,
    days,
    topPages: sorted(paths).slice(0, 10),
    topReferrers: sorted(referrers).slice(0, 8),
    devices: sorted(devices),
    recent: visits.slice(0, 25).map((v) => ({
      path: v.path,
      device: v.device,
      referrer: v.referrer ? hostOf(v.referrer) : "Direct",
      at: v.created_at,
    })),
  };
}
