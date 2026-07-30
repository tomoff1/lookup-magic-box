import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, ShieldCheck } from "lucide-react";

const QUERY = "+33 6 12 34 56 78";

const SOURCES = [
  { name: "telecom-registry", hits: 3 },
  { name: "leak-index / ULP", hits: 7 },
  { name: "social-graph", hits: 2 },
  { name: "public-records", hits: 1 },
];

const FIELDS = [
  { k: "identite", v: "J. D***** — 34 ans", c: 96 },
  { k: "operateur", v: "Free Mobile · FR", c: 99 },
  { k: "email_lie", v: "j.d*****@gmail.com", c: 88 },
  { k: "pseudo", v: "@jdup_34", c: 72 },
  { k: "derniere_fuite", v: "combo_2024_q3.txt", c: 81 },
];

/** Démonstration animée de la console de recherche (données fictives). */
export function ConsoleDemo() {
  const [typed, setTyped] = useState("");
  const [phase, setPhase] = useState<"typing" | "scanning" | "done">("typing");

  useEffect(() => {
    let i = 0;
    setTyped("");
    setPhase("typing");
    const type = setInterval(() => {
      i += 1;
      setTyped(QUERY.slice(0, i));
      if (i >= QUERY.length) {
        clearInterval(type);
        setPhase("scanning");
        setTimeout(() => setPhase("done"), 1400);
      }
    }, 70);
    return () => clearInterval(type);
  }, []);

  return (
    <div className="panel hairline-top relative overflow-hidden text-left">
      <div className="flex items-center gap-2 border-b border-border/70 px-4 py-3">
        <span className="size-2.5 rounded-full bg-destructive/70" />
        <span className="size-2.5 rounded-full bg-warning/70" />
        <span className="size-2.5 rounded-full bg-success/70" />
        <span className="ml-2 font-mono text-xs text-muted-foreground">
          lookupdb://console — telephone
        </span>
      </div>

      <div className="space-y-4 p-4 font-mono text-xs sm:p-5 sm:text-[13px]">
        <div className="flex items-center gap-2">
          <span className="text-primary-glow">❯</span>
          <span className="text-foreground">lookup --type telephone</span>
          <span className="text-muted-foreground">{typed}</span>
          {phase === "typing" && <span className="animate-caret text-primary-glow">▌</span>}
        </div>

        {phase !== "typing" && (
          <div className="space-y-1.5">
            {SOURCES.map((s, i) => (
              <div key={s.name} className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">
                  <span className="text-primary/70">[{String(i + 1).padStart(2, "0")}]</span>{" "}
                  {s.name}
                </span>
                {phase === "scanning" ? (
                  <Loader2 className="size-3.5 animate-spin text-muted-foreground" />
                ) : (
                  <span className="flex items-center gap-1.5 text-success">
                    <CheckCircle2 className="size-3.5" /> {s.hits} hits
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {phase === "done" && (
          <div className="animate-fade-in space-y-2 rounded-lg border border-border/70 bg-background/60 p-3">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest text-muted-foreground">
              <ShieldCheck className="size-3.5 text-primary-glow" /> dossier consolidé
            </div>
            {FIELDS.map((f) => (
              <div key={f.k} className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">{f.k}</span>
                <span className="flex items-center gap-2">
                  <span className="text-foreground">{f.v}</span>
                  <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] text-primary-glow">
                    {f.c}%
                  </span>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
