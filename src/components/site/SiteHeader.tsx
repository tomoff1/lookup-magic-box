import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CreditCard, LogOut, Menu, Shield, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { OnlineDot, useOnlineCount } from "@/hooks/useOnlineCount";
import brandLogo from "@/assets/lookupdb-logo.png.asset.json";
import { AnnouncementBar } from "@/components/site/AnnouncementBar";
import { useAccountSession } from "./AccountSessionBoundary";
import { AdminStatus, VerifiedAdminBadge } from "./AdminStatus";
import { ThemeToggle } from "./ThemeToggle";

export const DISCORD_URL = "https://discord.gg/lookupdb";

export function DiscordIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.2.4c1.6.4 2.9 1 4.2 1.8a13.9 13.9 0 0 0-11-.6c-.4.1-.9.3-1.4.6.5-.3 1-.6 1.6-.9.9-.4 1.7-.7 2.6-.9L11 3a19.8 19.8 0 0 0-4.9 1.4C2.6 9.5 1.7 14.5 2.2 19.4A19.9 19.9 0 0 0 8.2 22l1.2-1.7c-1-.4-2-.9-2.9-1.5l.7-.5a14.2 14.2 0 0 0 12 0l.7.5c-.9.6-1.9 1.1-2.9 1.5L18.2 22a19.9 19.9 0 0 0 6-2.6c.6-5.7-1-10.7-3.9-15zM8.9 16c-1.2 0-2.1-1.1-2.1-2.4S7.7 11.2 8.9 11.2s2.2 1.1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4zm6.2 0c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.2 1.1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4z" />
    </svg>
  );
}

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M16 2.5 28 9.2v13.6L16 29.5 4 22.8V9.2z" opacity="0.55" />
      <circle cx="14.5" cy="14.5" r="5.2" />
      <path d="M18.4 18.4 24 24" />
      <path d="M14.5 8.6v2M14.5 18.4v2M8.6 14.5h2M18.4 14.5h2" opacity="0.8" />
    </svg>
  );
}

export function Brand({ className }: { className?: string }) {
  return (
    <Link to="/" className={"group flex items-center gap-2.5 " + (className ?? "")}>
      <span className="relative grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-lg border border-primary/30 bg-card ring-1 ring-primary/10 transition-colors group-hover:border-primary/60">
        <img
          src={brandLogo.url}
          alt="LookupDB"
          width={32}
          height={32}
          className="h-6 w-6 object-contain grayscale"
        />
      </span>
      <span className="font-mono text-[15px] font-semibold text-foreground">
        Lookup<span className="text-primary">DB</span>
      </span>

    </Link>
  );
}



export function SiteHeader() {
  const { user } = useAccountSession();
  const [isAdmin, setIsAdmin] = useState(false);
  const [open, setOpen] = useState(false);
  const online = useOnlineCount();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    let alive = true;
    setIsAdmin(false);
    if (user) void supabase.rpc("has_role", { _user_id: user.id, _role: "admin" })
      .then(({ data }) => { if (alive) setIsAdmin(!!data); });
    return () => { alive = false; };
  }, [user?.id]);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const nav = (
    <>
      <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-surface/60 px-2.5 py-1 text-xs text-muted-foreground">
        <OnlineDot count={online} />
        <span className="font-mono text-foreground">{online}</span> en ligne
      </span>
      <Link
        to="/sources"
        className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        Sources
      </Link>
      <Link
        to="/statut"
        className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        Statut
      </Link>
      <Link
        to="/classement"
        className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        Classement
      </Link>
      <Link
        to="/actualites"
        className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        Actualités
      </Link>
      <Link
        to="/tarifs"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <CreditCard className="size-3.5 text-success" /> Crédits
      </Link>
      <Link to="/verifier" className="text-sm font-medium text-muted-foreground hover:text-foreground">Vérifier mon adresse</Link>
      <Link to="/statistiques" className="text-sm font-medium text-muted-foreground hover:text-foreground">En chiffres</Link>
      <Link to="/guide" className="text-sm font-medium text-muted-foreground hover:text-foreground">Guide</Link>
      <a
        href={DISCORD_URL}
        target="_blank"
        rel="noreferrer noopener"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <DiscordIcon className="size-3.5" /> Discord
      </a>
      {user ? (
        <>
          <Link
            to="/recherche"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Recherche
          </Link>
          <Link
            to="/compte"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Mon compte
          </Link>

          {isAdmin && (
            <Link
              to="/admin"
              className="flex items-center gap-1.5 text-sm font-semibold text-primary-glow transition-colors hover:opacity-80"
            >
              <Shield className="size-3.5" /> Administration <VerifiedAdminBadge />
            </Link>
          )}
          <Button variant="surface" size="sm" onClick={signOut}>
            <LogOut className="size-3.5 mr-1" /> Quitter
          </Button>
        </>
      ) : (
        <>
          <Link to="/auth" search={{ mode: "login" }}>
            <Button variant="ghost" size="sm">
              Connexion
            </Button>
          </Link>
          <Link to="/auth" search={{ mode: "signup" }}>
            <Button variant="hero" size="sm">
              S'inscrire
            </Button>
          </Link>
        </>
      )}
    </>
  );

  return (
    <>
    <AnnouncementBar />
    <header className="sticky top-0 z-50 border-b border-border/70 bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-5 py-3">
        <Brand />
        <nav className="hidden max-w-[72%] flex-wrap items-center justify-end gap-x-4 gap-y-3 xl:flex">{nav}</nav>
        <div className="flex items-center gap-1"><ThemeToggle />
        <Button
          variant="ghost"
          size="icon"
          className="xl:hidden"
          aria-label="Menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </Button>
        </div>
      </div>
      {open && (
        <nav
          onClick={() => setOpen(false)}
          className="flex flex-col items-start gap-4 border-t border-border/70 bg-background/95 px-5 py-5 backdrop-blur-xl xl:hidden"
        >
          {nav}
        </nav>
      )}
    </header>
    <AdminStatus isAdmin={isAdmin} />

    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface/30">
      <div className="border-b border-border">
        <a href={DISCORD_URL} target="_blank" rel="noreferrer noopener" className="group mx-auto flex max-w-6xl flex-col items-center gap-3 px-5 py-6 text-center sm:flex-row sm:justify-between sm:text-left">
          <div className="flex items-center gap-3">
            <span className="inline-flex size-10 items-center justify-center rounded-lg bg-primary/15 text-primary-glow ring-1 ring-primary/30"><DiscordIcon className="size-5" /></span>
            <div>
              <p className="text-sm font-semibold">Rejoins le Discord officiel LookupDB</p>
              <p className="text-xs text-muted-foreground">Annonces, support, crédits offerts et nouveautés en premier.</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition-transform group-hover:scale-105">Rejoindre maintenant ↗</span>
        </a>
      </div>
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-5 py-7 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Brand />
          <span className="font-mono text-[10px] text-muted-foreground">© {new Date().getFullYear()}</span>
        </div>
        <nav aria-label="Liens de pied de page" className="flex flex-wrap items-center gap-5 text-xs text-muted-foreground">
          <Link to="/sources" className="hover:text-foreground">Sources</Link>
          <Link to="/tarifs" className="hover:text-foreground">Tarifs</Link>
          <Link to="/statut" className="hover:text-foreground">Statut</Link>
          <Link to="/classement" className="hover:text-foreground">Classement</Link>
          <Link to="/actualites" className="hover:text-foreground">Actualités</Link>
          <Link to="/verifier" className="hover:text-foreground">Vérifier mon adresse</Link>
          <Link to="/statistiques" className="hover:text-foreground">Statistiques</Link>
          <Link to="/guide" className="hover:text-foreground">Guide</Link>
          <Link to="/application" className="hover:text-foreground">Application</Link>
          <Link to="/faq" className="hover:text-foreground">FAQ</Link>
          <Link to="/conditions" className="hover:text-foreground">Conditions</Link>
          <Link to="/recherche" className="hover:text-foreground">Recherche</Link>
          <a href={DISCORD_URL} target="_blank" rel="noreferrer noopener" className="hover:text-foreground">Discord ↗</a>
          <a href="https://t.me/lookupdb1" target="_blank" rel="noreferrer noopener" className="hover:text-foreground">Telegram ↗</a>
        </nav>
      </div>
    </footer>
  );
}
