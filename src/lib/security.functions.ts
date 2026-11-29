import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  evaluateSignupGuard,
  INTERNAL_PSEUDO_DOMAIN,
  IP_BLOCK_WINDOW_MS,
  MAX_BLOCKED_ATTEMPTS_PER_IP_1H,
  MAX_SIGNUPS_PER_IP_1H,
  MIN_FORM_FILL_MS,
} from "@/lib/signup-guard";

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

async function verifySignupAttempt(input: {
  email: string;
  honeypot: string;
  challengeToken: string;
  challengeAnswer: number;
}): Promise<{ allowed: true } | { allowed: false; message: string }> {
  const { getRequestHeader } = await import("@tanstack/react-start/server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const forwarded = getRequestHeader("x-forwarded-for") ?? "";
  const rawIp =
    getRequestHeader("cf-connecting-ip") ||
    forwarded.split(",")[0]?.trim() ||
    getRequestHeader("x-real-ip") ||
    "unknown";
  const ipHash = await hashClientIp(rawIp);

  const since1h = new Date(Date.now() - IP_BLOCK_WINDOW_MS).toISOString();
  const [{ count: recentOk }, { count: recentBlocked }] = await Promise.all([
    supabaseAdmin
      .from("signup_attempts")
      .select("id", { count: "exact", head: true })
      .eq("ip_hash", ipHash)
      .eq("blocked", false)
      .gte("created_at", since1h),
    supabaseAdmin
      .from("signup_attempts")
      .select("id", { count: "exact", head: true })
      .eq("ip_hash", ipHash)
      .eq("blocked", true)
      .gte("created_at", since1h),
  ]);

  if ((recentOk ?? 0) >= MAX_SIGNUPS_PER_IP_1H || (recentBlocked ?? 0) >= MAX_BLOCKED_ATTEMPTS_PER_IP_1H) {
    return {
      allowed: false,
      message: "Trop de tentatives depuis cette connexion. Ton IP est temporairement bloquée pendant 1 heure.",
    };
  }

  const parts = input.challengeToken.split(".");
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
      allowed: false,
      message: "Défi anti-bot expiré ou invalide. Recharge le calcul et réessaie.",
    };
  }

  const decision = evaluateSignupGuard({
    email: input.email,
    recentCountForIp: recentOk ?? 0,
    recentBlockedForIp: recentBlocked ?? 0,
    honeypot: input.honeypot,
    elapsedMs: Math.max(0, Date.now() - issuedAt),
    challengeA: a,
    challengeB: b,
    challengeAnswer: input.challengeAnswer,
  });

  await supabaseAdmin.from("signup_attempts").insert({
    ip_hash: ipHash,
    email_domain: decision.domain,
    blocked: !decision.allowed,
    reason: decision.allowed ? null : decision.reason,
  });

  return decision.allowed ? { allowed: true } : { allowed: false, message: decision.message };
}

/** Contrôle anti-faux comptes avant création par e-mail (défi signé, blocage IP 1h, e-mail jetable). */
export const checkSignupGuard = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => signupGuardSchema.parse(input))
  .handler(async ({ data }) => verifySignupAttempt(data));

const pseudoSignupSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,30}$/, "Pseudo invalide : 3 à 30 caractères (lettres, chiffres, . _ -)."),
  displayName: z.string().trim().max(40).optional(),
  password: z.string().min(8, "8 caractères minimum pour le mot de passe.").max(72),
  honeypot: z.string().max(200).optional().default(""),
  challengeToken: z.string().min(20).max(200),
  challengeAnswer: z.number().int().min(0).max(100),
});

/** Crée un compte par pseudo protégé par défi signé et blocage IP d'une heure en cas d'abus. */
export const registerPseudoAccount = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => pseudoSignupSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const authEmail = `${data.username}@${INTERNAL_PSEUDO_DOMAIN}`;

    const guard = await verifySignupAttempt({
      email: authEmail,
      honeypot: data.honeypot,
      challengeToken: data.challengeToken,
      challengeAnswer: data.challengeAnswer,
    });
    if (!guard.allowed) {
      return { ok: false as const, message: guard.message };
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

export { MIN_FORM_FILL_MS };
