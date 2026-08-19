import { useEffect, useState } from "react";
import { Megaphone, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type Announcement = {
  id: string;
  title: string;
  message: string;
  cta_label: string | null;
  cta_url: string | null;
  variant: string;
};

const TONES: Record<string, string> = {
  discord: "border-primary/25 bg-primary/10 text-primary-glow",
  info: "border-primary/25 bg-primary/10 text-primary-glow",
  success: "border-success/30 bg-success/10 text-success",
  warning: "border-warning/30 bg-warning/10 text-warning",
};

/** Bandeau d'annonce piloté depuis la console admin. */
export function AnnouncementBar() {
  const [item, setItem] = useState<Announcement | null>(null);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    let alive = true;
    supabase
      .from("announcements")
      .select("id, title, message, cta_label, cta_url, variant")
      .eq("active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (!alive || !data) return;
        setItem(data as Announcement);
        setDismissed(localStorage.getItem(`lookupdb.announce.${data.id}`) === "1");
      });
    return () => {
      alive = false;
    };
  }, []);

  if (!item || dismissed) return null;
  const tone = TONES[item.variant] ?? TONES["info"]!;

  return (
    <div className={"relative z-50 border-b " + tone}>
      <div className="mx-auto flex max-w-6xl items-center justify-center gap-3 px-5 py-2 text-center">
        <div className="inline-flex flex-wrap items-center justify-center gap-2 text-xs font-medium sm:text-sm">
          <Megaphone className="size-3.5 shrink-0" />
          <strong>{item.title}</strong>
          <span className="text-foreground/80">{item.message}</span>
          {item.cta_url && (
            <a
              href={item.cta_url}
              target="_blank"
              rel="noreferrer noopener"
              className="font-semibold underline underline-offset-4"
            >
              {item.cta_label || "En savoir plus"}
            </a>
          )}
        </div>
        <button
          type="button"
          aria-label="Masquer l'annonce"
          onClick={() => {
            localStorage.setItem(`lookupdb.announce.${item.id}`, "1");
            setDismissed(true);
          }}
          className="absolute right-3 text-muted-foreground transition-colors hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
