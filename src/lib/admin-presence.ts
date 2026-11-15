export type AdminStatus = { site: boolean; telegram: boolean };

export function parseAdminStatus(value: unknown): AdminStatus {
  if (!value || typeof value !== "object") return { site: false, telegram: false };
  const data = value as Record<string, unknown>;
  return { site: data.site === true, telegram: data.telegram === true };
}

export function adminStatusText(status: AdminStatus, lang: "fr" | "en") {
  if (status.site && status.telegram) return lang === "fr" ? "Admin en ligne · site + Telegram" : "Admin online · website + Telegram";
  if (status.site) return lang === "fr" ? "Admin en ligne · site" : "Admin online · website";
  if (status.telegram) return lang === "fr" ? "Admin en ligne · Telegram" : "Admin online · Telegram";
  return lang === "fr" ? "Admin hors ligne" : "Admin offline";
}