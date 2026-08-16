import { useEffect, useState } from "react";
import { Check, Copy, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DISCORD_URL, DiscordIcon } from "@/components/site/SiteHeader";

export const DISCORD_INVITE = DISCORD_URL.replace("https://", "");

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
      className="group fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-card/90 px-4 py-3 text-sm font-semibold text-primary-glow shadow-[0_0_40px_-10px_hsl(var(--primary)/0.7)] backdrop-blur-xl transition-all hover:border-primary hover:bg-primary/15"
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
