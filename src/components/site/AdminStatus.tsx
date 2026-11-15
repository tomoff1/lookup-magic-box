import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BadgeCheck } from "lucide-react";
import { getPublicAdminStatus, heartbeatAdmin } from "@/lib/admin-presence.functions";
import { adminStatusText } from "@/lib/admin-presence";

export function VerifiedAdminBadge() {
  return <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-primary-glow" title="Administrateur officiel LookupDB">
    <BadgeCheck className="size-4 shrink-0" aria-hidden="true" /> Admin certifié
  </span>;
}

export function AdminStatus({ isAdmin }: { isAdmin: boolean }) {
  const read = useServerFn(getPublicAdminStatus);
  const heartbeat = useServerFn(heartbeatAdmin);
  const status = useQuery({ queryKey: ["public-admin-status"], queryFn: () => read(), refetchInterval: 15000, retry: 1 });
  useEffect(() => {
    if (!isAdmin) return;
    const send = () => {
      if (document.visibilityState === "visible") void heartbeat().then(() => status.refetch()).catch(() => undefined);
    };
    send();
    const timer = window.setInterval(send, 30000);
    document.addEventListener("visibilitychange", send);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", send); };
  }, [isAdmin, heartbeat]);
  const online = status.data?.site || status.data?.telegram;
  return <div className="border-b border-border bg-surface/50 px-5 py-2" role="status">
    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs">
      <VerifiedAdminBadge />
      <span className={"inline-flex items-center gap-2 font-mono " + (online ? "text-success" : "text-muted-foreground")}>
        <span className={"size-1.5 shrink-0 rounded-full " + (online ? "bg-success" : "bg-muted-foreground")} />
        {status.isError ? "Présence indisponible" : status.data ? adminStatusText(status.data, "fr") : "Vérification de la présence…"}
      </span>
    </div>
  </div>;
}