import { z } from "zod";

export const DISCORD_LINK_BONUS = 5;
export const DISCORD_LINK_SCOPES = "identify guilds.members.read guilds.join";
export const discordJoinTargetSchema = z.enum(["none", "main", "backup"]);
export type DiscordJoinTarget = z.infer<typeof discordJoinTargetSchema>;
export const DISCORD_GUILDS = { main: "1565161283056042174", backup: "1566209420277321809" } as const;
export function discordStateHashInput(state: string, target: DiscordJoinTarget) {
  return target === "none" ? state : `${state}:${target}`;
}
export function discordJoinIntent(state: string, cookie: string | undefined): DiscordJoinTarget {
  if (!cookie) return "none";
  const [boundState, target] = cookie.split(":");
  if (boundState !== state) throw new Error("Consentement Discord expiré");
  return discordJoinTargetSchema.parse(target);
}
export const ticketSchema = z.object({
  subject: z.string().trim().min(3).max(120),
  category: z.enum(["general", "payment", "search", "account"]),
  body: z.string().trim().min(1).max(4000),
});
export const giftSchema = z.object({
  requestId: z.string().uuid(),
  recipientId: z.string().uuid(),
  amount: z.number().int().min(1).max(10000),
  reason: z.string().trim().min(3).max(200),
});
export function isAllowedAppOrigin(value: string) {
  try {
    const url = new URL(value);
    if (url.origin !== value) return false;
    if (url.hostname === "localhost" && url.protocol === "http:") return true;
    return url.protocol === "https:" && (["lookupdb.org", "www.lookupdb.org", "breachscan.bio", "www.breachscan.bio", "lookup-magic-box.lovable.app"].includes(url.hostname) || /^id-preview(?:-[a-z0-9]+)?--74e795ce-e3be-4e2d-97df-87c770a74f60\.lovable\.app$/.test(url.hostname));
  } catch { return false; }
}
export const originSchema = z.string().refine(isAllowedAppOrigin, "Adresse du site non autorisée");
export const notificationSchema = z.object({ credits: z.boolean(), modules: z.boolean(), disconnect: z.boolean().default(false) });

export async function hashLinkToken(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}
export function newLinkToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, "0")).join("");
}