import { createMiddleware } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertActiveAccount } from "./account-access";

export const requireActiveAccount = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ context, next }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { data, error } = await context.supabase.from("profiles")
      .select("banned").eq("id", context.userId).maybeSingle();
    if (error) throw new Error("Impossible de vérifier votre compte.");
    assertActiveAccount(data);
    return next();
  });