import { createServerFn } from "@tanstack/react-start";
import { requireActiveAccount } from "./account-auth";
import { nextFootprintRefresh, type Footprint } from "./discord-footprint";
import { fetchOwnFootprint } from "./discord-footprint.server";

export type FootprintView = {
  state: "not_linked" | "not_configured" | "ready" | "ok" | "busy";
  discordName: string | null;
  fetchedAt: string | null;
  nextRefreshAt: string | null;
  footprint: Footprint | null;
};

async function load(userId: string, run: boolean): Promise<FootprintView> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // L'identifiant vient uniquement de la liaison Discord vérifiée du membre connecté.
  const { data: link } = await supabaseAdmin.from("member_integrations").select("discord_id,discord_name").eq("user_id", userId).maybeSingle();
  const base = { discordName: link?.discord_name ?? null, fetchedAt: null, nextRefreshAt: null, footprint: null };
  if (!link?.discord_id) return { ...base, state: "not_linked" };
  const { data: cached } = await supabaseAdmin.from("discord_footprint_cache").select("discord_id,payload,fetched_at").eq("user_id", userId).maybeSingle();
  const valid = cached && cached.discord_id === link.discord_id ? cached : null;
  const now = new Date();
  const nextRefreshAt = nextFootprintRefresh(valid?.fetched_at ?? null, now);
  const fromCache: FootprintView | null = valid ? { state: "ok", discordName: base.discordName, fetchedAt: valid.fetched_at, nextRefreshAt, footprint: valid.payload as unknown as Footprint } : null;
  const apiKey = process.env["ARES_API_KEY"];
  if (!run || nextRefreshAt) return fromCache ?? { ...base, state: apiKey ? "ready" : "not_configured" };
  if (!apiKey) return fromCache ?? { ...base, state: "not_configured" };
  const result = await fetchOwnFootprint(link.discord_id, apiKey);
  if (!result.ok) return fromCache ? { ...fromCache, state: "busy" } : { ...base, state: result.reason === "config" ? "not_configured" : "busy" };
  const fetchedAt = now.toISOString();
  const { error } = await supabaseAdmin.from("discord_footprint_cache").upsert({ user_id: userId, discord_id: link.discord_id, payload: JSON.parse(JSON.stringify(result.footprint)), fetched_at: fetchedAt });
  if (error) console.error("[empreinte] enregistrement impossible", error.message);
  return { state: "ok", discordName: base.discordName, fetchedAt, nextRefreshAt: nextFootprintRefresh(fetchedAt, now), footprint: result.footprint };
}

export const getDiscordFootprint = createServerFn({ method: "GET" }).middleware([requireActiveAccount])
  .handler(async ({ context }) => load(context.userId, false));

export const runDiscordFootprint = createServerFn({ method: "POST" }).middleware([requireActiveAccount])
  .handler(async ({ context }) => load(context.userId, true));
