import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { AtSign, Loader2, Mail, ShieldCheck, User } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Brand } from "@/components/site/SiteHeader";
import { checkLoginBlock, checkSignupGuard, createSignupChallenge, registerLoginAttempt, registerPseudoAccount } from "@/lib/security.functions";
import { finalizeNewSignup } from "@/lib/referral.functions";
import { useServerFn } from "@tanstack/react-start";


export const Route = createFileRoute("/auth")({
  validateSearch: z.object({
    mode: z.enum(["login", "signup"]).optional().default("login"),
    ref: z.string().max(32).optional(),
  }),
  head: () => ({
    meta: [
      { title: "Connexion — LookupDB" },
      {
        name: "description",
        content: "Connectez-vous ou créez un compte LookupDB pour accéder au moteur de recherche OSINT.",
      },
      { property: "og:title", content: "Connexion — LookupDB" },
      { property: "og:description", content: "Accédez à votre espace LookupDB." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

/** Domaine interne : les comptes « pseudo seul » n'ont pas de vraie adresse mail. */
const USERNAME_DOMAIN = "lookupdb.local";

function normalizeUsername(raw: string) {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "");
}

function usernameToEmail(raw: string) {
  return `${normalizeUsername(raw)}@${USERNAME_DOMAIN}`;
}

type Identity = "email" | "username";

function AuthPage() {
  const { mode, ref } = Route.useSearch();
  const navigate = useNavigate();
  const checkBlock = useServerFn(checkLoginBlock);
  const checkSignup = useServerFn(checkSignupGuard);
  const fetchChallenge = useServerFn(createSignupChallenge);
  const registerPseudo = useServerFn(registerPseudoAccount);
  const registerAttempt = useServerFn(registerLoginAttempt);
  const finalizeSignup = useServerFn(finalizeNewSignup);

  const [isSignup, setIsSignup] = useState(mode === "signup");
  const [identity, setIdentity] = useState<Identity>("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [referralCode, setReferralCode] = useState((ref ?? "").trim().toUpperCase());
  const [honeypot, setHoneypot] = useState("");
  const [challenge, setChallenge] = useState<{ a: number; b: number; token: string } | null>(null);
  const [challengeInput, setChallengeInput] = useState("");
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function resetChallenge() {
    setChallengeInput("");
    try {
      const next = await fetchChallenge();
      setChallenge(next);
    } catch {
      setChallenge(null);
    }
  }

  useEffect(() => setIsSignup(mode === "signup"), [mode]);

  useEffect(() => {
    if (isSignup) {
      void resetChallenge();
    }
  }, [isSignup]);

  useEffect(() => {
    if (ref?.trim()) {
      const clean = ref.trim().toUpperCase();
      setReferralCode(clean);
      try { sessionStorage.setItem("lookupdb_ref", clean); } catch { /* ignore */ }
    } else {
      try {
        const saved = sessionStorage.getItem("lookupdb_ref");
        if (saved) setReferralCode(saved);
      } catch { /* ignore */ }
    }
  }, [ref]);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return;
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
        const { data: factors } = await supabase.auth.mfa.listFactors();
        const totp = factors?.totp?.find((f) => f.status === "verified");
        if (totp) {
          setMfaFactorId(totp.id);
          return;
        }
      }
      navigate({ to: "/recherche", replace: true });
    });
  }, [navigate]);

  const usesUsername = identity === "username";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const cleanUsername = normalizeUsername(username);
    if (usesUsername && cleanUsername.length < 3) {
      setError("Pseudo invalide : 3 caractères minimum (lettres, chiffres, . _ -).");
      return;
    }

    const authEmail = usesUsername ? usernameToEmail(cleanUsername) : email.trim();
    setLoading(true);
    try {
      if (isSignup) {
        const parsedAnswer = Number.parseInt(challengeInput.trim(), 10);
        if (!Number.isFinite(parsedAnswer) || !challenge?.token) {
          throw new Error("Réponds à la vérification anti-bot pour continuer.");
        }
        if (usesUsername) {
          const created = await registerPseudo({
            data: {
              username: cleanUsername,
              displayName: username.trim() || cleanUsername,
              password,
              honeypot,
              challengeToken: challenge.token,
              challengeAnswer: parsedAnswer,
            },
          });
          if (!created.ok) {
            void resetChallenge();
            throw new Error(created.message);
          }
          const { error: loginErr } = await supabase.auth.signInWithPassword({
            email: authEmail,
            password,
          });
          if (loginErr) throw loginErr;
          await finalizeSignup({ data: { referralCode } }).catch(() => null);
          try { sessionStorage.removeItem("lookupdb_ref"); } catch { /* ignore */ }
          navigate({ to: "/recherche" });
          return;
        }
        const guard = await checkSignup({
          data: {
            email: authEmail,
            honeypot,
            challengeToken: challenge.token,
            challengeAnswer: parsedAnswer,
          },
        });
        if (!guard.allowed) {
          void resetChallenge();
          throw new Error(guard.message);
        }
        const { error: err } = await supabase.auth.signUp({
          email: authEmail,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: {
              username: normalizeUsername(username) || undefined,
              display_name: username.trim() || authEmail.split("@")[0],
            },
          },
        });
        if (err) throw err;
        const { data: sess } = await supabase.auth.getSession();
        if (sess.session) {
          await finalizeSignup({ data: { referralCode } }).catch(() => null);
          try { sessionStorage.removeItem("lookupdb_ref"); } catch { /* ignore */ }
          navigate({ to: "/recherche" });
        } else {
          void resetChallenge();
          setNotice("Compte créé ! Ouvre ta boîte mail et clique sur le lien de confirmation pour activer ton compte.");
        }
      } else {
        const gate = await checkBlock({ data: { identifier: authEmail } });
        if (gate.blocked) {
          throw new Error(
            `Trop de tentatives échouées. Réessaie dans ${Math.ceil(gate.retryAfterSeconds / 60)} minute(s).`,
          );
        }
        const { error: err } = await supabase.auth.signInWithPassword({
          email: authEmail,
          password,
        });
        const state = await registerAttempt({
          data: { identifier: authEmail, success: !err },
        }).catch(() => null);
        if (err) {
          if (state?.blocked) {
            throw new Error(
              `Trop de tentatives échouées. Compte protégé pendant ${Math.ceil((state.retryAfterSeconds || 900) / 60)} minute(s).`,
            );
          }
          throw new Error(
            state && state.remaining <= 3
              ? `Identifiants invalides. ${state.remaining} tentative(s) restante(s) avant blocage temporaire.`
              : "Identifiants invalides.",
          );
        }
        const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
          const { data: factors } = await supabase.auth.mfa.listFactors();
          const totp = factors?.totp?.find((f) => f.status === "verified");
          if (totp) {
            setMfaFactorId(totp.id);
            return;
          }
        }
        navigate({ to: "/recherche" });
      }

    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyMfa(e: React.FormEvent) {
    e.preventDefault();
    if (!mfaFactorId || mfaCode.length !== 6) return;
    setError(null);
    setLoading(true);
    try {
      const { error: err } = await supabase.auth.mfa.challengeAndVerify({
        factorId: mfaFactorId,
        code: mfaCode,
      });
      if (err) throw new Error("Code 2FA invalide.");
      navigate({ to: "/recherche" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Code 2FA invalide.");
    } finally {
      setLoading(false);
    }
  }

  async function handleForgot() {
    setError(null);
    setNotice(null);
    if (usesUsername) {
      setError("Les comptes créés avec un pseudo seul n'ont pas d'email : contacte-nous sur Discord.");
      return;
    }
    if (!email) {
      setError("Saisis d'abord ton email.");
      return;
    }
    setLoading(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (err) setError(err.message);
    else setNotice("Email de réinitialisation envoyé. Vérifie ta boîte mail.");
  }

  async function handleGoogle() {
    setError(null);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      setError("Connexion Google indisponible pour le moment.");
      return;
    }
    if (result.redirected) return;
    navigate({ to: "/recherche" });
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center px-5 py-14">
      <div className="pointer-events-none absolute inset-0 grid-backdrop" />
      <div className="pointer-events-none absolute left-1/2 top-1/4 h-[420px] w-[420px] -translate-x-1/2 rounded-full bg-primary/20 blur-[130px]" />

      <div className="relative w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Brand />
        </div>

        <div className="panel p-7">
          {mfaFactorId ? (
            <form onSubmit={handleVerifyMfa} className="space-y-4">
              <div className="flex items-center gap-2 text-lg font-bold">
                <ShieldCheck className="size-5 text-primary" /> Double vérification (2FA)
              </div>
              <p className="text-sm text-muted-foreground">
                Entre le code à 6 chiffres affiché dans ton application d'authentification.
              </p>
              <Input
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                inputMode="numeric"
                autoFocus
                className="h-12 text-center font-mono text-xl tracking-[0.4em]"
              />
              {error && (
                <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </p>
              )}
              <Button type="submit" variant="hero" size="lg" className="w-full" disabled={loading || mfaCode.length !== 6}>
                {loading && <Loader2 className="animate-spin" />}
                Valider le code
              </Button>
              <button
                type="button"
                onClick={async () => {
                  await supabase.auth.signOut();
                  setMfaFactorId(null);
                  setMfaCode("");
                }}
                className="w-full text-center text-xs text-muted-foreground hover:text-foreground"
              >
                Annuler et revenir à la connexion
              </button>
            </form>
          ) : (
            <>
          <h1 className="text-2xl font-bold tracking-tight">
            {isSignup ? "Créer un compte" : "Connexion"}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {isSignup
              ? "25 crédits offerts par jour — inscription par pseudo, e-mail ou Google."
              : "Accédez à votre console de recherche."}
          </p>

          {isSignup && referralCode && (
            <div className="mt-4 rounded-lg border border-success/40 bg-success/10 px-3.5 py-2 text-xs text-success">
              Code parrainage actif : <strong className="font-mono">{referralCode}</strong>{" "}
              {usesUsername
                ? "(bonus +10 crédits réservé aux inscriptions par e-mail vérifié ou Google)"
                : "(+10 crédits bonus à l'inscription)"}
            </div>
          )}

          <div className="mt-5 border-l-2 border-primary bg-primary/10 px-4 py-3">
            <p className="text-sm font-semibold text-foreground">5 crédits supplémentaires offerts chaque jour</p>
            <p className="mt-1 text-xs text-muted-foreground">Distribution automatique à 20h (heure de Paris), en plus de vos crédits habituels.</p>
            <p className="mt-1 text-xs text-muted-foreground">Avec Google, aucun mot de passe à retenir.</p>
          </div>

          <Button
            type="button"
            variant="surface"
            className="mt-6 w-full border-[#8E918F] bg-[#131314] font-medium text-[#E3E3E3] hover:bg-[#1b1b1c]"
            size="lg"
            onClick={handleGoogle}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              className="size-[18px]"
              aria-hidden="true"
            >
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            Continuer avec Google
          </Button>

          <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            OU
            <span className="h-px flex-1 bg-border" />
          </div>

          <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface/50 p-1">
            <button
              type="button"
              onClick={() => {
                setIdentity("username");
                setError(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                identity === "username"
                  ? "bg-primary/15 text-primary-glow"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <User className="size-3.5" /> Pseudo
            </button>
            <button
              type="button"
              onClick={() => {
                setIdentity("email");
                setError(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                identity === "email"
                  ? "bg-primary/15 text-primary-glow"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <AtSign className="size-3.5" /> Email
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {(usesUsername || isSignup) && (
              <div className="space-y-2">
                <Label htmlFor="username">Pseudo</Label>
                <Input
                  id="username"
                  value={username}
                  required={usesUsername}
                  maxLength={40}
                  autoComplete="username"
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="analyste_01"
                />
                {usesUsername && (
                  <p className="text-xs text-muted-foreground">
                    Lettres, chiffres, point, tiret et underscore. Aucun email requis — pense à bien
                    retenir ton mot de passe, la récupération par email est impossible.
                  </p>
                )}
              </div>
            )}

            {!usesUsername && (
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  maxLength={255}
                  value={email}
                  autoComplete="email"
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="vous@exemple.com"
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="password">Mot de passe</Label>
              <Input
                id="password"
                type="password"
                required
                minLength={8}
                maxLength={72}
                autoComplete={isSignup ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            {isSignup && (
              <>
                <div className="sr-only" aria-hidden="true">
                  <label htmlFor="website">Site web</label>
                  <input
                    id="website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="antibot">
                    Vérification anti-bot :{" "}
                    {challenge ? `combien font ${challenge.a} + ${challenge.b} ?` : "chargement…"}
                  </Label>
                  <Input
                    id="antibot"
                    inputMode="numeric"
                    required
                    maxLength={3}
                    disabled={!challenge}
                    value={challengeInput}
                    onChange={(e) => setChallengeInput(e.target.value.replace(/\D/g, ""))}
                    placeholder="Résultat"
                  />
                </div>
              </>
            )}

            {error && (
              <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}
            {notice && (
              <p className="flex items-start gap-2 rounded-lg border border-success/40 bg-success/10 px-3 py-2 text-sm text-success">
                <Mail className="mt-0.5 size-4 shrink-0" />
                {notice}
              </p>
            )}

            <Button type="submit" variant="hero" size="lg" className="w-full" disabled={loading}>
              {loading && <Loader2 className="animate-spin" />}
              {isSignup ? "Créer mon compte" : "Se connecter"}
            </Button>
          </form>

          {!isSignup && !usesUsername && (
            <button
              type="button"
              onClick={handleForgot}
              className="mt-4 w-full text-center text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Mot de passe oublié ?
            </button>
          )}
            </>
          )}

          <button
            type="button"
            onClick={() => setIsSignup((v) => !v)}
            className="mt-3 w-full text-center text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            {isSignup ? "Déjà un compte ? Se connecter" : "Pas de compte ? S'inscrire"}
          </button>
        </div>

        <p className="mt-5 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="size-3.5" />
          Usage strictement légal — vous êtes responsable de vos requêtes.
        </p>

        <div className="mt-4 text-center">
          <Link to="/" className="text-xs text-muted-foreground hover:text-foreground">
            ← Retour à l'accueil
          </Link>
        </div>
      </div>
    </div>
  );
}
