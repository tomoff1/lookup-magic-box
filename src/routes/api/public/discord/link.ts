import { createFileRoute } from "@tanstack/react-router";
import { getCookie, deleteCookie } from "@tanstack/react-start/server";
import { hashLinkToken, isAllowedAppOrigin, discordJoinIntent, discordStateHashInput, DISCORD_GUILDS } from "@/lib/member-tools";

export const Route = createFileRoute("/api/public/discord/link")({
  server: { handlers: { GET: async ({ request }) => {
    const url = new URL(request.url);
    const state = url.searchParams.get("state"), code = url.searchParams.get("code");
    if (!state || !/^[a-f0-9]{64}$/.test(state) || state !== getCookie("lookupdb_discord_link")) return new Response("Autorisation expirée ou invalide", { status: 400 });
    let joinTarget;
    try { joinTarget = discordJoinIntent(state, getCookie("lookupdb_discord_join")); }
    catch { return new Response("Consentement Discord invalide", { status: 400 }); }
    deleteCookie("lookupdb_discord_link", { path: "/" });
    deleteCookie("lookupdb_discord_join", { path: "/" });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: link, error } = await supabaseAdmin.from("member_link_requests").delete().eq("token_hash", await hashLinkToken(discordStateHashInput(state, joinTarget))).eq("kind", "discord").gt("expires_at", new Date().toISOString()).select("user_id,callback_url").maybeSingle();
    if (error || !link?.callback_url || !isAllowedAppOrigin(new URL(link.callback_url).origin)) return new Response("Autorisation expirée", { status: 400 });
    const origin = new URL(link.callback_url).origin;
    if (!code || url.searchParams.has("error")) return new Response(null, { status: 303, headers: { Location: `${origin}/compte`, "Cache-Control": "no-store" } });
    const clientId = process.env["DISCORD_CLIENT_ID"], secret = process.env["DISCORD_CLIENT_SECRET"];
    if (!clientId || !secret) return new Response("Discord non configuré", { status: 503 });
    let accessToken: string | undefined;
    try {
      const exchange = await fetch("https://discord.com/api/v10/oauth2/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: clientId, client_secret: secret, grant_type: "authorization_code", code, redirect_uri: link.callback_url }) });
      if (!exchange.ok) throw new Error("Autorisation Discord refusée");
      const token = await exchange.json() as { access_token?: string };
      if (!token.access_token) throw new Error("Autorisation invalide");
      accessToken = token.access_token;
      const headers = { Authorization: `Bearer ${token.access_token}` };
      const meResponse = await fetch("https://discord.com/api/v10/users/@me", { headers });
      if (!meResponse.ok) throw new Error("Profil Discord inaccessible");
      const me = await meResponse.json() as { id: string; username: string; global_name?: string };
      const membership = await fetch("https://discord.com/api/v10/users/@me/guilds/1565161283056042174/member", { headers });
      if (!membership.ok && membership.status !== 404) throw new Error("Appartenance au serveur non vérifiable");
      const { error: linkedError } = await supabaseAdmin.rpc("complete_discord_link", { _user: link.user_id, _discord: me.id, _name: me.global_name || me.username, _member: membership.ok });
      if (linkedError) throw new Error("Ce compte Discord est déjà lié ou le compte du site est indisponible");
      if (joinTarget !== "none") {
        const lk = process.env["LOVABLE_API_KEY"], dk = process.env["DISCORD_API_KEY"];
        if (!lk || !dk) throw new Error("Bot Discord non configuré");
        const joined = await fetch(`https://connector-gateway.lovable.dev/discord/guilds/${DISCORD_GUILDS[joinTarget]}/members/${me.id}`, { method: "PUT", headers: { Authorization: `Bearer ${lk}`, "X-Connection-Api-Key": dk, "Content-Type": "application/json" }, body: JSON.stringify({ access_token: accessToken }) });
        if (!joined.ok) throw new Error(`Adhésion Discord refusée (${joined.status}). Le bot doit être dans ce serveur et appartenir à l’application autorisée.`);
        if (joinTarget === "main" && !membership.ok) {
          const confirmed = await fetch(`https://discord.com/api/v10/users/@me/guilds/${DISCORD_GUILDS.main}/member`, { headers });
          if (confirmed.ok) await supabaseAdmin.rpc("complete_discord_link", { _user: link.user_id, _discord: me.id, _name: me.global_name || me.username, _member: true });
        }
      }
      return new Response(null, { status: 303, headers: { Location: `${origin}/compte${joinTarget === "none" ? "" : `#discord-joined-${joinTarget}`}`, "Cache-Control": "no-store" } });
    } catch (error) {
      return new Response(error instanceof Error ? error.message : "Liaison impossible", { status: 400, headers: { "Cache-Control": "no-store" } });
    } finally {
      // Single-use consent: never retain provider credentials, even after a failed join.
      if (accessToken) await fetch("https://discord.com/api/v10/oauth2/token/revoke", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: clientId, client_secret: secret, token: accessToken, token_type_hint: "access_token" }) }).catch(() => undefined);
    }
  } } },
});