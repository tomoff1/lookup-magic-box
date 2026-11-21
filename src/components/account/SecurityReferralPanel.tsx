import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, Gift, Loader2, ShieldCheck, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getMyReferralInfo } from "@/lib/referral.functions";
import { privateQueryKey } from "@/lib/account-access";

export function SecurityReferralPanel({ userId }: { userId: string }) {
  const refFn = useServerFn(getMyReferralInfo);
  const refQ = useQuery({ queryKey: privateQueryKey("referrals", userId), queryFn: () => refFn({}) });

  const [copied, setCopied] = useState(false);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [mfaLoading, setMfaLoading] = useState(true);
  const [enrolling, setEnrolling] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  async function refreshMfa() {
    setMfaLoading(true);
    const { data } = await supabase.auth.mfa.listFactors();
    const verified = data?.totp?.find((f) => f.status === "verified") ?? null;
    setFactorId(verified?.id ?? null);
    setMfaLoading(false);
  }

  useEffect(() => {
    void refreshMfa();
  }, [userId]);

  const origin = typeof window !== "undefined" ? window.location.origin : "https://lookupdb.org";
  const refLink = refQ.data?.code ? `${origin}/auth?mode=signup&ref=${refQ.data.code}` : "";

  function copyLink() {
    if (!refLink) return;
    navigator.clipboard.writeText(refLink);
    setCopied(true);
    toast.success("Lien de parrainage copié");
    setTimeout(() => setCopied(false), 1800);
  }

  async function startEnroll() {
    setBusy(true);
    try {
      const { data: existing } = await supabase.auth.mfa.listFactors();
      for (const f of existing?.totp ?? []) {
        if (f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "LookupDB" });
      if (error || !data) throw error ?? new Error("Activation 2FA impossible.");
      setEnrolling({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur 2FA");
    } finally {
      setBusy(false);
    }
  }

  async function verifyEnroll(e: React.FormEvent) {
    e.preventDefault();
    if (!enrolling || code.trim().length !== 6) return;
    setBusy(true);
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: enrolling.id,
        code: code.trim(),
      });
      if (error) throw error;
      toast.success("Double vérification activée !");
      setEnrolling(null);
      setCode("");
      await refreshMfa();
    } catch {
      toast.error("Code invalide. Réessaie avec les 6 chiffres de ton application.");
    } finally {
      setBusy(false);
    }
  }

  async function disableMfa() {
    if (!factorId) return;
    setBusy(true);
    try {
      const { error } = await supabase.auth.mfa.unenroll({ factorId });
      if (error) throw error;
      toast.success("Double vérification désactivée.");
      await refreshMfa();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Impossible de désactiver la 2FA.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-6 grid gap-6 md:grid-cols-2 animate-fade-in">
      <div className="panel space-y-4 p-5">
        <div className="flex items-center gap-2 text-base font-semibold">
          <Gift className="size-4 text-primary" /> Parrainage
        </div>
        <p className="text-sm text-muted-foreground">
          Partage ton lien personnel : tu gagnes <strong className="text-foreground">+15 crédits</strong> et ton ami reçoit{" "}
          <strong className="text-foreground">+10 crédits</strong> dès son inscription.
        </p>
        <div className="flex gap-2">
          <Input readOnly value={refLink || "Chargement…"} className="font-mono text-xs" />
          <Button type="button" variant="hero" size="sm" onClick={copyLink} disabled={!refLink}>
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="rounded-lg border border-border/60 bg-surface/50 p-3">
            <div className="font-mono text-2xl font-bold">{refQ.data?.count ?? 0}</div>
            <div className="text-xs text-muted-foreground">Amis parrainés</div>
          </div>
          <div className="rounded-lg border border-border/60 bg-surface/50 p-3">
            <div className="font-mono text-2xl font-bold text-primary">+{refQ.data?.totalEarned ?? 0}</div>
            <div className="text-xs text-muted-foreground">Crédits gagnés</div>
          </div>
        </div>
      </div>

      <div className="panel space-y-4 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-base font-semibold">
            <ShieldCheck className="size-4 text-primary" /> Double vérification (2FA)
          </div>
          {!mfaLoading && (
            <span className={`rounded-full px-2.5 py-0.5 font-mono text-xs ${factorId ? "bg-success/15 text-success" : "bg-surface-2 text-muted-foreground"}`}>
              {factorId ? "Active" : "Inactive"}
            </span>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          Protège ton compte avec un code à 6 chiffres généré par Google Authenticator, Authy ou Apple Mots de passe.
        </p>

        {mfaLoading ? (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Vérification…
          </div>
        ) : factorId ? (
          <Button type="button" variant="surface" disabled={busy} onClick={disableMfa}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <ShieldOff className="size-4" />}
            Désactiver la 2FA
          </Button>
        ) : enrolling ? (
          <form onSubmit={verifyEnroll} className="space-y-3">
            <div className="flex flex-col items-center gap-2 rounded-lg border border-border/60 bg-background p-3">
              <img src={enrolling.qr} alt="QR Code 2FA" className="size-40 rounded bg-white p-1.5" />
              <div className="font-mono text-[11px] text-muted-foreground break-all text-center">
                Clé manuelle : {enrolling.secret}
              </div>
            </div>
            <div className="flex gap-2">
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="Code à 6 chiffres"
                inputMode="numeric"
                className="font-mono text-center tracking-widest"
              />
              <Button type="submit" variant="hero" disabled={busy || code.length !== 6}>
                {busy ? <Loader2 className="size-4 animate-spin" /> : "Valider"}
              </Button>
            </div>
          </form>
        ) : (
          <Button type="button" variant="hero" disabled={busy} onClick={startEnroll}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
            Activer la 2FA
          </Button>
        )}
      </div>
    </section>
  );
}