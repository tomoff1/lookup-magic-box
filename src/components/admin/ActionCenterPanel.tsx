import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, ArrowRight, Ban, CheckCircle2, CreditCard, Loader2, ScrollText, ShieldAlert, Star, UserPlus } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getAdminActionCenter } from "@/lib/admin-actions.functions";
import { setUserBanned } from "@/lib/admin.functions";
import { REFERRAL_DAILY_CAP, REFERRAL_TOTAL_CAP } from "@/lib/referral-abuse";

type Target = "payments" | "tickets" | "reviews" | "signups";

export function ActionCenterPanel({ onNavigate, onOpenUser }: { onNavigate: (tab: Target) => void; onOpenUser: (userId: string) => void }) {
  const fn = useServerFn(getAdminActionCenter);
  const banFn = useServerFn(setUserBanned);
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ["admin-action-center"], queryFn: () => fn({}), retry: false, refetchInterval: 30000 });
  const ban = useMutation({
    mutationFn: (v: { userId: string; banned: boolean }) => banFn({ data: v }),
    onSuccess: (_r, v) => {
      toast.success(v.banned ? "Compte suspendu." : "Suspension levée.");
      queryClient.invalidateQueries({ queryKey: ["admin-action-center"] });
      queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (q.isLoading) {
    return (
      <div className="panel mt-4 flex items-center justify-center gap-2 p-16 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Chargement du centre d'actions…
      </div>
    );
  }
  if (q.isError || !q.data) {
    return (
      <div className="panel mt-4 p-8 text-sm text-destructive">
        Impossible de charger le centre d'actions.
        <Button variant="surface" size="sm" className="ml-3" onClick={() => q.refetch()}>Réessayer</Button>
      </div>
    );
  }

  const d = q.data;
  const cards: Array<{ id: Target; icon: typeof CreditCard; label: string; value: number; hint: string }> = [
    { id: "payments", icon: CreditCard, label: "Paiements à valider", value: d.pendingPayments, hint: d.oldestPayments[0] ? `Le plus ancien : ${formatDistanceToNow(new Date(d.oldestPayments[0].createdAt), { locale: fr, addSuffix: true })}` : "Rien en attente" },
    { id: "tickets", icon: ScrollText, label: "Tickets sans réponse", value: d.openTickets, hint: d.openTickets ? "Un membre attend ta réponse" : "Tout est traité" },
    { id: "reviews", icon: Star, label: "Avis à modérer", value: d.pendingReviews, hint: d.pendingReviews ? "À approuver ou refuser" : "Rien à modérer" },
    { id: "signups", icon: UserPlus, label: "Inscriptions bloquées 24 h", value: d.signups24.blocked, hint: `${d.signups24.total} tentative(s) au total` },
  ];
  const flagged = d.referrers.filter((r) => r.suspicious);
  const todo = d.pendingPayments + d.openTickets + d.pendingReviews + flagged.filter((r) => !r.banned && r.exists).length;

  return (
    <div className="mt-4 space-y-4">
      <div className="panel flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="flex min-w-0 items-center gap-3">
          {todo ? <AlertTriangle className="size-5 shrink-0 text-warning" /> : <CheckCircle2 className="size-5 shrink-0 text-success" />}
          <div className="min-w-0">
            <div className="text-sm font-semibold">{todo ? `${todo} élément(s) demandent ton attention` : "Tout est à jour"}</div>
            <div className="text-xs text-muted-foreground">Mise à jour automatique toutes les 30 secondes.</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <button key={c.id} type="button" onClick={() => onNavigate(c.id)} className="panel lift group p-5 text-left">
              <div className="flex items-center justify-between">
                <Icon className={`size-5 ${c.value ? "text-warning" : "text-muted-foreground"}`} />
                <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </div>
              <div className="mt-4 text-3xl font-bold tracking-tight">{c.value}</div>
              <div className="mt-0.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{c.label}</div>
              <div className="mt-1 text-[11px] text-muted-foreground">{c.hint}</div>
            </button>
          );
        })}
      </div>

      <div className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-5 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <ShieldAlert className="size-4 text-warning" /> Anti-abus des parrainages
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Signalé au-delà de {REFERRAL_DAILY_CAP} filleuls en 24 h ou de {REFERRAL_TOTAL_CAP} au total.
            </p>
          </div>
          <span className={`rounded-full border px-2.5 py-1 font-mono text-[11px] ${flagged.length ? "border-warning/40 bg-warning/10 text-warning" : "border-success/35 bg-success/10 text-success"}`}>
            {flagged.length} compte(s) signalé(s)
          </span>
        </div>
        {d.referrers.length === 0 ? (
          <p className="px-5 py-10 text-sm text-muted-foreground">Aucun parrainage enregistré.</p>
        ) : (
          <ul className="divide-y divide-border/60">
            {d.referrers.map((r) => (
              <li key={r.referrerId} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-semibold">{r.name}</span>
                    {r.suspicious && <span className="rounded bg-warning/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-warning">Signalé</span>}
                    {r.banned && <span className="rounded bg-destructive/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-destructive">Suspendu</span>}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {r.total} filleul(s) · pic de {r.peak24h} en 24 h · {r.bonusCredits} crédits gagnés · solde {r.credits} · dernier {formatDistanceToNow(new Date(r.lastAt), { locale: fr, addSuffix: true })}
                  </div>
                </div>
                {r.exists && (
                  <div className="flex shrink-0 flex-wrap justify-end gap-2">
                    <Button variant="surface" size="sm" onClick={() => onOpenUser(r.referrerId)}>Fiche</Button>
                    {!r.isSelf && (
                      <Button
                        variant={r.banned ? "surface" : "destructive"}
                        size="sm"
                        disabled={ban.isPending}
                        onClick={() => ban.mutate({ userId: r.referrerId, banned: !r.banned })}
                      >
                        <Ban className="size-3.5" /> {r.banned ? "Réactiver" : "Suspendre"}
                      </Button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
