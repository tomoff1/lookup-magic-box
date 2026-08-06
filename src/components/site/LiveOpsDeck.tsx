import { useEffect, useRef, useState } from "react";
import { Activity, Gauge, Radar, Users } from "lucide-react";
import { useOnlineCount } from "@/hooks/useOnlineCount";

/** Compteur animé qui monte jusqu'à sa valeur cible. */
function useCountUp(target: number, duration = 1400) {
  const [value, setValue] = useState(0);
  const raf = useRef<number | null>(null);

  useEffect(() => {
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(target * eased);
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [target, duration]);

  return value;
}

function Metric({
  icon: Icon,
  label,
  value,
  suffix,
  live,
}: {
  icon: typeof Users;
  label: string;
  value: string;
  suffix?: string;
  live?: boolean;
}) {
  return (
    <div className="panel hairline-top relative overflow-hidden px-4 py-4">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex size-8 items-center justify-center rounded-lg bg-primary/12 text-primary-glow ring-1 ring-primary/25">
          <Icon className="size-4" />
        </span>
        {live && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-success">
            <span className="size-1.5 rounded-full bg-success animate-pulse-dot" />
            live
          </span>
        )}
      </div>
      <div className="mt-3 font-mono text-2xl font-bold tabular-nums tracking-tight sm:text-3xl">
        {value}
        {suffix && <span className="ml-0.5 text-base text-primary-glow">{suffix}</span>}
      </div>
      <div className="mt-1 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
        {label}
      </div>
    </div>
  );
}

/**
 * Bandeau « command center » temps réel :
 * visiteurs connectés (présence Realtime), horloge UTC et compteurs animés.
 */
export function LiveOpsDeck() {
  const online = useOnlineCount();
  const displayedOnline = Math.max(online, 1);
  const indexed = useCountUp(19.4, 1600);
  const latency = useCountUp(412, 1600);
  const [clock, setClock] = useState("--:--:--");

  useEffect(() => {
    const update = () =>
      setClock(new Date().toISOString().slice(11, 19));
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="relative">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="section-label">Command center — flux en direct</span>
        <span className="font-mono text-[11px] text-muted-foreground">
          {clock} <span className="text-primary-glow">UTC</span>
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric
          icon={Users}
          label="Analystes connectés"
          value={String(displayedOnline)}
          live
        />
        <Metric
          icon={Radar}
          label="Entrées indexées"
          value={indexed.toFixed(1)}
          suffix="Md"
        />
        <Metric
          icon={Gauge}
          label="Latence moyenne"
          value={Math.round(latency).toString()}
          suffix="ms"
        />
        <Metric icon={Activity} label="Disponibilité 30 j" value="99,9" suffix="%" />
      </div>
    </div>
  );
}
