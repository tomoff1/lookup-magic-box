export type ModuleState = "ok" | "degraded" | "down" | "unknown";

/** Classe le dernier statut technique d'une source en état public. */
export function classifyStatus(status: string | null | undefined): ModuleState {
  if (!status) return "unknown";
  if (status.startsWith("OK")) return "ok";
  if (/HTTP 40[13]|clé/i.test(status)) return "down";
  if (/invalide|refusée|timeout|lent/i.test(status)) return "degraded";
  return "down";
}

/** Un module est opérationnel si au moins une source répond. */
export function combineStates(states: ModuleState[]): ModuleState {
  if (states.includes("ok")) return "ok";
  if (states.includes("degraded")) return "degraded";
  if (states.includes("down")) return "down";
  return "unknown";
}
