import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

/**
 * Renvoie l'adresse publique du site tel que le visiteur l'a ouverte.
 * lookupdb.org et breachscan.bio servent le même site : chaque domaine
 * doit donc déclarer ses propres adresses à Google.
 */
export const getSiteOrigin = createServerFn({ method: "GET" }).handler(async () => {
  const request = getRequest();
  const url = new URL(request.url);

  // Dans l'aperçu local, le vrai nom de domaine arrive par x-forwarded-host.
  const host =
    url.hostname === "localhost" || url.hostname === "127.0.0.1"
      ? request.headers.get("x-forwarded-host") || url.host
      : url.host;

  // www.lookupdb.org et lookupdb.org sont la même page : on garde la version courte.
  const bare = host.replace(/^www\./i, "");

  return `https://${bare}`;
});
