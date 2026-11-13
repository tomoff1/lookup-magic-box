import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Compte en temps réel les visiteurs actuellement présents sur le site
 * via un canal de présence Supabase Realtime.
 */
type Listener = (n: number) => void;

let sharedChannel: ReturnType<typeof supabase.channel> | null = null;
let listeners = new Set<Listener>();
let lastCount = 0;

function ensureChannel() {
  if (sharedChannel) return sharedChannel;

  // Même identifiant que le suivi des visites : plusieurs onglets = 1 personne.
  let id = "";
  try {
    id = localStorage.getItem("lookupdb_visitor") ?? "";
    if (!id) {
      id = globalThis.crypto?.randomUUID?.() ?? `v-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem("lookupdb_visitor", id);
    }
  } catch {
    id = `anon-${Math.random().toString(36).slice(2)}`;
  }

  const channel = supabase.channel("lookupdb-presence", {
    config: { presence: { key: id } },
  });
  sharedChannel = channel;

  channel
    .on("presence", { event: "sync" }, () => {
      lastCount = Object.keys(channel.presenceState()).length;
      listeners.forEach((l) => l(lastCount));
    })
    .subscribe((status) => {
      if (status === "SUBSCRIBED" && document.visibilityState === "visible") {
        void channel.track({ at: new Date().toISOString() });
      }
    });

  // Un onglet en arrière-plan ne compte plus comme « en ligne ».
  const onVis = () => {
    if (sharedChannel !== channel) return document.removeEventListener("visibilitychange", onVis);
    if (document.visibilityState === "visible") void channel.track({ at: new Date().toISOString() });
    else void channel.untrack();
  };
  document.addEventListener("visibilitychange", onVis);

  return channel;
}

export function useOnlineCount(): number {
  const [count, setCount] = useState(lastCount);

  useEffect(() => {
    ensureChannel();
    listeners.add(setCount);
    setCount(lastCount);

    return () => {
      listeners.delete(setCount);
      if (listeners.size === 0 && sharedChannel) {
        const ch = sharedChannel;
        sharedChannel = null;
        void supabase.removeChannel(ch);
      }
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
