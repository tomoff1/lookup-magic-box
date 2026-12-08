import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Ban, Coins, Crown, Loader2, ShieldCheck, User as UserIcon } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import { getUserDetail } from "@/lib/admin-v3.functions";
import { setUserCredits, setUserRole, updateUserPlan } from "@/lib/admin.functions";

import { SuspensionDialog } from "./SuspensionDialog";

const PLANS = ["decouverte", "starter", "pro", "illimite"] as const;

export function UserDetailDialog({ userId, onClose }: { userId: string | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const detailFn = useServerFn(getUserDetail);
  const [suspensionOpen, setSuspensionOpen] = useState(false);
  const creditsFn = useServerFn(setUserCredits);
  const roleFn = useServerFn(setUserRole);
  const planFn = useServerFn(updateUserPlan);
  const [credit, setCredit] = useState("");

  const q = useQuery({
    queryKey: ["admin-user", userId],
    queryFn: () => detailFn({ data: { userId: userId! } }),
    enabled: !!userId,
    retry: false,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-user", userId] });
    queryClient.invalidateQueries({ queryKey: ["admin"] });
    queryClient.invalidateQueries({ queryKey: ["admin-pulse"] });
  };

  const act = useMutation({
    mutationFn: async (a: { kind: "credits" | "role" | "plan" | "limit"; value: unknown }) => {
      if (!userId) return;
      if (a.kind === "credits") return creditsFn({ data: { userId, credits: a.value as number } });
      if (a.kind === "role") return roleFn({ data: { userId, role: "admin", grant: a.value as boolean } });
      if (a.kind === "plan") return planFn({ data: { userId, plan: a.value as never } });
      return planFn({ data: { userId, dailyLimit: a.value as number } });
    },
    onSuccess: () => {
      toast.success("Compte mis à jour");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const d = q.data;
  const p = d?.profile;

  return (
    <Dialog open={!!userId} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto border-border/60 bg-surface/95 backdrop-blur">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <UserIcon className="size-4 text-primary-glow" /> Fiche analyste
          </DialogTitle>
        </DialogHeader>

        {q.isLoading && (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Chargement…
          </div>
        )}
        {q.isError && <p className="py-10 text-center text-sm text-destructive">Compte introuvable.</p>}

        {d && p && (
          <div className="space-y-5">
            <div className="panel border-border/50 p-4">
              <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
                {p.display_name || p.username || "Analyste"}
                {d.roles.includes("admin") && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase text-primary-glow">
                    <Crown className="size-3" /> admin
                  </span>
                )}
                {p.banned && (
                  <span className="rounded-full border border-destructive/40 bg-destructive/10 px-2 py-0.5 text-[10px] font-bold uppercase text-destructive">
                    suspendu
                  </span>
                )}
              </div>
              <div className="mt-1 font-mono text-[11px] text-muted-foreground">{p.email ?? "— sans email —"}</div>
              <div className="mt-1 font-mono text-[10px] text-muted-foreground/60">
                inscrit {formatDistanceToNow(new Date(p.created_at), { addSuffix: true, locale: fr })}
              </div>
            </div>

            {d.suspension && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">
                <p className="font-semibold">{p.banned ? "Motif du bannissement" : "Dernier motif de bannissement"}</p>
                <p className="mt-2 whitespace-pre-wrap break-words">{d.suspension.reason}</p>
                <p className="mt-2 text-xs text-muted-foreground">Suspendu le {new Date(d.suspension.suspended_at).toLocaleString("fr-FR")}{d.suspension.lifted_at && ` · Réactivé le ${new Date(d.suspension.lifted_at).toLocaleString("fr-FR")}`}</p>
              </div>
            )}
            {p.banned && !d.suspension && <p className="text-xs text-muted-foreground">Aucun motif enregistré pour cette ancienne suspension.</p>}
            {suspensionOpen && <SuspensionDialog target={{ userId: p.id, name: p.display_name || p.username || "ce compte", banned: !p.banned }} onClose={() => setSuspensionOpen(false)} />}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["Recherches", d.totalSearches],
                ["7 jours", d.last7],
                ["Aujourd'hui", `${d.usedToday}/${p.daily_limit}`],
                ["Dossiers", d.dossiers],
              ].map(([l, v]) => (
                <div key={String(l)} className="rounded-lg border border-border/50 bg-surface/50 p-3 text-center">
                  <div className="text-lg font-bold">{v as string}</div>
                  <div className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground/80">
                    {l as string}
                  </div>
                </div>
              ))}
            </div>

            <div className="panel border-border/50 p-4">
              <div className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <Coins className="size-3.5 text-primary-glow" /> Actions rapides · {p.credits} crédits
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {[10, 50, 100].map((n) => (
                  <Button
                    key={n}
                    size="sm"
                    variant="surface"
                    disabled={act.isPending}
                    onClick={() => act.mutate({ kind: "credits", value: (p.credits ?? 0) + n })}
                  >
                    +{n}
                  </Button>
                ))}
                <Input
                  value={credit}
                  onChange={(e) => setCredit(e.target.value.replace(/\D/g, ""))}
                  placeholder="fixer"
                  className="h-9 w-24 border-border/50 bg-surface/50 text-center font-mono text-xs"
                />
                <Button
                  size="sm"
                  variant="surface"
                  disabled={act.isPending || !credit}
                  onClick={() => act.mutate({ kind: "credits", value: Number(credit) })}
                >
                  Appliquer
                </Button>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {PLANS.map((pl) => (
                  <button
                    key={pl}
                    type="button"
                    disabled={act.isPending}
                    onClick={() => act.mutate({ kind: "plan", value: pl })}
                    className={
                      "rounded-full border px-3 py-1 text-[11px] font-semibold capitalize transition-colors " +
                      (p.plan === pl
                        ? "border-primary/50 bg-primary/10 text-primary-glow"
                        : "border-border/50 bg-surface/50 text-muted-foreground hover:text-foreground")
                    }
                  >
                    {pl}
                  </button>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant={p.banned ? "surface" : "destructive"}
                  disabled={act.isPending}
                  onClick={() => setSuspensionOpen(true)}
                >
                  <Ban className="mr-1.5 size-3.5" /> {p.banned ? "Réactiver" : "Suspendre"}
                </Button>
                <Button
                  size="sm"
                  variant="surface"
                  disabled={act.isPending}
                  onClick={() => act.mutate({ kind: "role", value: !d.roles.includes("admin") })}
                >
                  <ShieldCheck className="mr-1.5 size-3.5" />
                  {d.roles.includes("admin") ? "Retirer admin" : "Passer admin"}
                </Button>
              </div>
            </div>

            <div className="panel border-border/50 p-4">
              <div className="mb-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Modules utilisés
              </div>
              <div className="flex flex-wrap gap-2">
                {d.topTypes.map((t) => (
                  <span
                    key={t.type}
                    className="rounded-full border border-border/50 bg-surface/50 px-3 py-1 text-[11px] font-semibold capitalize"
                  >
                    {t.type} · <span className="text-primary-glow">{t.count}</span>
                  </span>
                ))}
                {d.topTypes.length === 0 && <p className="text-xs text-muted-foreground">Aucune recherche.</p>}
              </div>
            </div>

            <div className="panel border-border/50 p-4">
              <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Dernières recherches
              </div>
              <div className="divide-y divide-border/40">
                {d.recent.map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                    <span className="truncate font-mono text-primary-glow">{r.query}</span>
                    <span className="shrink-0 text-muted-foreground">
                      {r.type} · {r.results} rés. ·{" "}
                      {formatDistanceToNow(new Date(r.at), { addSuffix: true, locale: fr })}
                    </span>
                  </div>
                ))}
                {d.recent.length === 0 && <p className="py-2 text-xs text-muted-foreground">Aucune activité.</p>}
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
