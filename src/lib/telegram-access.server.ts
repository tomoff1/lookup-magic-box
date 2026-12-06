export type TelegramSiteAccess = "linked" | "not_linked" | "suspended" | "unavailable";

interface AccessQuery {
  select(columns: string): AccessQuery;
  eq(column: string, value: string | number): AccessQuery;
  maybeSingle(): Promise<{ data: Record<string, unknown> | null; error: unknown }>;
}

export interface TelegramAccessDatabase {
  from(table: string): AccessQuery;
}

/** Vérifie la liaison déjà validée par le site, puis l'état actuel du profil. */
export async function getTelegramSiteAccess(
  telegramId: number,
  database: TelegramAccessDatabase,
): Promise<TelegramSiteAccess> {
  try {
    const { data: integration, error: integrationError } = await database
      .from("member_integrations")
      .select("user_id")
      .eq("telegram_id", telegramId)
      .maybeSingle();
    if (integrationError) return "unavailable";
    if (!integration || typeof integration["user_id"] !== "string") return "not_linked";

    const { data: profile, error: profileError } = await database
      .from("profiles")
      .select("banned")
      .eq("id", integration["user_id"])
      .maybeSingle();
    if (profileError) return "unavailable";
    if (!profile || profile["banned"] === true) return "suspended";
    return "linked";
  } catch {
    return "unavailable";
  }
}

/** Sans base, seul l'administrateur configuré conserve le mode secours existant. */
export function canRunTelegramSearch(access: TelegramSiteAccess, isAdmin: boolean): boolean {
  return access === "linked" || (access === "unavailable" && isAdmin);
}
