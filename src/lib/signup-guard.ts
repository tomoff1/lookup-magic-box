export const MIN_FORM_FILL_MS = 1500;
export const MAX_SIGNUPS_PER_IP_1H = 2;
export const MAX_BLOCKED_ATTEMPTS_PER_IP_1H = 6;
export const IP_BLOCK_WINDOW_MS = 60 * 60_000;

export const INTERNAL_PSEUDO_DOMAIN = "lookupdb.local";

/** Domaines d'adresses e-mail jetables / temporaires bloqués à l'inscription. */
export const DISPOSABLE_EMAIL_DOMAINS = new Set([
  "10minutemail.com",
  "10minutemail.net",
  "10minmail.com",
  "20minutemail.com",
  "anonaddy.com",
  "anonaddy.me",
  "bankours.com",
  "burnermail.io",
  "crazymailing.com",
  "discard.email",
  "disposablemail.com",
  "dispostable.com",
  "dropmail.me",
  "emailfake.com",
  "emailondeck.com",
  "emailtemp.org",
  "ephemail.net",
  "fakeinbox.com",
  "fakemail.net",
  "filzmail.com",
  "generator.email",
  "getairmail.com",
  "getnada.com",
  "grr.la",
  "guerrillamail.biz",
  "guerrillamail.com",
  "guerrillamail.de",
  "guerrillamail.info",
  "guerrillamail.net",
  "guerrillamail.org",
  "guerrillamailblock.com",
  "harakirimail.com",
  "inboxbear.com",
  "inboxkitten.com",
  "incognitomail.org",
  "jetable.org",
  "mail-temp.com",
  "mail.tm",
  "mailcatch.com",
  "maildrop.cc",
  "mailinator.com",
  "mailinator.net",
  "mailnesia.com",
  "mailnull.com",
  "mailsac.com",
  "mailtemp.info",
  "mintemail.com",
  "moakt.com",
  "moakt.ws",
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
  "temp-mail.ru",
  "tempail.com",
  "tempinbox.com",
  "tempmail.com",
  "tempmail.net",
  "tempmail.plus",
  "tempmailo.com",
  "throwawaymail.com",
  "tmailor.com",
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
  recentCountForIp?: number;
  recentBlockedForIp?: number;
  honeypot: string;
  elapsedMs: number;
  challengeA: number;
  challengeB: number;
  challengeAnswer: number;
}): SignupGuardResult {
  const domain = extractEmailDomain(input.email);

  if ((input.recentCountForIp ?? 0) >= MAX_SIGNUPS_PER_IP_1H) {
    return {
      allowed: false,
      domain: domain || "invalid",
      reason: "ip_rate_limit",
      message: "Trop d'inscriptions depuis cette connexion. IP bloquée pendant 1 heure.",
    };
  }

  if ((input.recentBlockedForIp ?? 0) >= MAX_BLOCKED_ATTEMPTS_PER_IP_1H) {
    return {
      allowed: false,
      domain: domain || "invalid",
      reason: "ip_abuse_block",
      message: "Trop de tentatives bloquées depuis cette connexion. IP bloquée pendant 1 heure.",
    };
  }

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

  const isPseudoAccount = domain === INTERNAL_PSEUDO_DOMAIN;
  if (!isPseudoAccount && isDisposableEmailDomain(domain)) {
    return {
      allowed: false,
      domain,
      reason: "disposable_email",
      message: "Les adresses e-mail jetables ou temporaires ne sont pas acceptées.",
    };
  }

  return { allowed: true, domain };
}