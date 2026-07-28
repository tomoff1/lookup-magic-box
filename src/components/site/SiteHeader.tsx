import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Eye, LogOut, Menu } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";

export function Brand({ className }: { className?: string }) {
  return (
    <Link to="/" className={"flex items-center gap-2.5 " + (className ?? "")}>
      <span className="relative grid size-9 place-items-center rounded-lg bg-primary/15 ring-1 ring-primary/40">
        <Eye className="size-4.5 text-primary-glow" />
      </span>
      <span className="text-lg font-bold tracking-tight">
        LOOKUP<span className="text-brand-gradient">DB</span>
      </span>
    </Link>
  );
}

export function SiteHeader() {
  const [email, setEmail] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setEmail(session?.user.email ?? null);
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
      {email ? (
        <>
          <Link
            to="/recherche"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Recherche
          </Link>
          <Button variant="surface" size="sm" onClick={signOut}>
            <LogOut /> Quitter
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
        <nav className="flex flex-col items-start gap-4 border-t border-border/70 px-5 py-5 md:hidden">
          {nav}
        </nav>
      )}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border/70 py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 text-sm text-muted-foreground sm:flex-row">
        <Brand />
        <p>© {new Date().getFullYear()} LookupDB — usage légal et conformité RGPD requis.</p>
      </div>
    </footer>
  );
}
