import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DISCORD_URL, DiscordIcon } from "@/components/site/SiteHeader";

type Props = {
  message?: string;
  startedAt?: string | null;
};

const DEFAULT_MESSAGE =
  "Le site est en cours de mise à jour. Vos comptes et vos dossiers sont conservés, revenez dans quelques minutes.";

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

/** Page « LookupDB en cours de mise à jour ». */
export function MaintenancePage({ message, startedAt }: Props) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const rows: Array<[string, string]> = [
    ["Mode", "Maintenance"],
    ["Recherche", "Suspendue"],
    ["Comptes", "Accessibles"],
    ["Début", startedAt ? formatStart(startedAt) : "—"],
    ["Durée", startedAt && now ? formatElapsed(startedAt, now) : "—"],
    ["Retour", "Annoncé sur Discord"],
  ];

  return (
    <div className="archive-home flex min-h-screen flex-col font-mono">
      <div className="border-b border-border bg-surface px-5 py-2">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 text-[11px] uppercase tracking-[0.18em]">
          <span className="text-muted-foreground">LookupDB · statut</span>
          <span className="inline-flex items-center gap-2 text-warning">
            <span className="size-1.5 animate-pulse-dot rounded-full bg-warning" />
            Maintenance
          </span>
        </div>
      </div>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 py-10">
        <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
          Le site est en cours de mise à jour.
        </h1>
        <p className="mt-3 max-w-xl text-xs leading-6 text-muted-foreground">
          {message?.trim() || DEFAULT_MESSAGE}
        </p>

        <div className="mt-7 border-y border-border">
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

      <footer className="border-t border-border bg-surface/30 px-5 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          <span>LookupDB</span>
          <span>Merci de votre patience</span>
        </div>
      </footer>
    </div>
  );
}
