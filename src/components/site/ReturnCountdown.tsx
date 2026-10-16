import { useEffect, useState } from "react";

/** Date officielle du retour : 5 novembre 2026, minuit heure de Paris (CET, UTC+1). */
const TARGET = new Date("2026-11-05T00:00:00+01:00").getTime();

type Left = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  done: boolean;
};

function diff(now: number): Left {
  const ms = Math.max(0, TARGET - now);
  return {
    days: Math.floor(ms / 86_400_000),
    hours: Math.floor(ms / 3_600_000) % 24,
    minutes: Math.floor(ms / 60_000) % 60,
    seconds: Math.floor(ms / 1_000) % 60,
    done: ms === 0,
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

export function ReturnCountdown() {
  // Null au premier rendu (SSR + hydration) pour éviter tout décalage.
  const [left, setLeft] = useState<Left | null>(null);

  useEffect(() => {
    setLeft(diff(Date.now()));
    const t = setInterval(() => setLeft(diff(Date.now())), 1000);
    return () => clearInterval(t);
  }, []);

  if (!left) {
    return <div className="mt-5 h-[70px]" aria-hidden="true" />;
  }

  if (left.done) {
    return (
      <p className="mt-5 font-mono text-sm font-semibold text-success" role="status">
        LookupDB est de retour.
      </p>
    );
  }

  const cells: Array<[string, string]> = [
    [String(left.days), "jours"],
    [pad(left.hours), "heures"],
    [pad(left.minutes), "min"],
    [pad(left.seconds), "sec"],
  ];

  return (
    <div
      className="mt-5 flex items-stretch justify-center gap-2"
      role="timer"
      aria-label="Compte à rebours avant le retour de LookupDB"
    >
      {cells.map(([value, label]) => (
        <div
          key={label}
          className="min-w-[62px] border border-border bg-surface px-3 py-2 text-center sm:min-w-[72px]"
        >
          <div className="font-mono text-xl font-semibold tabular-nums text-foreground">{value}</div>
          <div className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
            {label}
          </div>
        </div>
      ))}
    </div>
  );
}
