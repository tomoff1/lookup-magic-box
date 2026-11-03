import type { ReactNode } from "react";
import { useLocation } from "@tanstack/react-router";
import { useMaintenance } from "@/hooks/useMaintenance";
import { MaintenancePage } from "@/components/site/MaintenancePage";

/** Routes toujours ouvertes, même en maintenance : connexion et changement de mot de passe. */
const ALWAYS_OPEN = ["/auth", "/reset-password"];

export function MaintenanceGate({ children }: { children: ReactNode }) {
  const { active, message, startedAt, isAdmin } = useMaintenance();
  const { pathname } = useLocation();

  const open = ALWAYS_OPEN.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (active && !isAdmin && !open) {
    return <MaintenancePage message={message} startedAt={startedAt} />;
  }

  return <>{children}</>;
}
