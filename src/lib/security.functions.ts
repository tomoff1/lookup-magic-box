import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const identifierSchema = z.object({
  identifier: z.string().trim().min(1).max(200),
});

/** Vérifie si l'identifiant est temporairement bloqué (sans rien enregistrer). */
export const checkLoginBlock = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => identifierSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const key = data.identifier.toLowerCase();
    const since = new Date(Date.now() - 15 * 60_000).toISOString();

    const { data: rows } = await supabaseAdmin
      .from("login_attempts")
      .select("created_at")
      .eq("identifier", key)
      .eq("success", false)
      .gte("created_at", since)
      .order("created_at", { ascending: true });

    const fails = rows?.length ?? 0;
    if (fails < 8 || !rows?.[0]) return { blocked: false, retryAfterSeconds: 0 };

    const oldest = new Date(rows[0].created_at).getTime();
    const retry = Math.max(1, Math.ceil((oldest + 15 * 60_000 - Date.now()) / 1000));
    return { blocked: true, retryAfterSeconds: retry };
  });

/** Enregistre le résultat d'une tentative de connexion et renvoie l'état anti-force-brute. */
export const registerLoginAttempt = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    identifierSchema.extend({ success: z.boolean() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin.rpc("register_login_attempt", {
      _identifier: data.identifier,
      _success: data.success,
    });
    if (error) return { blocked: false, remaining: 8, retryAfterSeconds: 0 };
    const row = rows?.[0];
    return {
      blocked: !!row?.blocked,
      remaining: row?.remaining ?? 8,
      retryAfterSeconds: row?.retry_after_seconds ?? 0,
    };
  });
