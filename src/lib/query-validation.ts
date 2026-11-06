/**
 * Vérification du format de la requête selon le module de recherche.
 * Évite les recherches absurdes (IP saisie dans « Téléphone », nom saisi dans
 * « Adresse », identifiant Discord dans « Téléphone », etc.) qui gaspillent
 * un crédit et renvoient toujours 0 résultat.
 */

export interface QueryCheck {
  ok: boolean;
  /** Message d'erreur affichable si ok === false. */
  message?: string;
  /** Requête nettoyée à envoyer aux API. */
  value: string;
}

const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const IPV6 = /^[0-9a-f:]+:[0-9a-f:]*$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const DOMAIN = /^(?!-)[a-z0-9-]{1,63}(\.[a-z0-9-]{1,63})+$/i;
const PLATE = /^[a-z]{2}-?\d{3}-?[a-z]{2}$|^\d{1,4}\s?[a-z]{1,3}\s?\d{2}$/i;
const HAS_LETTER = /[a-zà-ÿ]/i;
const HAS_DIGIT = /\d/;

function fail(message: string, value: string): QueryCheck {
  return { ok: false, message, value };
}

export function validateQuery(type: string, raw: string): QueryCheck {
  const value = raw.trim().replace(/\s+/g, " ");
  if (value.length < 2) return fail("Requête trop courte (2 caractères minimum).", value);

  switch (type) {
    case "telephone": {
      const digits = value.replace(/[\s.\-()]/g, "");
      if (IPV4.test(value)) return fail("Ceci est une adresse IP : utilisez le module « IP ».", value);
      if (EMAIL.test(value)) return fail("Ceci est un email : utilisez le module « Email ».", value);
      if (HAS_LETTER.test(digits))
        return fail("Un numéro de téléphone ne contient que des chiffres (ex : 0612345678).", value);
      const normalized = digits.replace(/^\+/, "");
      if (!/^\d{6,15}$/.test(normalized))
        return fail("Numéro invalide : entre 6 et 15 chiffres attendus (ex : 0612345678).", value);
      if (/^\d{17,}$/.test(normalized))
        return fail("Ceci ressemble à un ID Discord : utilisez le module « Discord ID ».", value);
      return { ok: true, value: digits };
    }

    case "identite": {
      if (IPV4.test(value)) return fail("Ceci est une adresse IP : utilisez le module « IP ».", value);
      if (EMAIL.test(value)) return fail("Ceci est un email : utilisez le module « Email ».", value);
      if (/^[+\d\s.\-()]+$/.test(value))
        return fail("Ceci ressemble à un numéro : utilisez le module « Téléphone ».", value);
      if (HAS_DIGIT.test(value))
        return fail(
          "Un nom ne contient pas de chiffres. Pour une adresse postale, utilisez le module « Adresse ».",
          value,
        );
      if (!HAS_LETTER.test(value)) return fail("Saisissez un nom et un prénom (ex : Jean Dupont).", value);
      return { ok: true, value };
    }

    case "email": {
      if (!EMAIL.test(value)) return fail("Adresse email invalide (ex : cible@exemple.com).", value);
      return { ok: true, value: value.toLowerCase() };
    }

    case "ip": {
      if (!IPV4.test(value) && !IPV6.test(value))
        return fail("Adresse IP invalide (ex : 185.199.108.153).", value);
      return { ok: true, value };
    }

    case "domain": {
      const cleaned = value.replace(/^https?:\/\//i, "").replace(/\/.*$/, "").toLowerCase();
      if (!DOMAIN.test(cleaned)) return fail("Nom de domaine invalide (ex : exemple.com).", value);
      return { ok: true, value: cleaned };
    }

    case "discord": {
      const cleaned = value.replace(/^<@!?|>$/g, "");
      if (/^\d{15,22}$/.test(cleaned) || /^.{2,32}#\d{4}$/.test(cleaned) || /^[a-z0-9._]{2,32}$/i.test(cleaned))
        return { ok: true, value: cleaned };
      return fail("Identifiant Discord invalide (snowflake, pseudo ou tag#0001).", value);
    }

    case "pseudo": {
      const cleaned = value.replace(/^@/, "");
      if (EMAIL.test(cleaned)) return fail("Ceci est un email : utilisez le module « Email ».", value);
      if (cleaned.includes(" "))
        return fail("Un pseudo ne contient pas d’espace. Pour un nom, utilisez « Identité ».", value);
      return { ok: true, value: cleaned };
    }

    case "adresse": {
      if (!HAS_LETTER.test(value)) return fail("Adresse invalide (ex : 12 rue de Paris).", value);
      if (!HAS_DIGIT.test(value))
        return fail(
          "Une adresse doit contenir un numéro de voie (ex : 12 rue de Paris). Pour un nom, utilisez « Identité ».",
          value,
        );
      return { ok: true, value };
    }

    case "plaque": {
      const cleaned = value.toUpperCase().replace(/\s+/g, "");
      if (!PLATE.test(cleaned)) return fail("Immatriculation invalide (ex : AB-123-CD).", value);
      return { ok: true, value: cleaned };
    }

    case "snapchat":
    case "tiktok": {
      const cleaned = value.replace(/^@/, "");
      if (type === "tiktok" && !EMAIL.test(cleaned) && !/^[\d+\s.\-()]{6,20}$/.test(cleaned))
        return fail("Saisissez un email ou un numéro de téléphone.", value);
      if (type === "snapchat" && cleaned.includes(" "))
        return fail("Saisissez un username Snapchat (sans espace).", value);
      return { ok: true, value: cleaned };
    }

    case "ulp": {
      if (value.includes(" "))
        return fail("Saisissez un identifiant ou un email, sans espace.", value);
      return { ok: true, value };
    }

    case "roblox":
    case "minecraft":
    case "twitch":
    case "reddit":
    case "github":
    case "medal": {
      const cleaned = value.replace(/^@/, "");
      if (cleaned.includes(" ")) return fail("Saisissez un pseudo, sans espace.", value);
      return { ok: true, value: cleaned };
    }

    case "steam": {
      if (!/^\d{17}$/.test(value)) return fail("SteamID64 invalide : 17 chiffres (ex : 76561197960287930).", value);
      return { ok: true, value };
    }

    case "imei": {
      const d = value.replace(/[\s-]/g, "");
      if (!/^\d{15}$/.test(d)) return fail("IMEI invalide : 15 chiffres attendus.", value);
      return { ok: true, value: d };
    }

    case "nir": {
      const d = value.replace(/[\s.-]/g, "").toUpperCase();
      if (!/^[12][0-9AB]{12,14}$/.test(d)) return fail("Numéro de sécurité sociale invalide (13 ou 15 caractères).", value);
      return { ok: true, value: d };
    }

    case "iban": {
      const d = value.replace(/\s/g, "").toUpperCase();
      if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(d)) return fail("IBAN invalide (ex : FR76…).", value);
      return { ok: true, value: d };
    }

    case "bic": {
      const d = value.replace(/\s/g, "").toUpperCase();
      if (!/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(d)) return fail("BIC invalide (8 ou 11 caractères, ex : BNPAFRPPXXX).", value);
      return { ok: true, value: d };
    }

    case "vin": {
      const d = value.replace(/\s/g, "").toUpperCase();
      if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(d)) return fail("VIN invalide : 17 caractères.", value);
      return { ok: true, value: d };
    }

    case "crypto": {
      if (value.includes(" ") || value.length < 20) return fail("Adresse crypto invalide.", value);
      return { ok: true, value };
    }

    default:
      return { ok: true, value };
  }
}
