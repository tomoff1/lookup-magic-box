import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { evaluateSignupGuard, INTERNAL_PSEUDO_DOMAIN, MIN_FORM_FILL_MS } from "@/lib/signup-guard";

const CHALLENGE_TTL_MS = 15 * 60_000;

async function hmacHex(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function challengeSecret(): string {
  return (
    process.env["MEMBER_VERIFICATION_SECRET"] ||
    process.env["SUPABASE_SERVICE_ROLE_KEY"] ||
    "lookupdb-signup-challenge-fallback"
  );
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/** Génère un défi anti-bot signé côté serveur (impossible à falsifier par un script). */
export const createSignupChallenge = createServerFn({ method: "GET" }).handler(async () => {
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  const a = ((bytes[0] ?? 2) % 8) + 2;
  const b = ((bytes[1] ?? 1) % 8) + 1;
  const issuedAt = Date.now();
  const nonce = Array.from(bytes.slice(2))
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
  const body = `${a}.${b}.${issuedAt}.${nonce}`;
  const sig = await hmacHex(challengeSecret(), body);
  return { a, b, token: `${body}.${sig}` };
});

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
  challengeToken: z.string().min(20).max(200),
  challengeAnswer: z.number().int().min(0).max(100),
});

async function hashClientIp(rawIp: string): Promise<string> {
  const bytes = new TextEncoder().encode(`lookupdb-signup:${rawIp}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Contrôle anti-faux comptes avant création (défi signé, limite IP 24h, e-mail jetable). */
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

    const parts = data.challengeToken.split(".");
    const a = Number(parts[0]);
    const b = Number(parts[1]);
    const issuedAt = Number(parts[2]);
    const nonce = parts[3] ?? "";
    const sig = parts[4] ?? "";

    let tokenValid = false;
    if (
      parts.length === 5 &&
      Number.isInteger(a) &&
      Number.isInteger(b) &&
      Number.isFinite(issuedAt) &&
      nonce.length >= 8 &&
      sig.length === 64
    ) {
      const expected = await hmacHex(challengeSecret(), `${a}.${b}.${issuedAt}.${nonce}`);
      const age = Date.now() - issuedAt;
      tokenValid = timingSafeEqualStr(sig, expected) && age >= 0 && age <= CHALLENGE_TTL_MS;
    }

    if (!tokenValid) {
      await supabaseAdmin.from("signup_attempts").insert({
        ip_hash: ipHash,
        email_domain: "invalid_challenge",
        blocked: true,
        reason: "invalid_challenge_token",
      });
      return {
        allowed: false as const,
        message: "Défi anti-bot expiré ou invalide. Recharge le calcul et réessaie.",
      };
    }

    const since24h = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
    const { count: recentCountForIp } = await supabaseAdmin
      .from("signup_attempts")
      .select("id", { count: "exact", head: true })
      .eq("ip_hash", ipHash)
      .eq("blocked", false)
      .gte("created_at", since24h);

    const decision = evaluateSignupGuard({
      email: data.email,
      recentCountForIp: recentCountForIp ?? 0,
      honeypot: data.honeypot,
      elapsedMs: Math.max(0, Date.now() - issuedAt),
      challengeA: a,
      challengeB: b,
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

/** L'inscription par pseudo seul est désactivée pour bloquer les faux comptes automatisés. */
export const registerPseudoAccount = createServerFn({ method: "POST" })
  .handler(async () => {
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const forwarded = getRequestHeader("x-forwarded-for") ?? "";
    const rawIp =
      getRequestHeader("cf-connecting-ip") ||
      forwarded.split(",")[0]?.trim() ||
      getRequestHeader("x-real-ip") ||
      "unknown";
    const ipHash = await hashClientIp(rawIp);

    await supabaseAdmin.from("signup_attempts").insert({
      ip_hash: ipHash,
      email_domain: INTERNAL_PSEUDO_DOMAIN,
      blocked: true,
      reason: "pseudo_signup_disabled",
    });

    return {
      ok: false as const,
      message:
        "L'inscription par pseudo seul est désactivée. Crée un compte avec une vraie adresse e-mail ou Google.",
    };
  });

export { MIN_FORM_FILL_MS };
