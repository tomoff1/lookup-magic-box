export function assertActiveAccount(profile: { banned: boolean } | null) {
  if (!profile) throw new Error("Profil introuvable.");
  if (profile.banned) throw new Error("Votre compte est suspendu.");
}

export function privateQueryKey(scope: string, userId: string, ...filters: unknown[]) {
  return [scope, userId, ...filters];
}

export function assertBanTarget(actorId: string, targetId: string, banned: boolean) {
  if (banned && actorId === targetId) throw new Error("Vous ne pouvez pas suspendre votre propre compte.");
}

/** Un administrateur ne peut pas s'attribuer lui-même des crédits, quotas ou cadeaux. */
export function assertNotSelfGrant(actorId: string, targetId: string) {
  if (actorId === targetId) {
    throw new Error("Un administrateur ne peut pas modifier ses propres crédits ou quotas.");
  }
}

const LOGIN_KEY_SUFFIX = /\|ip:[0-9a-f]+$/;

/** Le blocage de connexion est propre à chaque origine : un tiers ne peut pas verrouiller le compte d'un autre. */
export function loginAttemptKey(identifier: string, ipHash: string) {
  return `${identifier.trim().toLowerCase()}|ip:${ipHash.slice(0, 16)}`;
}

export function loginAttemptIdentifier(key: string) {
  return key.replace(LOGIN_KEY_SUFFIX, "");
}
