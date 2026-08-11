import { useEffect } from "react";
import { useRouterState } from "@tanstack/react-router";
import { trackVisit } from "@/lib/traffic.functions";

function id(key: string, storage: Storage) {
  let v = storage.getItem(key);
  if (!v) {
    v = globalThis.crypto?.randomUUID?.() ?? `v-${Math.random().toString(36).slice(2)}-${Date.now()}`;
    storage.setItem(key, v);
  }
  return v;
}

function device(): "mobile" | "tablet" | "desktop" {
  const w = window.innerWidth;
  if (w < 640) return "mobile";
  if (w < 1024) return "tablet";
  return "desktop";
}

/** Enregistre une visite anonyme à chaque changement de page (audience admin). */
export function VisitTracker() {
  const path = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (path.startsWith("/api")) return;
    const timer = setTimeout(() => {
      void trackVisit({
        data: {
          visitorId: id("lookupdb_visitor", localStorage),
          sessionId: id("lookupdb_session", sessionStorage),
          path,
          referrer: document.referrer && !document.referrer.includes(window.location.host) ? document.referrer : null,
          device: device(),
        },
      }).catch(() => undefined);
    }, 300);
    return () => clearTimeout(timer);
  }, [path]);

  return null;
}
