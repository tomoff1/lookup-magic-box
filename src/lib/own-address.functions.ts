import { createServerFn } from "@tanstack/react-start";
import { EncryptJWT, jwtDecrypt } from "jose";
import { z } from "zod";
import { originSchema, newLinkToken, hashLinkToken } from "./member-tools";
import { evaluateSignupGuard, INTERNAL_PSEUDO_DOMAIN } from "./signup-guard";

export const sendOwnAddressProof = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ email: z.string().trim().email().max(255), origin: originSchema, answer: z.number().int(), honeypot: z.string().max(200), elapsedMs: z.number().int().min(0), consent: z.literal(true) }).parse(input))
  .handler(async ({ data }) => {
    const decision = evaluateSignupGuard({ email: data.email, challengeA: 7, challengeB: 4, challengeAnswer: data.answer, honeypot: data.honeypot, elapsedMs: data.elapsedMs });
    if (!decision.allowed) throw new Error(decision.message);
    if (decision.domain === INTERNAL_PSEUDO_DOMAIN) throw new Error("Utilise une adresse e-mail qui reçoit des messages.");
    const secret = process.env["MEMBER_VERIFICATION_SECRET"];
    if (!secret) throw new Error("Vérification indisponible");
    const key = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret)));
    const event = newLinkToken();
    const proof = await new EncryptJWT({ email: data.email.toLowerCase() }).setProtectedHeader({ alg: "dir", enc: "A256GCM" }).setIssuedAt().setIssuer("lookupdb-own-address").setAudience(data.origin).setJti(event).setExpirationTime("10m").encrypt(key);
    const { sendTemplateEmail } = await import("./email-templates/send-email");
    const result = await sendTemplateEmail("own-address-proof", data.email, { templateData: { verificationUrl: `${data.origin}/verifier#proof=${proof}` }, idempotencyKey: `own-address:${event}` });
    if (!result.sent) throw new Error("Cette adresse ne peut pas recevoir les e-mails du site actuellement.");
    return { sent: true };
  });

export const checkOwnAddress = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ proof: z.string().min(50).max(3000), origin: originSchema }).parse(input))
  .handler(async ({ data }) => {
    const secret = process.env["MEMBER_VERIFICATION_SECRET"];
    if (!secret) throw new Error("Vérification indisponible");
    const key = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret)));
    let email: string;
    try {
      const { payload } = await jwtDecrypt(data.proof, key, { issuer: "lookupdb-own-address", audience: data.origin });
      email = z.string().email().parse(payload["email"]);
    } catch { throw new Error("Lien invalide ou expiré. Demande un nouveau lien."); }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: connectors, error: connectorError } = await supabaseAdmin.from("api_connectors").select("*").eq("category", "email").eq("active", true);
    if (connectorError || !connectors?.length) throw new Error("Le module e-mail est indisponible pour le moment.");
    const { data: reserved, error } = await supabaseAdmin.rpc("reserve_own_address_check", { _hash: await hashLinkToken(email) });
    if (error || !reserved) throw new Error("Un contrôle gratuit a déjà été effectué pour cette adresse dans les dernières 24 heures.");
    const { callConnector } = await import("./connector-runtime");
    const results = await Promise.all(connectors.map(c => callConnector(c, email, "mail")));
    const good = results.filter(r => r.ok);
    if (!good.length) throw new Error("Les sources ne répondent pas. Réessaie demain ou contacte le support.");
    // Ownership is proven before querying. Never return fields, passwords, or other people's data.
    return { hasMatch: good.some(r => r.records.length > 0), checkedSources: good.length, checkedAt: new Date().toISOString() };
  });