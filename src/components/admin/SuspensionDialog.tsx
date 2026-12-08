import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { setUserBanned } from "@/lib/admin.functions";

export type SuspensionTarget = { userId: string; name: string; banned: boolean };

export function SuspensionDialog({ target, onClose }: { target: SuspensionTarget; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const id = useId();
  const save = useServerFn(setUserBanned);
  const queries = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => save({ data: { userId: target.userId, banned: target.banned, reason: reason.trim() } }),
    onSuccess: () => {
      for (const key of ["admin", "admin-user", "admin-action-center", "admin-pulse", "admin-analytics", "admin-signups"]) {
        void queries.invalidateQueries({ queryKey: [key] });
      }
      toast.success(target.banned ? "Compte suspendu, motif enregistré." : "Compte réactivé.");
      onClose();
    },
    onError: (error: Error) => toast.error(error.message),
  });
  return (
    <Dialog open onOpenChange={(open) => !open && !mutation.isPending && onClose()}>
      <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{target.banned ? "Bannir un compte" : "Réactiver un compte"}</DialogTitle>
          <DialogDescription>{target.name} · {target.banned ? "Le compte sera bloqué. Le motif reste privé dans l’administration." : "Le compte pourra de nouveau accéder au site. Le dernier motif sera conservé."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => { event.preventDefault(); mutation.mutate(); }} className="space-y-4">
          {target.banned && <div className="space-y-2">
            <label htmlFor={id} className="text-sm font-medium">Motif du bannissement</label>
            <Textarea id={id} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} required disabled={mutation.isPending} placeholder="Explique pourquoi tu bannis ce compte…" className="min-h-28" />
            <p className="text-right text-xs text-muted-foreground">{reason.length}/500</p>
          </div>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="surface" disabled={mutation.isPending} onClick={onClose}>Annuler</Button>
            <Button type="submit" variant={target.banned ? "destructive" : "default"} disabled={mutation.isPending || (target.banned && !reason.trim())}>
              {mutation.isPending ? "Enregistrement…" : target.banned ? "Confirmer le bannissement" : "Confirmer la réactivation"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
