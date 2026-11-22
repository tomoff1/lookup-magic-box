import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Award, CheckCircle2, Flame, Gift, Loader2, Lock, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { claimDailyStreak } from "@/lib/account.functions";
import { getStreakReward, getUserBadges, getUserLevel, STREAK_MILESTONES } from "@/lib/loyalty";

export interface LoyaltyData {
  favoriteModules: string[];
  currentStreak: number;
  bestStreak: number;
  lastCheckinDay: string | null;
  totalStreakBonus: number;
  claimedToday: boolean;
  allTimeSearches: number;
  allTimeHits: number;
  dossiersCount: number;
  referralsCount: number;
}

export function LoyaltyPanel({ data }: { data: LoyaltyData }) {
  const queryClient = useQueryClient();
  const claimFn = useServerFn(claimDailyStreak);
  const level = getUserLevel(data.allTimeSearches);
  const badges = getUserBadges({
    totalSearches: data.allTimeSearches,
    hitsCount: data.allTimeHits,
    dossiersCount: data.dossiersCount,
    bestStreak: data.bestStreak,
    referralsCount: data.referralsCount,
  });
  const unlockedCount = badges.filter((b) => b.unlocked).length;
  const nextDay = data.claimedToday ? data.currentStreak + 1 : Math.max(1, data.currentStreak + 1);
  const todayReward = getStreakReward(data.currentStreak > 0 ? data.currentStreak + 1 : 1);

  const claim = useMutation({
    mutationFn: () => claimFn({}),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["loyalty"] });
      queryClient.invalidateQueries({ queryKey: ["account"] });
      if (res.alreadyClaimed) {
        toast.info("Bonus du jour déjà réclamé.");
      } else {
        toast.success(`+${res.bonusAwarded} crédit${res.bonusAwarded > 1 ? "s" : ""} ajouté${res.bonusAwarded > 1 ? "s" : ""} ! Série : ${res.currentStreak} jour(s).`);
      }
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Réclamation impossible."),
  });

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Daily Streak Card */}
        <div className="panel flex flex-col justify-between p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Flame className="size-4 text-warning" /> Bonus de connexion quotidienne
              </h2>
              <span className="rounded-full border border-warning/40 bg-warning/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-warning">
                {data.currentStreak} jour{data.currentStreak > 1 ? "s" : ""}
              </span>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Connecte-toi chaque jour pour gagner des crédits gratuits en plus de ton quota. Record :{" "}
              <strong className="font-mono text-foreground">{data.bestStreak} j</strong> · Total gagné :{" "}
              <strong className="font-mono text-primary-glow">+{data.totalStreakBonus} crédits</strong>.
            </p>

            <div className="mt-4 grid grid-cols-5 gap-1.5">
              {STREAK_MILESTONES.map((m) => {
                const reached = data.currentStreak >= m.day;
                return (
                  <div
                    key={m.day}
                    className={`rounded-lg border px-2 py-2 text-center ${
                      reached
                        ? "border-success/50 bg-success/10 text-success"
                        : "border-border/70 bg-surface/50 text-muted-foreground"
                    }`}
                  >
                    <div className="font-mono text-[10px]">{m.label}</div>
                    <div className="mt-0.5 font-mono text-xs font-bold">+{m.credits}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5">
            {data.claimedToday ? (
              <Button variant="surface" className="w-full" disabled>
                <CheckCircle2 className="size-4 text-success" /> Bonus réclamé aujourd'hui · Reviens demain (Jour {nextDay})
              </Button>
            ) : (
              <Button variant="hero" className="w-full" disabled={claim.isPending} onClick={() => claim.mutate()}>
                {claim.isPending ? <Loader2 className="size-4 animate-spin" /> : <Gift className="size-4" />}
                Réclamer mon bonus du jour (+{todayReward} crédit{todayReward > 1 ? "s" : ""})
              </Button>
            )}
          </div>
        </div>

        {/* Level Progression Card */}
        <div className="panel flex flex-col justify-between p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Award className="size-4 text-primary-glow" /> Niveau d'analyste
              </h2>
              <span className="rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-primary-glow">
                Niv. {level.tier} · {level.name}
              </span>
            </div>

            <div className="mt-4 flex items-baseline justify-between">
              <span className="font-mono text-3xl font-bold">{data.allTimeSearches}</span>
              <span className="text-xs text-muted-foreground">
                {level.nextMin
                  ? `Encore ${level.remaining} recherche${level.remaining > 1 ? "s" : ""} pour le niveau suivant`
                  : "Niveau maximum atteint"}
              </span>
            </div>

            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${level.progressPct}%` }}
              />
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between rounded-lg border border-border/60 bg-surface/40 px-3.5 py-2.5 text-xs">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Sparkles className="size-3.5 text-primary-glow" /> Badges débloqués
            </span>
            <span className="font-mono font-semibold text-foreground">
              {unlockedCount} / {badges.length}
            </span>
          </div>
        </div>
      </div>

      {/* Badges Grid */}
      <div className="panel p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Badges & accomplissements</h2>
          <span className="font-mono text-xs text-muted-foreground">
            {unlockedCount}/{badges.length} débloqués
          </span>
        </div>
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {badges.map((b) => (
            <div
              key={b.id}
              className={`rounded-xl border p-3 transition-colors ${
                b.unlocked
                  ? "border-primary/40 bg-primary/5"
                  : "border-border/60 bg-surface/40 opacity-75"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                {b.unlocked ? (
                  <CheckCircle2 className="size-4 shrink-0 text-success" />
                ) : (
                  <Lock className="size-3.5 shrink-0 text-muted-foreground" />
                )}
                <span className="font-mono text-[10px] text-muted-foreground">{b.progress}</span>
              </div>
              <div className="mt-2 text-xs font-semibold">{b.label}</div>
              <div className="mt-0.5 text-[11px] text-muted-foreground">{b.description}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}