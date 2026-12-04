import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Fingerprint, RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getDiscordFootprint, runDiscordFootprint, type FootprintView } from "@/lib/discord-footprint.functions";
import { isFootprintEmpty } from "@/lib/discord-footprint";
import { privateQueryKey } from "@/lib/account-access";

const date = (iso: string | null) => (iso ? new Date(iso).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" }) : "—");
const PII_LABELS: Record<string, string> = { phone: "Téléphone", email: "Email", handle: "Pseudo d’un autre réseau", wallet: "Portefeuille crypto" };

function Chips({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return <div><h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title} ({items.length})</h3><ul className="mt-2 flex flex-wrap gap-2">{items.map(i => <li key={i} className="max-w-full truncate rounded-md border border-border bg-background px-2 py-1 font-mono text-xs">{i}</li>)}</ul></div>;
}

export function DiscordFootprintPanel({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const load = useServerFn(getDiscordFootprint), run = useServerFn(runDiscordFootprint);
  const key = privateQueryKey("discord-footprint", userId);
  const q = useQuery({ queryKey: key, queryFn: () => load({}) });
  const analyse = useMutation({
    mutationFn: () => run({}),
    onSuccess: (view: FootprintView) => {
      qc.setQueryData(key, view);
      if (view.state === "busy") toast.error("Analyse indisponible pour le moment, réessaie plus tard.");
      else if (view.state === "ok") toast.success("Analyse terminée");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const v = q.data;
  const f = v?.footprint ?? null;
  return <section className="mt-6 rounded-lg border border-border bg-card p-5" aria-labelledby="empreinte-titre">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
      <div className="min-w-0">
        <div className="flex items-center gap-3"><Fingerprint className="size-6 shrink-0 text-primary" /><h2 id="empreinte-titre" className="truncate text-lg font-semibold">Mon empreinte Discord</h2></div>
        <p className="mt-2 text-sm text-muted-foreground">Ce qui est archivé sur <strong className="text-foreground">ton propre</strong> compte Discord relié{v?.discordName ? <> (<span className="font-mono">{v.discordName}</span>)</> : null}. Tu ne peux consulter aucun autre compte, et personne ne peut consulter le tien ici.</p>
      </div>
      <ShieldCheck className="size-5 shrink-0 text-success" aria-hidden />
    </div>

    {q.isPending && <p className="mt-4 text-sm text-muted-foreground">Chargement…</p>}
    {q.isError && <div className="mt-4"><p className="text-sm text-destructive">Empreinte indisponible.</p><Button variant="surface" className="mt-2" onClick={() => q.refetch()}>Réessayer</Button></div>}
    {v?.state === "not_linked" && <p className="mt-4 text-sm">Relie d’abord ton compte Discord ci-dessus pour lancer l’analyse.</p>}
    {v?.state === "not_configured" && <p className="mt-4 text-sm text-muted-foreground">Cette fonction n’est pas encore activée sur le site.</p>}

    {v && v.state !== "not_linked" && v.state !== "not_configured" && <div className="mt-4 flex flex-wrap items-center gap-3">
      <Button onClick={() => analyse.mutate()} disabled={analyse.isPending || !!v.nextRefreshAt}><RefreshCw className={`size-4 ${analyse.isPending ? "animate-spin" : ""}`} />{analyse.isPending ? "Analyse en cours…" : f ? "Relancer l’analyse" : "Analyser mon compte"}</Button>
      {v.fetchedAt && <span className="text-xs text-muted-foreground">Dernière analyse : {date(v.fetchedAt)}{v.nextRefreshAt ? ` · prochaine possible le ${date(v.nextRefreshAt)}` : ""}</span>}
    </div>}

    {f && (isFootprintEmpty(f)
      ? <p className="mt-5 rounded-md border border-border bg-background p-4 text-sm">Aucune donnée trouvée sur ton compte : il n’a jamais été observé, ou il est protégé.</p>
      : <div className="mt-5 grid gap-5">
        {f.profile && <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
          {f.profile.avatarUrl ? <img src={f.profile.avatarUrl} alt="" loading="lazy" width={56} height={56} className="size-14 rounded-full border border-border object-cover" /> : <div className="size-14 rounded-full border border-border bg-background" />}
          <div className="min-w-0 text-sm">
            <p className="truncate font-semibold">{f.profile.displayName ?? f.profile.username ?? "Compte Discord"}</p>
            {f.profile.username && <p className="truncate font-mono text-xs text-muted-foreground">@{f.profile.username}</p>}
            <p className="mt-1 text-xs text-muted-foreground">Compte créé : {date(f.profile.accountCreatedAt)} · Vu pour la dernière fois : {date(f.profile.lastSeenAt)}</p>
          </div>
        </div>}
        {f.profile?.bio && <p className="rounded-md border border-border bg-background p-3 text-sm break-words">{f.profile.bio}</p>}
        {!!f.profile?.counts.length && <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">{f.profile.counts.map(c => <div key={c.label} className="rounded-md border border-border bg-background p-3"><dt className="truncate text-xs text-muted-foreground">{c.label}</dt><dd className="font-mono text-lg">{c.value.toLocaleString("fr-FR")}</dd></div>)}</dl>}
        <Chips title="Anciens pseudos" items={f.usernames} />
        <Chips title="Noms affichés" items={f.displayNames} />
        <Chips title="Serveurs où tu as une trace" items={f.servers.map(s => (s.messages ? `${s.name} · ${s.messages} msg` : s.name))} />
        <div>
          <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Infos personnelles repérées dans tes messages ({f.pii.length})</h3>
          {f.pii.length ? <ul className="mt-2 grid gap-2">{f.pii.map((p, i) => <li key={`${p.type}-${p.value}-${i}`} className="rounded-md border border-border bg-background p-3 text-sm"><span className="text-xs text-muted-foreground">{PII_LABELS[p.type] ?? p.type}{p.platform ? ` · ${p.platform}` : ""}</span><p className="break-all font-mono">{p.value}</p><p className="text-xs text-muted-foreground">{p.server ? `${p.server} · ` : ""}{date(p.detectedAt)}</p></li>)}</ul> : <p className="mt-2 text-sm text-muted-foreground">Rien de repéré.</p>}
        </div>
        {!!f.missing.length && <p className="text-xs text-muted-foreground">Non reçu cette fois-ci : {f.missing.join(", ")}.</p>}
      </div>)}
  </section>;
}
