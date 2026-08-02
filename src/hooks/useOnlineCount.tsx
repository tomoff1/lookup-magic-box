import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Compte en temps réel les visiteurs actuellement présents sur le site
 * via un canal de présence Supabase Realtime.
 */
export function useOnlineCount(): number {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const id =
      globalThis.crypto?.randomUUID?.() ?? `anon-${Math.random().toString(36).slice(2)}`;

    const channel = supabase.channel("lookupdb-presence", {
      config: { presence: { key: id } },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        setCount(Object.keys(channel.presenceState()).length);
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ at: new Date().toISOString() });
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);

  return count;
}

export function OnlineDot({ count }: { count: number }) {
  return (
    <span className="relative flex size-2">
      <span className="absolute inline-flex size-full animate-ping rounded-full bg-success/70" />
      <span className="relative inline-flex size-2 rounded-full bg-success" />
      <span className="sr-only">{count} en ligne</span>
    </span>
  );
}
