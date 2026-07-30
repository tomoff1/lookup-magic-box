import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Brand } from "@/components/site/SiteHeader";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Nouveau mot de passe — LookupDB" },
      {
        name: "description",
        content: "Définissez un nouveau mot de passe pour votre compte LookupDB.",
      },
      { property: "og:title", content: "Nouveau mot de passe — LookupDB" },
      { property: "og:description", content: "Réinitialisation du mot de passe LookupDB." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [status, setStatus] = useState<"checking" | "ready" | "invalid">("checking");

  // Le lien de récupération arrive sous plusieurs formes selon le client mail :
  // #access_token=..., ?code=... (PKCE) ou ?token_hash=...&type=recovery.
  useEffect(() => {
    let cancelled = false;

    async function establishSession() {
      const url = new URL(window.location.href);
      const hash = new URLSearchParams(url.hash.replace(/^#/, ""));

      const hashError = hash.get("error_description") ?? url.searchParams.get("error_description");

      try {
        const accessToken = hash.get("access_token");
        const refreshToken = hash.get("refresh_token");
        const tokenHash = url.searchParams.get("token_hash") ?? hash.get("token_hash");
        const code = url.searchParams.get("code");

        if (accessToken && refreshToken) {
          const { error: err } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (err) throw err;
        } else if (tokenHash) {
          const { error: err } = await supabase.auth.verifyOtp({
            type: "recovery",
            token_hash: tokenHash,
          });
          if (err) throw err;
        } else if (code) {
          const { error: err } = await supabase.auth.exchangeCodeForSession(code);
          if (err) throw err;
        }

        const { data } = await supabase.auth.getSession();
        if (cancelled) return;

        if (data.session) {
          window.history.replaceState({}, "", "/reset-password");
          setStatus("ready");
        } else {
          setStatus("invalid");
          setError(
            hashError ??
              "Lien expiré ou déjà utilisé. Redemande un email de réinitialisation depuis la page de connexion.",
          );
        }
      } catch (err) {
        if (cancelled) return;
        setStatus("invalid");
        setError(
          err instanceof Error
            ? err.message
            : "Lien invalide — redemande un email de réinitialisation.",
        );
      }
    }

    establishSession();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { error: err } = await supabase.auth.updateUser({ password });
      if (err) throw err;
      setDone(true);
      setTimeout(() => navigate({ to: "/recherche", replace: true }), 1200);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Lien expiré ou invalide — redemande un email de réinitialisation.",
      );
    } finally {
      setLoading(false);
    }
  }


  return (
    <div className="relative flex min-h-screen items-center justify-center px-5 py-14">
      <div className="pointer-events-none absolute inset-0 grid-backdrop" />
      <div className="relative w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Brand />
        </div>
        <div className="panel p-7">
          <h1 className="text-2xl font-bold tracking-tight">Nouveau mot de passe</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Choisis un mot de passe d'au moins 8 caractères.
          </p>

          {status === "checking" && (
            <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Vérification du lien…
            </div>
          )}

          {status === "invalid" && (
            <div className="mt-6 space-y-4">
              <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
              <Link to="/auth" className="block">
                <Button variant="hero" size="lg" className="w-full">
                  Redemander un lien
                </Button>
              </Link>
            </div>
          )}

          {status === "ready" && (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password">Mot de passe</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>

              {error && (
                <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </p>
              )}
              {done && (
                <p className="rounded-lg border border-success/40 bg-success/10 px-3 py-2 text-sm text-success">
                  Mot de passe mis à jour — redirection…
                </p>
              )}

              <Button type="submit" variant="hero" size="lg" className="w-full" disabled={loading}>
                {loading && <Loader2 className="animate-spin" />}
                Enregistrer
              </Button>
            </form>
          )}
        </div>


        <p className="mt-5 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="size-3.5" />
          Lien valable une seule fois.
        </p>
        <div className="mt-4 text-center">
          <Link to="/auth" className="text-xs text-muted-foreground hover:text-foreground">
            ← Retour à la connexion
          </Link>
        </div>
      </div>
    </div>
  );
}
