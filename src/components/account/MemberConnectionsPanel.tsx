import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Bell, CheckCircle2, ExternalLink, Link2, Send, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { DiscordIcon, DISCORD_URL } from "@/components/site/SiteHeader";
import { DISCORD_LINK_BONUS } from "@/lib/member-tools";
import { getMemberIntegrations, startMemberLink, saveMemberNotifications, verifyDiscordMembership } from "@/lib/member-tools.functions";
import { privateQueryKey } from "@/lib/account-access";

export function MemberConnectionsPanel({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const load = useServerFn(getMemberIntegrations), start = useServerFn(startMemberLink), save = useServerFn(saveMemberNotifications), verify = useServerFn(verifyDiscordMembership);
  const key = privateQueryKey("member-integrations", userId);
  const q = useQuery({ queryKey: key, queryFn: () => load({}), refetchOnWindowFocus: true });
  const settings = q.data?.settings;
  const invalidate = () => { qc.invalidateQueries({ queryKey: key }); qc.invalidateQueries({ queryKey: privateQueryKey("account", userId) }); };
  const link = useMutation({ mutationFn: (kind: "discord" | "telegram") => start({ data: { kind, origin: window.location.origin } }), onSuccess: data => { window.location.assign(data.url); }, onError: (e: Error) => toast.error(e.message) });
  const preferences = useMutation({ mutationFn: (data: { credits: boolean; modules: boolean; disconnect: boolean }) => save({ data }), onSuccess: () => { invalidate(); toast.success("Préférences enregistrées"); }, onError: (e: Error) => toast.error(e.message) });
  const membership = useMutation({ mutationFn: () => verify({}), onSuccess: result => { invalidate(); if (!result.member) toast.error("Rejoins le serveur officiel puis vérifie à nouveau."); else toast.success(result.reward ? `+${result.reward} crédits offerts !` : "Appartenance au serveur vérifiée"); }, onError: (e: Error) => toast.error(e.message) });
  if (q.isPending) return <p className="py-8 text-muted-foreground">Chargement des liaisons…</p>;
  if (q.isError) return <div className="py-8"><p className="text-destructive">Liaisons indisponibles.</p><Button variant="surface" onClick={() => q.refetch()}>Réessayer</Button></div>;
  return <section className="mt-6 grid gap-6 md:grid-cols-2">
    <article className="rounded-lg border border-border bg-card p-5"><div className="flex items-center gap-3"><DiscordIcon className="size-6 text-primary" /><h2 className="text-lg font-semibold">Discord officiel</h2></div><p className="my-4 text-sm text-muted-foreground">+{DISCORD_LINK_BONUS} crédits, une seule fois, après liaison et vérification du serveur. Aucun avis ni bump demandé.</p>{settings?.discord_name && <p className="mb-3 flex items-center gap-2 text-sm"><CheckCircle2 className="size-4 text-success" />{settings.discord_name}</p>}<div className="flex flex-wrap gap-2"><Button variant="hero" disabled={link.isPending || !q.data?.discordReady} onClick={() => link.mutate("discord")}><Link2 className="size-4" />{settings?.discord_name ? "Relier à nouveau" : "Relier Discord"}</Button><Button variant="surface" asChild><a href={DISCORD_URL} target="_blank" rel="noreferrer"><ExternalLink className="size-4" />Rejoindre</a></Button>{settings?.discord_name && !settings.discord_reward_claimed && <Button variant="surface" disabled={membership.isPending} onClick={() => membership.mutate()}><CheckCircle2 className="size-4" />Vérifier mon adhésion</Button>}</div>{settings?.discord_reward_claimed && <p className="mt-4 text-xs text-success">Récompense de {DISCORD_LINK_BONUS} crédits reçue</p>}{!q.data?.discordReady && <p className="mt-4 text-xs text-warning">Connexion en attente de configuration</p>}</article>
    <article className="rounded-lg border border-border bg-card p-5"><div className="flex items-center gap-3"><Send className="size-6 text-success" /><h2 className="text-lg font-semibold">Telegram personnel</h2></div><div className="my-4 flex flex-wrap gap-2"><Button variant="hero" disabled={link.isPending} onClick={() => link.mutate("telegram")}><Link2 className="size-4" />{settings?.telegram_id ? "Relier à nouveau" : "Relier mon Telegram"}</Button>{settings?.telegram_id && <Button variant="surface" disabled={preferences.isPending} onClick={() => preferences.mutate({ credits: false, modules: false, disconnect: true })}>Délier</Button>}</div><div className="space-y-4"><label className="flex items-center justify-between gap-3 text-sm"><span className="flex items-center gap-2"><Bell className="size-4" />Recharge de mes crédits</span><Switch aria-label="Notifications de recharge" disabled={!settings?.telegram_id || preferences.isPending} checked={settings?.notify_credits ?? false} onCheckedChange={credits => preferences.mutate({ credits, modules: settings?.notify_modules ?? false, disconnect: false })} /></label><label className="flex items-center justify-between gap-3 text-sm"><span className="flex items-center gap-2"><CheckCircle2 className="size-4" />Modules rétablis</span><Switch aria-label="Notifications de rétablissement" disabled={!settings?.telegram_id || preferences.isPending} checked={settings?.notify_modules ?? false} onCheckedChange={modules => preferences.mutate({ credits: settings?.notify_credits ?? false, modules, disconnect: false })} /></label></div>{settings?.telegram_id && <p className="mt-4 text-xs text-success">Telegram relié · notifications facultatives</p>}</article>
    <article className="rounded-lg border border-border bg-card p-5 md:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1 basis-64">
          <div className="flex items-center gap-3"><DiscordIcon className="size-6 shrink-0 text-primary" /><h2 className="text-lg font-semibold">Discord de secours</h2></div>
          <p className="mt-3 text-sm text-muted-foreground">Retrouvons-nous ici si le serveur principal devient indisponible. Adhésion volontaire, sans transfert automatique de ton compte.</p>
        </div>
        <Button variant="surface" asChild><a href="https://discord.gg/SvrCszzAj" target="_blank" rel="noopener noreferrer"><ExternalLink className="size-4" />Rejoindre le serveur de secours</a></Button>
      </div>
    </article>
    <div className="flex items-center justify-between gap-4 border-t border-border pt-5 md:col-span-2"><div className="flex items-center gap-3"><Smartphone className="size-5" /><h2 className="font-semibold">LookupDB sur mon téléphone</h2></div><Button variant="surface" asChild><Link to="/application">Mon écran d’accueil</Link></Button></div>
  </section>;
}