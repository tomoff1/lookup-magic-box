import { useEffect, useState } from "react";
import { Check, Copy, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export const DISCORD_URL = "https://discord.gg/lookupdb";
export const DISCORD_INVITE = DISCORD_URL.replace("https://", "");

function DiscordIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.2.4c1.6.4 2.9 1 4.2 1.8a13.9 13.9 0 0 0-11-.6c-.4.1-.9.3-1.4.6.5-.3 1-.6 1.6-.9.9-.4 1.7-.7 2.6-.9L11 3a19.8 19.8 0 0 0-4.9 1.4C2.6 9.5 1.7 14.5 2.2 19.4A19.9 19.9 0 0 0 8.2 22l1.2-1.7c-1-.4-2-.9-2.9-1.5l.7-.5a14.2 14.2 0 0 0 12 0l.7.5c-.9.6-1.9 1.1-2.9 1.5L18.2 22a19.9 19.9 0 0 0 6-2.6c.6-5.7-1-10.7-3.9-15zM8.9 16c-1.2 0-2.1-1.1-2.1-2.4S7.7 11.2 8.9 11.2s2.2 1.1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4zm6.2 0c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.2 1.1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4z" />
    </svg>
  );
}

const DISMISS_KEY = "lookupdb.discord-banner.v3";

/** Bandeau d'annonce en haut de page — nouveau serveur officiel. */
export function DiscordAnnounceBar() {
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    setHidden(localStorage.getItem(DISMISS_KEY) === "1");
  }, []);

  if (hidden) return null;

  return (
    <div className="relative z-50 border-b border-primary/25 bg-[linear-gradient(90deg,hsl(var(--primary)/0.18),hsl(var(--primary)/0.05),hsl(var(--primary)/0.18))]">
      <div className="mx-auto flex max-w-6xl items-center justify-center gap-3 px-5 py-2 text-center">
        <a
          href={DISCORD_URL}
          target="_blank"
          rel="noreferrer noopener"
          className="group inline-flex flex-wrap items-center justify-center gap-2 text-xs font-medium text-foreground sm:text-sm"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/15 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-primary-glow">
            <span className="size-1.5 rounded-full bg-success animate-pulse-dot" /> Nouveau
          </span>
          <span>
            Notre <strong className="text-primary-glow">nouveau serveur Discord officiel</strong> est ouvert — annonces, support et
            nouvelles sources
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-primary-glow underline-offset-4 group-hover:underline">
            <DiscordIcon className="size-3.5" /> Rejoindre
          </span>
        </a>
        <button
          type="button"
          aria-label="Masquer l'annonce"
          onClick={() => {
            localStorage.setItem(DISMISS_KEY, "1");
            setHidden(true);
          }}
          className="absolute right-3 text-muted-foreground transition-colors hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}

/** Bouton flottant persistant. */
export function DiscordFloatingButton() {
  return (
    <a
      href={DISCORD_URL}
      target="_blank"
      rel="noreferrer noopener"
      aria-label="Rejoindre le Discord LookupDB"
      className="group fixed bottom-4 right-3 z-40 sm:bottom-5 sm:right-5 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-card/90 p-2.5 text-sm sm:px-4 sm:py-3 font-semibold text-primary-glow shadow-[0_0_40px_-10px_hsl(var(--primary)/0.7)] backdrop-blur-xl transition-all hover:border-primary hover:bg-primary/15"
    >
      <span className="relative flex">
        <DiscordIcon className="size-5" />
        <span className="absolute -right-1 -top-1 size-2 rounded-full bg-success animate-pulse-dot" />
      </span>
      <span className="hidden sm:inline">Discord</span>
    </a>
  );
}

const PERKS = [
  { title: "Annonces & changelog", body: "Nouvelles sources, modules et mises à jour publiés en premier sur le serveur." },
  { title: "Support analystes", body: "Une question sur une recherche ou un dossier ? Réponse directe de l'équipe." },
  { title: "Crédits & giveaways", body: "Codes promo, crédits offerts et évènements réservés aux membres." },
  { title: "Statut des passerelles", body: "Incidents et maintenances des API annoncés en temps réel." },
];

/** Section vitrine dédiée au serveur Discord. */
export function DiscordSection() {
  const [copied, setCopied] = useState(false);

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(DISCORD_URL);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  }

  return (
    <section id="discord" className="py-20">
      <div className="mx-auto max-w-6xl px-5">
        <div className="panel hairline-top relative overflow-hidden p-8 sm:p-12">
          <div className="pointer-events-none absolute inset-0 opacity-30 grid-backdrop" />
          <div className="pointer-events-none absolute -left-24 top-0 h-64 w-64 rounded-full bg-primary/25 blur-[110px]" />

          <div className="relative grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <div className="section-label inline-flex items-center gap-2">
                <Sparkles className="size-3.5 text-primary-glow" /> Communauté
              </div>
              <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                Rejoignez le <span className="text-primary">nouveau serveur Discord</span> LookupDB
              </h2>
              <p className="mt-4 max-w-lg leading-relaxed text-muted-foreground">
                Le serveur officiel a déménagé. Support prioritaire, annonces de nouvelles sources, statut des
                passerelles en direct et avantages réservés aux membres — tout se passe désormais ici.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a href={DISCORD_URL} target="_blank" rel="noreferrer noopener">
                  <Button variant="hero" size="lg">
                    <DiscordIcon className="size-4" /> Rejoindre le serveur
                  </Button>
                </a>
                <Button variant="surface" size="lg" onClick={copyInvite}>
                  {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                  {copied ? "Lien copié" : "Copier l'invitation"}
                </Button>
              </div>

              <div className="mt-5 inline-flex items-center gap-2 rounded-lg border border-border bg-surface/70 px-3 py-2 font-mono text-xs text-muted-foreground">
                <span className="size-1.5 rounded-full bg-success animate-pulse-dot" />
                {DISCORD_INVITE}
                <span className="text-primary-glow">· serveur officiel</span>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {PERKS.map((p) => (
                <div
                  key={p.title}
                  className="rounded-xl border border-border/70 bg-surface/50 p-4 transition-colors hover:border-primary/40"
                >
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <DiscordIcon className="size-4 text-primary-glow" /> {p.title}
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{p.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export const TELEGRAM_URL = "https://t.me/lookupdb1";

/** Bouton flottant vers la chaîne Telegram, au-dessus du bouton Discord. */
export function TelegramFloatingButton() {
  return (
    <a
      href={TELEGRAM_URL}
      target="_blank"
      rel="noreferrer noopener"
      aria-label="Rejoindre le Telegram LookupDB"
      className="fixed bottom-16 right-3 z-40 sm:bottom-20 sm:right-5 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-card/90 p-2.5 text-sm sm:px-4 sm:py-3 font-semibold text-primary-glow shadow-[0_0_40px_-10px_hsl(var(--primary)/0.7)] backdrop-blur-xl transition-all hover:border-primary hover:bg-primary/15"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="currentColor"><path d="M21.9 4.3 18.7 19.4c-.2 1.1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.3-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.2 13 1.4 11.5c-1-.3-1.1-1 .2-1.5L20.5 2.7c.9-.3 1.7.2 1.4 1.6z"/></svg>
      <span className="hidden sm:inline">Telegram</span>
    </a>
  );
}
