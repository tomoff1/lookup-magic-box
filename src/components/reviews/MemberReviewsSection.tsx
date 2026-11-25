import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Clock, MessageSquarePlus, ShieldCheck, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAccountSession } from "@/components/site/AccountSessionBoundary";
import { privateQueryKey } from "@/lib/account-access";
import {
  deleteMyMemberReview,
  getMyMemberReview,
  getPublicMemberReviews,
  saveMyMemberReview,
} from "@/lib/reviews.functions";
import { reviewInputSchema } from "@/lib/reviews";

function StarRow({ rating, size = "size-3.5" }: { rating: number; size?: string }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} sur 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${size} ${n <= rating ? "fill-warning text-warning" : "text-border"}`}
        />
      ))}
    </span>
  );
}

export function MemberReviewsSection({ limit = 6 }: { limit?: number }) {
  const { user } = useAccountSession();
  const queryClient = useQueryClient();
  const fetchPublic = useServerFn(getPublicMemberReviews);
  const fetchMine = useServerFn(getMyMemberReview);
  const saveFn = useServerFn(saveMyMemberReview);
  const deleteFn = useServerFn(deleteMyMemberReview);

  const [openForm, setOpenForm] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  const publicReviews = useQuery({
    queryKey: ["public-member-reviews", limit],
    queryFn: () => fetchPublic({ data: { limit } }),
  });

  const myReview = useQuery({
    queryKey: privateQueryKey("my-member-review", user?.id ?? ""),
    queryFn: () => fetchMine(),
    enabled: !!user,
  });

  useEffect(() => {
    if (myReview.data) {
      setRating(myReview.data.rating);
      setComment(myReview.data.comment);
    }
  }, [myReview.data]);

  const saveMutation = useMutation({
    mutationFn: () => saveFn({ data: reviewInputSchema.parse({ rating, comment }) }),
    onSuccess: () => {
      toast.success("Avis envoyé ! Il sera affiché après validation.");
      setOpenForm(false);
      void queryClient.invalidateQueries({ queryKey: privateQueryKey("my-member-review", user?.id ?? "") });
      void queryClient.invalidateQueries({ queryKey: ["public-member-reviews"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Enregistrement impossible"),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteFn(),
    onSuccess: () => {
      toast.success("Votre avis a été supprimé.");
      setComment("");
      setRating(5);
      setOpenForm(false);
      void queryClient.invalidateQueries({ queryKey: privateQueryKey("my-member-review", user?.id ?? "") });
      void queryClient.invalidateQueries({ queryKey: ["public-member-reviews"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Suppression impossible"),
  });

  const data = publicReviews.data;
  const items = data?.items ?? [];
  const trimmedLen = comment.trim().length;

  return (
    <section className="mx-auto max-w-6xl px-5 py-14" aria-labelledby="member-reviews-title">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-success">Retours vérifiés</p>
          <h2 id="member-reviews-title" className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            Avis des membres
          </h2>
          {data && data.count > 0 && (
            <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
              <StarRow rating={Math.round(data.average)} />
              <span className="font-mono font-semibold text-foreground">{data.average.toFixed(1)}/5</span>
              <span>sur {data.count} avis validé{data.count > 1 ? "s" : ""}</span>
            </div>
          )}
        </div>

        {user ? (
          <Button type="button" variant="surface" size="sm" onClick={() => setOpenForm((v) => !v)}>
            <MessageSquarePlus className="size-4" />
            {myReview.data ? "Modifier mon avis" : "Laisser un avis"}
          </Button>
        ) : (
          <Button asChild variant="surface" size="sm">
            <Link to="/auth" search={{ mode: "login" }}>
              <MessageSquarePlus className="size-4" /> Se connecter pour laisser un avis
            </Link>
          </Button>
        )}
      </div>

      {user && myReview.data && !openForm && (
        <div className="panel mt-5 flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
          <div className="flex items-center gap-2">
            {myReview.data.is_approved ? (
              <CheckCircle2 className="size-4 text-success" />
            ) : (
              <Clock className="size-4 text-warning" />
            )}
            <span className="text-muted-foreground">
              Votre avis ({myReview.data.rating}/5) :{" "}
              <strong className="text-foreground">
                {myReview.data.is_approved ? "Publié" : "En attente de validation"}
              </strong>
            </span>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={() => setOpenForm(true)}>
            Modifier
          </Button>
        </div>
      )}

      {user && openForm && (
        <form
          className="panel mt-6 space-y-4 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            const check = reviewInputSchema.safeParse({ rating, comment });
            if (!check.success) {
              toast.error(check.error.issues[0]?.message ?? "Avis invalide");
              return;
            }
            saveMutation.mutate();
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold">Partagez votre expérience LookupDB</span>
            <div className="flex items-center gap-1" role="radiogroup" aria-label="Note sur 5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  aria-label={`${n} étoile${n > 1 ? "s" : ""}`}
                  className="rounded p-1 transition-transform hover:scale-110"
                >
                  <Star className={`size-5 ${n <= rating ? "fill-warning text-warning" : "text-muted-foreground"}`} />
                </button>
              ))}
            </div>
          </div>
          <Textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Dites en quelques mots ce que vous pensez des recherches, du bot Telegram ou des packs..."
            maxLength={400}
            rows={3}
          />
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
            <span>{trimmedLen}/400 caractères (min. 10) · Validé avant affichage public</span>
            <div className="flex items-center gap-2">
              {myReview.data && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate()}
                >
                  <Trash2 className="size-3.5" /> Supprimer
                </Button>
              )}
              <Button type="button" variant="ghost" size="sm" onClick={() => setOpenForm(false)}>
                Annuler
              </Button>
              <Button type="submit" variant="hero" size="sm" disabled={saveMutation.isPending || trimmedLen < 10}>
                {saveMutation.isPending ? "Envoi..." : "Envoyer mon avis"}
              </Button>
            </div>
          </div>
        </form>
      )}

      {items.length > 0 ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((review) => (
            <article key={review.id} className="panel flex flex-col justify-between p-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <StarRow rating={review.rating} />
                  {review.verified_buyer && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-success/35 bg-success/10 px-2 py-0.5 font-mono text-[10px] text-success">
                      <ShieldCheck className="size-3" /> Membre Pack
                    </span>
                  )}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-foreground">« {review.comment} »</p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 font-mono text-[11px] text-muted-foreground">
                <span className="truncate text-foreground">{review.author}</span>
                <span>{new Date(review.created_at).toLocaleDateString("fr-FR")}</span>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="panel mt-8 p-6 text-center text-sm text-muted-foreground">
          Aucun avis publié pour le moment. Les retours des membres connectés apparaissent ici après validation.
        </div>
      )}
    </section>
  );
}