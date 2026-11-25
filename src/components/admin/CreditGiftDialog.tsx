import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Gift } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { grantMemberGift, listMemberGifts } from "@/lib/member-tools.functions";
import { giftSchema } from "@/lib/member-tools";
import { privateQueryKey } from "@/lib/account-access";

export function CreditGiftDialog({ recipientId, name, onClose }: { recipientId: string | null; name: string; onClose: () => void }) {
  const [amount, setAmount] = useState("5"), [reason, setReason] = useState(""), [requestId, setRequestId] = useState<string | null>(null);
  const give = useServerFn(grantMemberGift), qc = useQueryClient();
  const mutation = useMutation({ mutationFn: () => { const id = requestId ?? crypto.randomUUID(); setRequestId(id); return give({ data: giftSchema.parse({ requestId: id, recipientId, amount: Number(amount), reason }) }); }, onSuccess: result => { toast.success(result.granted ? "Cadeau de crédits envoyé" : "Ce cadeau a déjà été envoyé"); qc.invalidateQueries({ queryKey: ["admin"] }); qc.invalidateQueries({ queryKey: ["member-gifts"] }); onClose(); }, onError: (e: Error) => toast.error(e.message) });
  return <Dialog open={!!recipientId} onOpenChange={open => { if (!open && !mutation.isPending) onClose(); }}><DialogContent><DialogHeader><DialogTitle className="flex items-center gap-2"><Gift className="size-5" />Offrir des crédits</DialogTitle><DialogDescription>{name}</DialogDescription></DialogHeader><form onSubmit={e => { e.preventDefault(); mutation.mutate(); }} className="space-y-4"><label className="block text-sm">Nombre de crédits<Input className="mt-2" aria-label="Crédits offerts" type="number" min={1} max={10000} required disabled={mutation.isPending || !!requestId} value={amount} onChange={e => setAmount(e.target.value)} /></label><label className="block text-sm">Motif<Input className="mt-2" aria-label="Motif du cadeau" required minLength={3} maxLength={200} disabled={mutation.isPending || !!requestId} value={reason} onChange={e => setReason(e.target.value)} /></label><Button variant="hero" className="w-full" disabled={mutation.isPending || !giftSchema.safeParse({ requestId: requestId ?? "00000000-0000-4000-8000-000000000001", recipientId, amount: Number(amount), reason }).success}><Gift className="size-4" />{mutation.isPending ? "Envoi…" : "Confirmer le cadeau"}</Button></form></DialogContent></Dialog>;
}

export function CreditGiftHistory({ userId }: { userId: string }) {
  const load = useServerFn(listMemberGifts);
  const q = useQuery({ queryKey: privateQueryKey("member-gifts", userId), queryFn: () => load({}) });
  return <section className="mt-6"><h2 className="mb-5 text-lg font-semibold">Journal des cadeaux</h2>{q.isPending && <p>Chargement…</p>}{q.isError && <p className="text-destructive">Journal indisponible.</p>}<div className="divide-y divide-border border-y border-border">{q.data?.length === 0 && <p className="py-10 text-muted-foreground">Aucun cadeau envoyé. Choisis un membre dans Utilisateurs.</p>}{q.data?.map(g => <article key={g.id} className="flex flex-wrap items-center gap-4 py-4"><span className="font-mono text-success">+{g.amount}</span><div className="min-w-0 flex-1"><p className="break-words text-sm">{g.reason}</p><p className="mt-1 text-xs text-muted-foreground">Compte {g.recipient_id.slice(0, 8)}</p></div><time className="text-xs text-muted-foreground">{new Date(g.created_at).toLocaleString("fr-FR")}</time></article>)}</div></section>;
}