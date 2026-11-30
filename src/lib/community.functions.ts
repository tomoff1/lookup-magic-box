import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

function createPublicClient() {
  const url = process.env["SUPABASE_URL"] ?? process.env["VITE_SUPABASE_URL"] ?? "";
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ?? "";
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
          h.delete("Authorization");
        }
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export interface LeaderboardEntry {
  rank: number;
  handle: string;
  weekly_searches: number;
  total_searches: number;
  best_streak: number;
}

export interface PublicNewsItem {
  id: string;
  title: string;
  message: string;
  cta_label: string | null;
  cta_url: string | null;
  variant: string;
  active: boolean;
  created_at: string;
}

export const getPublicLeaderboard = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase.rpc("public_weekly_leaderboard", { _limit: 20 });
    if (error) return { entries: [] as LeaderboardEntry[] };
    return { entries: (data ?? []) as LeaderboardEntry[] };
  } catch {
    return { entries: [] as LeaderboardEntry[] };
  }
});

export const getPublicNewsFeed = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase.rpc("public_announcements_feed", { _limit: 30 });
    if (error) return { items: [] as PublicNewsItem[] };
    const activeItems = ((data ?? []) as PublicNewsItem[]).filter((item) => item.active === true);
    return { items: activeItems };
  } catch {
    return { items: [] as PublicNewsItem[] };
  }
});