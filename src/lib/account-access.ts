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