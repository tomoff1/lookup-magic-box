import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, EyeOff, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { listAdminMemberReviews, moderateMemberReview } from "@/lib/reviews.functions";

export function ReviewsPanel() {
  const queryClient = useQueryClient();
  const listFn = useServerFn(listAdminMemberReviews);
  const moderateFn = useServerFn(moderateMemberReview);
  const [filter, setFilter] = useState<"all" | "pending" | "approved">("all");

  const reviews = useQuery({
    queryKey: ["admin-member-reviews"],
    queryFn: () => listFn(),
  });

  const moderate = useMutation({
    mutationFn: (vars: { id: string; action: "approve" | "hide" | "delete" }) => moderateFn({ data: vars }),
    onSuccess: (_, vars) => {
      const msg =
        vars.action === "approve"
          ? "Avis approuvé et publié."
          : vars.action === "hide"
            ? "Avis masqué du site."
            : "Avis supprimé.";
      toast.success(msg);
      void queryClient.invalidateQueries({ queryKey: ["admin-member-reviews"] });
      void queryClient.invalidateQueries({ queryKey: ["public-member-reviews"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Action impossible"),
  });

  const rows = reviews.data ?? [];
  const pendingCount = rows.filter((r) => !r.is_approved).length;
  const approvedCount = rows.filter((r) => r.is_approved).length;
  const filtered = rows.filter((r) =>
    filter === "pending" ? !r.is_approved : filter === "approved" ? r.is_approved : true,
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Avis des membres</h2>
          <p className="text-xs text-muted-foreground">
            {pendingCount} en attente · {approvedCount} publié{approvedCount > 1 ? "s" : ""} sur l'accueil et Tarifs
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {(["all", "pending", "approved"] as const).map((key) => (
            <Button
              key={key}
              type="button"
              size="sm"
              variant={filter === key ? "hero" : "surface"}
              onClick={() => setFilter(key)}
            >
              {key === "all" ? `Tous (${rows.length})` : key === "pending" ? `En attente (${pendingCount})` : `Publiés (${approvedCount})`}
            </Button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="panel p-8 text-center text-sm text-muted-foreground">
          Aucun avis dans cette catégorie.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((row) => (
            <div key={row.id} className="panel flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-semibold text-foreground">{row.author}</span>
                  <span className="inline-flex items-center gap-0.5 text-warning">
                    {row.rating}/5 <Star className="size-3 fill-warning" />
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                      row.is_approved ? "bg-success/15 text-success" : "bg-warning/15 text-warning"
                    }`}
                  >
                    {row.is_approved ? "Publié" : "En attente"}
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {new Date(row.updated_at).toLocaleDateString("fr-FR")}
                  </span>
                </div>
                <p className="text-sm text-foreground">{row.comment}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {!row.is_approved ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="hero"
                    disabled={moderate.isPending}
                    onClick={() => moderate.mutate({ id: row.id, action: "approve" })}
                  >
                    <CheckCircle2 className="size-3.5" /> Approuver
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="surface"
                    disabled={moderate.isPending}
                    onClick={() => moderate.mutate({ id: row.id, action: "hide" })}
                  >
                    <EyeOff className="size-3.5" /> Masquer
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={moderate.isPending}
                  onClick={() => moderate.mutate({ id: row.id, action: "delete" })}
                  aria-label="Supprimer l'avis"
                >
                  <Trash2 className="size-3.5 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}