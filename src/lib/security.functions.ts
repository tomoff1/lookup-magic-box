import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { evaluateSignupGuard, INTERNAL_PSEUDO_DOMAIN } from "@/lib/signup-guard";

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

const signupGuardSchema = z.object({
  email: z.string().trim().max(255),
  honeypot: z.string().max(200).optional().default(""),
  elapsedMs: z.number().int().min(0).max(86_400_000),
  challengeA: z.number().int().min(1).max(20),
  challengeB: z.number().int().min(1).max(20),
  challengeAnswer: z.number().int().min(0).max(100),
});

async function hashClientIp(rawIp: string): Promise<string> {
  const bytes = new TextEncoder().encode(`lookupdb-signup:${rawIp}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Contrôle anti-faux comptes avant création (e-mail jetable, limite IP 24h, anti-bot). */
export const checkSignupGuard = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => signupGuardSchema.parse(input))
  .handler(async ({ data }) => {
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const forwarded = getRequestHeader("x-forwarded-for") ?? "";
    const rawIp =
      getRequestHeader("cf-connecting-ip") ||
      forwarded.split(",")[0]?.trim() ||
      getRequestHeader("x-real-ip") ||
      "unknown";
    const ipHash = await hashClientIp(rawIp);

    const since = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
    const { count } = await supabaseAdmin
      .from("signup_attempts")
      .select("id", { count: "exact", head: true })
      .eq("ip_hash", ipHash)
      .eq("blocked", false)
      .gte("created_at", since);

    const decision = evaluateSignupGuard({
      email: data.email,
      recentCountForIp: count ?? 0,
      honeypot: data.honeypot,
      elapsedMs: data.elapsedMs,
      challengeA: data.challengeA,
      challengeB: data.challengeB,
      challengeAnswer: data.challengeAnswer,
    });

    await supabaseAdmin.from("signup_attempts").insert({
      ip_hash: ipHash,
      email_domain: decision.domain,
      blocked: !decision.allowed,
      reason: decision.allowed ? null : decision.reason,
    });

    return decision.allowed
      ? { allowed: true as const }
      : { allowed: false as const, message: decision.message };
  });

const pseudoSignupSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,30}$/, "Pseudo invalide : 3 à 30 caractères (lettres, chiffres, . _ -)."),
  displayName: z.string().trim().max(40).optional(),
  password: z.string().min(8, "8 caractères minimum pour le mot de passe.").max(72),
  honeypot: z.string().max(200).optional().default(""),
  elapsedMs: z.number().int().min(0).max(86_400_000),
  challengeA: z.number().int().min(1).max(20),
  challengeB: z.number().int().min(1).max(20),
  challengeAnswer: z.number().int().min(0).max(100),
});

/** Crée un compte par pseudo (confirmé côté serveur après contrôle anti-bot et limite IP). */
export const registerPseudoAccount = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => pseudoSignupSchema.parse(input))
  .handler(async ({ data }) => {
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const forwarded = getRequestHeader("x-forwarded-for") ?? "";
    const rawIp =
      getRequestHeader("cf-connecting-ip") ||
      forwarded.split(",")[0]?.trim() ||
      getRequestHeader("x-real-ip") ||
      "unknown";
    const ipHash = await hashClientIp(rawIp);

    const since = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
    const { count } = await supabaseAdmin
      .from("signup_attempts")
      .select("id", { count: "exact", head: true })
      .eq("ip_hash", ipHash)
      .eq("blocked", false)
      .gte("created_at", since);

    const authEmail = `${data.username}@${INTERNAL_PSEUDO_DOMAIN}`;
    const decision = evaluateSignupGuard({
      email: authEmail,
      recentCountForIp: count ?? 0,
      honeypot: data.honeypot,
      elapsedMs: data.elapsedMs,
      challengeA: data.challengeA,
      challengeB: data.challengeB,
      challengeAnswer: data.challengeAnswer,
    });

    await supabaseAdmin.from("signup_attempts").insert({
      ip_hash: ipHash,
      email_domain: decision.domain,
      blocked: !decision.allowed,
      reason: decision.allowed ? null : decision.reason,
    });

    if (!decision.allowed) {
      return { ok: false as const, message: decision.message };
    }

    const { error } = await supabaseAdmin.auth.admin.createUser({
      email: authEmail,
      password: data.password,
      email_confirm: true,
      user_metadata: {
        username: data.username,
        display_name: data.displayName?.trim() || data.username,
      },
    });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("already") || msg.includes("exists") || msg.includes("registered")) {
        return { ok: false as const, message: "Ce pseudo est déjà utilisé. Choisis-en un autre." };
      }
      return { ok: false as const, message: "Impossible de créer le compte pour le moment." };
    }

    return { ok: true as const };
  });
