export const MAX_SIGNUPS_PER_IP_24H = 2;
export const MIN_FORM_FILL_MS = 1500;

const INTERNAL_PSEUDO_DOMAIN = "lookupdb.local";

/** Domaines d'adresses e-mail jetables / temporaires bloqués à l'inscription. */
export const DISPOSABLE_EMAIL_DOMAINS = new Set([
  "10minutemail.com",
  "10minutemail.net",
  "10minmail.com",
  "20minutemail.com",
  "anonaddy.com",
  "anonaddy.me",
  "burnermail.io",
  "crazymailing.com",
  "discard.email",
  "dispostable.com",
  "dropmail.me",
  "emailondeck.com",
  "ephemail.net",
  "fakeinbox.com",
  "fakemail.net",
  "filzmail.com",
  "getairmail.com",
  "getnada.com",
  "grr.la",
  "guerrillamail.biz",
  "guerrillamail.com",
  "guerrillamail.de",
  "guerrillamail.net",
  "guerrillamail.org",
  "guerrillamailblock.com",
  "harakirimail.com",
  "inboxbear.com",
  "incognitomail.org",
  "jetable.org",
  "mailcatch.com",
  "maildrop.cc",
  "mailinator.com",
  "mailinator.net",
  "mailnesia.com",
  "mailnull.com",
  "mailsac.com",
  "mailtemp.info",
  "mintemail.com",
  "mohmal.com",
  "mytemp.email",
  "nada.email",
  "pokemail.net",
  "sharklasers.com",
  "simplelogin.com",
  "spam4.me",
  "spamgourmet.com",
  "temp-mail.io",
  "temp-mail.org",
  "tempail.com",
  "tempinbox.com",
  "tempmail.com",
  "tempmail.net",
  "tempmail.plus",
  "tempmailo.com",
  "throwawaymail.com",
  "tmpmail.net",
  "tmpmail.org",
  "trashmail.com",
  "trashmail.de",
  "trashmail.net",
  "wegwerfmail.de",
  "yopmail.com",
  "yopmail.fr",
  "yopmail.net",
]);

export function extractEmailDomain(email: string): string {
  const clean = email.trim().toLowerCase();
  const at = clean.lastIndexOf("@");
  if (at <= 0 || at === clean.length - 1) return "";
  return clean.slice(at + 1);
}

export function isDisposableEmailDomain(domain: string): boolean {
  const clean = domain.trim().toLowerCase();
  if (!clean) return false;
  if (DISPOSABLE_EMAIL_DOMAINS.has(clean)) return true;
  for (const blocked of DISPOSABLE_EMAIL_DOMAINS) {
    if (clean.endsWith(`.${blocked}`)) return true;
  }
  return false;
}

export type SignupGuardResult =
  | { allowed: true; domain: string }
  | { allowed: false; domain: string; reason: string; message: string };

export function evaluateSignupGuard(input: {
  email: string;
  recentCountForIp: number;
  honeypot: string;
  elapsedMs: number;
  challengeA: number;
  challengeB: number;
  challengeAnswer: number;
}): SignupGuardResult {
  const domain = extractEmailDomain(input.email);

  if (input.honeypot.trim().length > 0) {
    return {
      allowed: false,
      domain: domain || "invalid",
      reason: "honeypot",
      message: "Inscription refusée par la protection anti-bot.",
    };
  }

  if (input.elapsedMs < MIN_FORM_FILL_MS) {
    return {
      allowed: false,
      domain: domain || "invalid",
      reason: "too_fast",
      message: "Envoi trop rapide. Patiente une seconde puis réessaie.",
    };
  }

  if (input.challengeA + input.challengeB !== input.challengeAnswer) {
    return {
      allowed: false,
      domain: domain || "invalid",
      reason: "challenge_failed",
      message: "Réponse de vérification anti-bot incorrecte.",
    };
  }

  if (!domain || !domain.includes(".")) {
    return {
      allowed: false,
      domain: "invalid",
      reason: "invalid_email",
      message: "Adresse e-mail invalide.",
    };
  }

  if (domain === INTERNAL_PSEUDO_DOMAIN || domain.endsWith(`.${INTERNAL_PSEUDO_DOMAIN}`)) {
    return {
      allowed: false,
      domain,
      reason: "pseudo_signup_disabled",
      message: "L'inscription sans e-mail n'est plus autorisée. Utilise une vraie adresse e-mail ou Google.",
    };
  }

  if (isDisposableEmailDomain(domain)) {
    return {
      allowed: false,
      domain,
      reason: "disposable_email",
      message: "Les adresses e-mail jetables ou temporaires ne sont pas acceptées.",
    };
  }

  if (input.recentCountForIp >= MAX_SIGNUPS_PER_IP_24H) {
    return {
      allowed: false,
      domain,
      reason: "ip_rate_limit",
      message: "Trop de comptes créés depuis cette connexion récemment. Réessaie demain.",
    };
  }

  return { allowed: true, domain };
}