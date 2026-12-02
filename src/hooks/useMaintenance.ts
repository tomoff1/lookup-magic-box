import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type MaintenanceState = {
  active: boolean;
  message: string;
  startedAt: string | null;
  isAdmin: boolean;
  loading: boolean;
};

const EMPTY: MaintenanceState = {
  active: false,
  message: "",
  startedAt: null,
  isAdmin: false,
  loading: true,
};

const DB_PAUSED_MESSAGE =
  "Le site web est temporairement en pause. Les comptes et les recherches reviennent dès sa réouverture ; en attendant, suis les nouvelles sur le bot Telegram @Lookupdb1obot et sur Discord.";

/** Lit l'état de maintenance du site (page « en cours de mise à jour »). */
export function useMaintenance(): MaintenanceState {
  const [state, setState] = useState<MaintenanceState>(EMPTY);

  useEffect(() => {
    let alive = true;

    async function load() {
      try {
        const [{ data, error }, { data: sessionData }] = await Promise.all([
          supabase
            .from("site_settings")
            .select("maintenance_active, maintenance_message, maintenance_started_at")
            .eq("id", 1)
            .maybeSingle(),
          supabase.auth.getSession(),
        ]);

        if (error) {
          if (!alive) return;
          setState({ active: true, message: DB_PAUSED_MESSAGE, startedAt: null, isAdmin: false, loading: false });
          return;
        }

        const user = sessionData?.session?.user;
        let isAdmin = false;
        if (user) {
          const { data: ok } = await supabase.rpc("has_role", { _user_id: user.id, _role: "admin" });
          isAdmin = !!ok;
        }

        if (!alive) return;
        setState({
          active: !!data?.maintenance_active,
          message: data?.maintenance_message ?? "",
          startedAt: data?.maintenance_started_at ?? null,
          isAdmin,
          loading: false,
        });
      } catch {
        if (!alive) return;
        setState({ active: true, message: DB_PAUSED_MESSAGE, startedAt: null, isAdmin: false, loading: false });
      }
    }

    load();
    const t = setInterval(load, 20000);
    const onDemand = () => load();
    window.addEventListener("lookupdb:maintenance", onDemand);
    return () => {
      alive = false;
      clearInterval(t);
      window.removeEventListener("lookupdb:maintenance", onDemand);
    };
  }, []);

  return state;
}
