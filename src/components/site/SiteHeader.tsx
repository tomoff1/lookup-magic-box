import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Activity, ArrowRight, BarChart3, BookOpen, ChevronDown, CreditCard, Database, KeyRound, LogOut,
  type LucideIcon, MailCheck, Menu, Newspaper, Search, Shield, Trophy, UserRound, X,
} from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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



const PRIMARY_LINKS = [
  { to: "/sources", label: "Sources", hint: "Bases interrogées", icon: Database },
  { to: "/statut", label: "Statut", hint: "Modules en direct", icon: Activity },
  { to: "/tarifs", label: "Crédits", hint: "Packs et tarifs", icon: CreditCard },
  { to: "/classement", label: "Classement", hint: "Top de la semaine", icon: Trophy },
] as const;

const MORE_LINKS = [
  { to: "/actualites", label: "Actualités", hint: "Annonces du site", icon: Newspaper },
  { to: "/verifier", label: "Vérifier mon adresse", hint: "Contrôle gratuit", icon: MailCheck },
  { to: "/statistiques", label: "En chiffres", hint: "Statistiques publiques", icon: BarChart3 },
  { to: "/guide", label: "Guide", hint: "Bien démarrer", icon: BookOpen },
  { to: "/docs", label: "API", hint: "Documentation et clé", icon: KeyRound },
] as const;

const desktopLink =
  "rounded-md px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface hover:text-foreground";
const desktopLinkActive = { className: "bg-surface text-foreground" };
const mobileTile =
  "flex min-w-0 items-center gap-3 rounded-xl border border-border/70 bg-card/70 px-3 py-3 text-left transition-colors hover:border-primary/40 hover:bg-surface";
const mobileTileActive = { className: "border-primary/60 bg-surface-2" };

function TileBody({ icon: Icon, label, hint }: { icon: LucideIcon; label: string; hint: string }) {
  return (
    <>
      <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border/70 bg-surface text-primary-glow">
        <Icon className="size-4" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-foreground">{label}</span>
        <span className="block truncate text-[11px] text-muted-foreground">{hint}</span>
      </span>
    </>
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

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [open]);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const onlinePill = (
    <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-border/70 bg-surface/60 px-2.5 py-1 text-xs text-muted-foreground">
      <OnlineDot count={online} />
      <span className="font-mono text-foreground">{online}</span> en ligne
    </span>
  );

  return (
    <>
    <AnnouncementBar />
    {open && (
      <div
        aria-hidden="true"
        onClick={() => setOpen(false)}
        className="fixed inset-0 z-[45] bg-background/80 backdrop-blur-sm xl:hidden"
      />
    )}
    <header className="sticky top-0 z-50 border-b border-border/70 bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-5 py-3">
        <Brand />
        <nav aria-label="Navigation principale" className="hidden items-center gap-1 xl:flex">
          {user && (
            <Link to="/recherche" className={desktopLink} activeProps={desktopLinkActive}>
              Recherche
            </Link>
          )}
          {PRIMARY_LINKS.map((item) => (
            <Link key={item.to} to={item.to} className={desktopLink} activeProps={desktopLinkActive}>
              {item.label}
            </Link>
          ))}
          <DropdownMenu>
            <DropdownMenuTrigger className={desktopLink + " inline-flex items-center gap-1 outline-hidden"}>
              Plus <ChevronDown className="size-3.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              {MORE_LINKS.map((item) => (
                <DropdownMenuItem key={item.to} asChild>
                  <Link to={item.to} className="flex cursor-pointer items-center gap-2.5">
                    <item.icon className="size-4 text-muted-foreground" />
                    <span>{item.label}</span>
                  </Link>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <a href={DISCORD_URL} target="_blank" rel="noreferrer noopener" className="flex cursor-pointer items-center gap-2.5">
                  <DiscordIcon className="size-4 text-muted-foreground" /> Discord officiel
                </a>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>
        <div className="flex items-center gap-1.5">
          <div className="hidden items-center gap-2 xl:flex">
            {onlinePill}
            {user ? (
              <>
                {isAdmin && (
                  <Link to="/admin" className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-semibold text-primary-glow transition-colors hover:bg-surface">
                    <Shield className="size-3.5" /> Administration <VerifiedAdminBadge />
                  </Link>
                )}
                <Link to="/compte">
                  <Button variant="surface" size="sm"><UserRound className="size-3.5" /> Mon compte</Button>
                </Link>
                <Button variant="ghost" size="sm" onClick={signOut}>
                  <LogOut className="size-3.5" /> Quitter
                </Button>
              </>
            ) : (
              <>
                <Link to="/auth" search={{ mode: "login" }}>
                  <Button variant="ghost" size="sm">Connexion</Button>
                </Link>
                <Link to="/auth" search={{ mode: "signup" }}>
                  <Button variant="hero" size="sm">S'inscrire</Button>
                </Link>
              </>
            )}
          </div>
          <ThemeToggle />
          <Button
            variant="ghost"
            size="icon"
            className="xl:hidden"
            aria-label={open ? "Fermer le menu" : "Menu"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>
        </div>
      </div>
      {open && (
        <nav
          aria-label="Menu"
          onClick={() => setOpen(false)}
          className="max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-t border-border/70 bg-background px-4 pb-8 pt-4 xl:hidden"
        >
          <div className="mx-auto max-w-xl space-y-5">
            <div className="flex items-center justify-between gap-3">
              {onlinePill}
              {isAdmin && <VerifiedAdminBadge />}
            </div>

            {user ? (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/recherche"
                  className="col-span-2 flex items-center justify-between gap-3 rounded-xl bg-primary px-4 py-3.5 text-primary-foreground"
                >
                  <span className="flex items-center gap-3">
                    <Search className="size-5" />
                    <span>
                      <span className="block text-sm font-semibold">Lancer une recherche</span>
                      <span className="block text-[11px] opacity-70">Ouvrir la console</span>
                    </span>
                  </span>
                  <ArrowRight className="size-4" />
                </Link>
                <Link to="/compte" className={mobileTile} activeProps={mobileTileActive}>
                  <TileBody icon={UserRound} label="Mon compte" hint="Profil et crédits" />
                </Link>
                {isAdmin ? (
                  <Link to="/admin" className={mobileTile} activeProps={mobileTileActive}>
                    <TileBody icon={Shield} label="Administration" hint="Console admin" />
                  </Link>
                ) : (
                  <Link to="/tarifs" className={mobileTile} activeProps={mobileTileActive}>
                    <TileBody icon={CreditCard} label="Recharger" hint="Packs de crédits" />
                  </Link>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link to="/auth" search={{ mode: "signup" }} className="col-span-2">
                  <Button variant="hero" size="lg" className="w-full">Créer un compte</Button>
                </Link>
                <Link to="/auth" search={{ mode: "login" }} className="col-span-2">
                  <Button variant="surface" size="lg" className="w-full">Connexion</Button>
                </Link>
              </div>
            )}

            <div>
              <p className="section-label mb-2">Explorer</p>
              <div className="grid grid-cols-2 gap-2">
                {PRIMARY_LINKS.map((item) => (
                  <Link key={item.to} to={item.to} className={mobileTile} activeProps={mobileTileActive}>
                    <TileBody icon={item.icon} label={item.label} hint={item.hint} />
                  </Link>
                ))}
              </div>
            </div>

            <div>
              <p className="section-label mb-2">Infos et outils</p>
              <div className="grid grid-cols-2 gap-2">
                {MORE_LINKS.map((item) => (
                  <Link key={item.to} to={item.to} className={mobileTile} activeProps={mobileTileActive}>
                    <TileBody icon={item.icon} label={item.label} hint={item.hint} />
                  </Link>
                ))}
              </div>
            </div>

            <a
              href={DISCORD_URL}
              target="_blank"
              rel="noreferrer noopener"
              className="flex items-center justify-between gap-3 rounded-xl border border-primary/30 bg-surface/60 px-3 py-3"
            >
              <span className="flex min-w-0 items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary-glow ring-1 ring-primary/30">
                  <DiscordIcon className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">Discord officiel</span>
                  <span className="block truncate text-[11px] text-muted-foreground">Annonces, support et crédits offerts</span>
                </span>
              </span>
              <span className="shrink-0 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">Rejoindre</span>
            </a>

            {user && (
              <Button variant="surface" className="w-full" onClick={signOut}>
                <LogOut className="size-4" /> Quitter
              </Button>
            )}
          </div>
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
          <Link to="/docs" className="hover:text-foreground">API</Link>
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
