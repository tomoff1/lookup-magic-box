import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation, useRouter } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

const AccountSession = createContext<{ user: User | null }>({ user: null });
export const useAccountSession = () => useContext(AccountSession);

export function AccountSessionBoundary({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { pathname } = useLocation();
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<"checking" | "active" | "banned" | "error">("checking");
  const currentId = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;
    let revision = 0;
    const apply = (next: User | null) => {
      if (!alive) return;
      if (currentId.current !== (next?.id ?? null)) {
        queryClient.clear();
        setStatus("checking");
      }
      currentId.current = next?.id ?? null;
      setUser(next);
      setReady(true);
    };
    const initialRevision = revision;
    void supabase.auth.getSession().then(({ data }) => {
      if (revision === initialRevision) apply(data.session?.user ?? null);
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!["INITIAL_SESSION", "SIGNED_IN", "SIGNED_OUT", "USER_UPDATED"].includes(event)) return;
      revision++;
      apply(session?.user ?? null);
      if (event !== "INITIAL_SESSION") void router.invalidate();
    });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, [queryClient, router]);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    const id = user.id;
    const check = async () => {
      const { data, error } = await supabase.from("profiles").select("banned").eq("id", id).maybeSingle();
      if (!alive || currentId.current !== id) return;
      if (data?.banned) {
        queryClient.clear();
        setStatus("banned");
      } else setStatus(error || !data ? "error" : "active");
    };
    void check();
    const interval = window.setInterval(check, 15000);
    window.addEventListener("focus", check);
    return () => { alive = false; clearInterval(interval); window.removeEventListener("focus", check); };
  }, [user?.id, queryClient]);

  const protectedPage = ["/recherche", "/compte", "/admin"].some((path) => pathname === path || pathname.startsWith(`${path}/`));
  let content = children;
  if (protectedPage && (!ready || (user && status === "checking"))) {
    content = <div className="grid min-h-screen place-items-center text-muted-foreground">Vérification du compte…</div>;
  } else if (protectedPage && user && status !== "active") {
    content = <main className="grid min-h-screen place-items-center px-5"><div className="max-w-md space-y-5 text-center">
      <h1 className="text-2xl font-bold">{status === "banned" ? "Compte suspendu" : "Compte indisponible"}</h1>
      <p className="text-muted-foreground">{status === "banned" ? "L’accès à ce compte a été suspendu par un administrateur." : "Impossible de vérifier l’accès à votre compte. Réessayez dans quelques instants."}</p>
      <Button variant="surface" onClick={() => supabase.auth.signOut()}>Se déconnecter</Button>
    </div></main>;
  }
  return <AccountSession.Provider value={{ user }}><div key={user?.id ?? "visitor"}>{content}</div></AccountSession.Provider>;
}