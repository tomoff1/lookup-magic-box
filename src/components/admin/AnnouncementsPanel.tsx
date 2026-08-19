import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2, Megaphone, Power, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createAnnouncement,
  deleteAnnouncement,
  listAnnouncements,
  setAnnouncementActive,
} from "@/lib/announcements.functions";
import { DISCORD_URL } from "@/components/site/DiscordPromo";

const VARIANTS = [
  ["discord", "Discord"],
  ["info", "Information"],
  ["success", "Succès"],
  ["warning", "Alerte"],
] as const;

export function AnnouncementsPanel() {
  const queryClient = useQueryClient();
  const listFn = useServerFn(listAnnouncements);
  const createFn = useServerFn(createAnnouncement);
  const toggleFn = useServerFn(setAnnouncementActive);
  const deleteFn = useServerFn(deleteAnnouncement);

  const [title, setTitle] = useState("Nouveau serveur Discord officiel");
  const [message, setMessage] = useState(
    "Notre nouveau serveur Discord est ouvert : annonces, support analystes et nouvelles sources en avant-première.",
  );
  const [ctaLabel, setCtaLabel] = useState("Rejoindre le Discord");
  const [ctaUrl, setCtaUrl] = useState(DISCORD_URL);
  const [variant, setVariant] = useState<(typeof VARIANTS)[number][0]>("discord");

  const q = useQuery({ queryKey: ["admin-announcements"], queryFn: () => listFn({}), retry: false });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["admin-announcements"] });

  const createM = useMutation({
    mutationFn: () =>
      createFn({ data: { title, message, ctaLabel, ctaUrl, variant, exclusive: true } }),
    onSuccess: () => {
      toast.success("Annonce diffusée à tous les visiteurs");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const toggleM = useMutation({
    mutationFn: (v: { id: string; active: boolean }) => toggleFn({ data: v }),
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });
  const deleteM = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="panel border-border/50 p-6">
        <div className="flex items-center gap-2">
          <Megaphone className="size-4 text-primary-glow" />
          <h3 className="text-sm font-bold tracking-tight">Diffuser une annonce</h3>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Affichée instantanément en bandeau à tous les visiteurs du site.
        </p>

        <div className="mt-4 space-y-3">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre" />
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={3}
            placeholder="Message"
            className="w-full rounded-lg border border-border bg-surface/60 px-3 py-2 text-sm outline-none focus:border-primary/60"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} placeholder="Texte du bouton" />
            <Input value={ctaUrl} onChange={(e) => setCtaUrl(e.target.value)} placeholder="https://..." />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {VARIANTS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setVariant(id)}
                className={
                  "rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-wider transition-all " +
                  (variant === id
                    ? "border-primary/50 bg-primary/10 text-primary-glow"
                    : "border-border/50 bg-surface/50 text-muted-foreground hover:text-foreground")
                }
              >
                {label}
              </button>
            ))}
          </div>
          <Button
            variant="hero"
            className="w-full"
            disabled={createM.isPending}
            onClick={() => createM.mutate()}
          >
            {createM.isPending ? <Loader2 className="size-4 animate-spin" /> : <Megaphone className="size-4" />}
            Diffuser maintenant
          </Button>
        </div>
      </div>

      <div className="panel border-border/50 p-6">
        <h3 className="text-sm font-bold tracking-tight">Historique</h3>
        {q.isLoading && <p className="mt-4 text-xs text-muted-foreground">Chargement…</p>}
        <div className="mt-4 space-y-2">
          {(q.data ?? []).map((a) => (
            <div key={a.id} className="rounded-xl border border-border/60 bg-surface/40 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold">{a.title}</span>
                    {a.active && (
                      <span className="rounded-full border border-success/40 bg-success/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-success">
                        En ligne
                      </span>
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{a.message}</p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button
                    variant="surface"
                    size="icon"
                    aria-label={a.active ? "Désactiver" : "Activer"}
                    onClick={() => toggleM.mutate({ id: a.id, active: !a.active })}
                  >
                    <Power className="size-3.5" />
                  </Button>
                  <Button
                    variant="surface"
                    size="icon"
                    aria-label="Supprimer"
                    onClick={() => deleteM.mutate(a.id)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
          {!q.isLoading && (q.data ?? []).length === 0 && (
            <p className="text-xs text-muted-foreground">Aucune annonce pour le moment.</p>
          )}
        </div>
      </div>
    </div>
  );
}
