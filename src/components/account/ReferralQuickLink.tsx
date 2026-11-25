import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Gift } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getMyReferralInfo } from "@/lib/referral.functions";
import { privateQueryKey } from "@/lib/account-access";

export function ReferralQuickLink({ userId }: { userId: string }) {
  const load = useServerFn(getMyReferralInfo);
  const q = useQuery({ queryKey: privateQueryKey("referrals", userId), queryFn: () => load({}) });
  return <div className="flex flex-col gap-3 border-y border-border py-4 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-3"><Gift className="size-5 text-success" /><div><p className="text-sm font-semibold">Invite un ami · +15 crédits</p><p className="text-xs text-muted-foreground">Ton ami reçoit +10 crédits à son inscription.</p></div></div><Button variant="surface" size="sm" disabled={!q.data?.code} onClick={async () => { if (!q.data?.code) return; try { await navigator.clipboard.writeText(`${window.location.origin}/auth?mode=signup&ref=${encodeURIComponent(q.data.code)}`); toast.success("Lien de parrainage copié"); } catch { toast.error("Copie impossible sur ce navigateur"); } }}><Copy className="size-4" /> Mon lien de parrainage</Button></div>;
}