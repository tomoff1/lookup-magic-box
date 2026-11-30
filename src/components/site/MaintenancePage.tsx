import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DISCORD_URL, DiscordIcon } from "@/components/site/SiteHeader";

const TELEGRAM_BOT_URL = "https://t.me/Lookupdb1obot";

type Props = {
  message?: string;
  startedAt?: string | null;
};

const DEFAULT_MESSAGE =
  "Le site est en cours de mise à jour. Vos comptes et vos dossiers sont conservés, revenez dans quelques minutes.";

const WORDMARK = `██╗      ██████╗  ██████╗ ██╗  ██╗██╗   ██╗██████╗ ██████╗ ██████╗ 
██║     ██╔═══██╗██╔═══██╗██║ ██╔╝██║   ██║██╔══██╗██╔══██╗██╔══██╗
██║     ██║   ██║██║   ██║█████╔╝ ██║   ██║██████╔╝██║  ██║██████╔╝
██║     ██║   ██║██║   ██║██╔═██╗ ██║   ██║██╔═══╝ ██║  ██║██╔══██╗
███████╗╚██████╔╝╚██████╔╝██║  ██╗╚██████╔╝██║     ██████╔╝██████╔╝
╚══════╝ ╚═════╝  ╚═════╝ ╚═╝  ╚═╝ ╚═════╝ ╚═╝     ╚═════╝ ╚═════╝ `;

const BOOT_LINES: Array<[string, "ok" | "run"]> = [
  ["Mise en pause des recherches", "ok"],
  ["Comptes et dossiers conservés", "ok"],
  ["Connexion aux comptes disponible", "ok"],
  ["Installation de la nouvelle version", "run"],
];

const SPINNER = ["|", "/", "-", "\\"];

function formatElapsed(startedAt: string, now: number) {
  const total = Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h} h ${String(m).padStart(2, "0")} min`;
  if (m > 0) return `${m} min ${String(s).padStart(2, "0")} s`;
  return `${s} s`;
}

function formatStart(startedAt: string) {
  const d = new Date(startedAt);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Page « LookupDB en cours de mise à jour », style terminal animé. */
export function MaintenancePage({ message, startedAt }: Props) {
  const [now, setNow] = useState<number | null>(null);
  const [shown, setShown] = useState(0);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (shown >= BOOT_LINES.length) return;
    const t = setTimeout(() => setShown((n) => n + 1), shown === 0 ? 350 : 650);
    return () => clearTimeout(t);
  }, [shown]);

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 140);
    return () => clearInterval(t);
  }, []);

  const rows: Array<[string, string]> = [
    ["Mode", "Maintenance"],
    ["Recherche", "Suspendue"],
    ["Comptes", "Accessibles"],
    ["Début", startedAt ? formatStart(startedAt) : "—"],
    ["Durée", startedAt && now ? formatElapsed(startedAt, now) : "—"],
  ];

  const title = "Le site est en cours de mise à jour.";

  return (
    <div className="archive-home relative flex min-h-screen flex-col overflow-hidden font-mono">
      <div aria-hidden="true" className="crt-vignette" />
      <div aria-hidden="true" className="crt-overlay" />

      <div className="relative border-b border-border bg-surface px-5 py-2">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 text-[11px] uppercase tracking-[0.18em]">
          <span className="text-muted-foreground">LookupDB · statut</span>
          <span className="inline-flex items-center gap-2 text-warning">
            <span className="size-1.5 animate-pulse-dot rounded-full bg-warning" />
            Maintenance
          </span>
        </div>
        <div className="loading-track absolute inset-x-0 -bottom-px">
          <span />
        </div>
      </div>

      <main className="relative mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 py-10">
        <pre
          aria-hidden="true"
          className="archive-wordmark animate-flicker mx-auto w-fit max-w-full select-none text-left text-foreground"
        >
          {WORDMARK}
        </pre>
        <p className="mt-3 text-center text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
          [ mise à jour en cours ]
        </p>

        <h1 className="mt-8 text-2xl font-bold text-foreground sm:text-3xl">
          <span className="glitch" data-text={title}>
            {title}
          </span>
        </h1>
        <p className="mt-3 max-w-xl text-xs leading-6 text-muted-foreground">
          {message?.trim() || DEFAULT_MESSAGE}
        </p>

        <div className="mt-6 border border-border bg-surface/40 p-4 text-xs leading-6">
          <div className="mb-2 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            <span className="size-1.5 rounded-full bg-destructive" />
            <span className="size-1.5 rounded-full bg-warning" />
            <span className="size-1.5 rounded-full bg-success" />
            <span className="ml-2">lookupdb@serveur:~$ maj</span>
          </div>
          {BOOT_LINES.slice(0, shown).map(([label, state]) => (
            <div key={label} className="line-in flex items-center justify-between gap-3">
              <span className="text-foreground">
                <span className="text-muted-foreground">&gt; </span>
                {label}
              </span>
              {state === "ok" ? (
                <span className="font-semibold text-success">[ OK ]</span>
              ) : (
                <span className="font-semibold text-warning">
                  [ {SPINNER[tick % SPINNER.length]} ]
                </span>
              )}
            </div>
          ))}
          {shown >= BOOT_LINES.length && (
            <div className="line-in text-muted-foreground">
              &gt; <span className="animate-caret text-foreground">█</span>
            </div>
          )}
        </div>

        <div className="mt-6 border-y border-border">
          {rows.map(([label, value]) => (
            <div
              key={label}
              className="grid grid-cols-[110px_1fr] items-center gap-4 border-b border-border/40 px-4 py-2.5 last:border-b-0"
            >
              <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                {label}
              </span>
              <span
                className={
                  "text-xs font-semibold " +
                  (value === "Suspendue" ? "text-destructive" : "text-foreground")
                }
              >
                {value}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3 text-xs">
          <Button asChild size="sm" className="font-mono text-xs">
            <a href={TELEGRAM_BOT_URL} target="_blank" rel="noreferrer noopener">
              Ouvrir le bot Telegram (@Lookupdb1obot) <ArrowUpRight className="size-3.5" />
            </a>
          </Button>
          <a
            href={DISCORD_URL}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-2 font-semibold text-foreground hover:opacity-80"
          >
            <DiscordIcon className="size-3.5" /> Rejoindre le Discord
            <ArrowUpRight className="size-3" />
          </a>
          <Button asChild variant="link" className="h-auto p-0 text-xs">
            <Link to="/compte">
              Mon compte <ArrowRight className="size-3.5" />
            </Link>
          </Button>
          <Button
            variant="surface"
            size="sm"
            className="font-mono text-xs"
            onClick={() => window.location.reload()}
          >
            <RefreshCw className="size-3.5" /> Recharger
          </Button>
        </div>
      </main>

      <footer className="relative border-t border-border bg-surface/30 px-5 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          <span>LookupDB</span>
          <span>Merci de votre patience</span>
        </div>
      </footer>
    </div>
  );
}
