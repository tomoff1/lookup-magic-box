import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { LogOut, Menu, Shield } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { OnlineDot, useOnlineCount } from "@/hooks/useOnlineCount";
import brandLogo from "@/assets/lookupdb-logo.png.asset.json";
import { DiscordAnnounceBar, DiscordFloatingButton } from "@/components/site/DiscordPromo";
import { AnnouncementBar } from "@/components/site/AnnouncementBar";

export const DISCORD_URL = "https://discord.gg/kJEa2k2f4A";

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
          className="h-6 w-6 object-contain"
        />
      </span>
      <span className="text-[15px] font-semibold tracking-tight text-foreground">
        Lookup<span className="text-primary">DB</span>
      </span>

    </Link>
  );
}



export function SiteHeader() {
  const [email, setEmail] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [open, setOpen] = useState(false);
  const online = useOnlineCount();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    async function checkUser() {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      setEmail(user?.email ?? null);
      
      if (user) {
        const { data: adminCheck } = await supabase.rpc("has_role", {
          _user_id: user.id,
          _role: "admin",
        });
        setIsAdmin(!!adminCheck);
      } else {
        setIsAdmin(false);
      }
    }

    checkUser();
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setEmail(session?.user.email ?? null);
      if (session?.user) {
        supabase.rpc("has_role", {
          _user_id: session.user.id,
          _role: "admin",
        }).then(({ data }) => setIsAdmin(!!data));
      } else {
        setIsAdmin(false);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const nav = (
    <>
      <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/60 px-3 py-1 text-xs font-medium text-muted-foreground">
        <OnlineDot count={online} />
        <span className="font-mono text-foreground">{online || 1}</span> en ligne
      </span>
      <Link
        to="/tarifs"
        className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        Tarifs
      </Link>

      <Link
        to="/sources"
        className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        Sources
      </Link>
      <a
        href={DISCORD_URL}
        target="_blank"
        rel="noreferrer noopener"
        className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-sm font-medium text-primary-glow transition-colors hover:border-primary/60 hover:bg-primary/15"
      >
        <DiscordIcon className="size-3.5" /> Discord
      </a>
      {email ? (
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
              <Shield className="size-3.5" /> Administration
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
    <DiscordAnnounceBar />
    <header className="sticky top-0 z-50 border-b border-border/70 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Brand />
        <nav className="hidden items-center gap-6 md:flex">{nav}</nav>
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          aria-label="Menu"
          onClick={() => setOpen((v) => !v)}
        >
          <Menu />
        </Button>
      </div>
      {open && (
        <nav className="flex flex-col items-start gap-4 border-t border-border/70 px-5 py-5 md:hidden bg-background">
          {nav}
        </nav>
      )}
    </header>
    <DiscordFloatingButton />
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border/70 bg-surface/20">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1">
          <Brand />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">
            Moteur de recherche OSINT multi-sources. Dossiers consolidés, scorés et traçables.
          </p>
          <a
            href={DISCORD_URL}
            target="_blank"
            rel="noreferrer noopener"
            className="mt-4 inline-flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm font-medium text-primary-glow transition-colors hover:border-primary/60 hover:bg-primary/15"
          >
            <DiscordIcon className="size-4" /> Rejoindre le Discord
          </a>
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-border bg-surface/70 px-3 py-1 font-mono text-[11px] text-muted-foreground">
            <span className="size-1.5 rounded-full bg-success animate-pulse-dot" />
            Tous les systèmes opérationnels
          </div>
        </div>

        <div>
          <div className="section-label">Produit</div>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li>
              <Link to="/recherche" className="text-muted-foreground hover:text-foreground">
                Console de recherche
              </Link>
            </li>
            <li>
              <Link to="/sources" className="text-muted-foreground hover:text-foreground">
                Catalogue de sources
              </Link>
            </li>
            <li>
              <Link to="/tarifs" className="text-muted-foreground hover:text-foreground">
                Tarifs & crédits
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <div className="section-label">Compte</div>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li>
              <Link
                to="/auth"
                search={{ mode: "login" }}
                className="text-muted-foreground hover:text-foreground"
              >
                Connexion
              </Link>
            </li>
            <li>
              <Link
                to="/auth"
                search={{ mode: "signup" }}
                className="text-muted-foreground hover:text-foreground"
              >
                Créer un compte
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <div className="section-label">Cadre d'usage</div>
          <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
            <li>Usage strictement licite</li>
            <li>Requêtes journalisées et attribuées</li>
            <li>Conformité RGPD requise</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-border/70">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-5 py-6 text-xs text-muted-foreground sm:flex-row">
          <p>© {new Date().getFullYear()} LookupDB. Tous droits réservés.</p>
          <p className="font-mono">Résultats issus des API actives · v2.0</p>
        </div>
      </div>
    </footer>
  );
}
