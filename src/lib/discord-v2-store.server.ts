import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";
import type { DiscordV2Config } from "./discord-v2";

type SettingsRow = {
  id: boolean;
  enabled: boolean;
  price_credits: number;
  charge_empty: boolean;
  requests_per_minute: number;
  blocked_until: string | null;
  updated_at: string;
};
// App-owned schema extension; generated integrations remain untouched.
type V2Database = {
  public: Omit<Database["public"], "Tables" | "Functions"> & {
    Tables: Database["public"]["Tables"] & {
      discord_v2_settings: {
        Row: SettingsRow;
        Insert: Partial<SettingsRow>;
        Update: Partial<SettingsRow>;
        Relationships: [];
      };
    };
    Functions: Database["public"]["Functions"] & {
      discord_v2_cleanup: { Args: Record<string, never>; Returns: number };
      discord_v2_reserve: {
        Args: {
          _user_id: string;
          _request_id: string;
          _discord_id: string;
          _expected_price: number;
          _expected_charge_empty: boolean;
        };
        Returns: { cost: number };
      };
      discord_v2_finish: {
        Args: { _user_id: string; _request_id: string; _success: boolean; _has_result: boolean };
        Returns: { creditsLeft: number; chargedCredits: number; allowed: boolean };
      };
    };
  };
};
const db = supabaseAdmin as unknown as SupabaseClient<V2Database>;

export function reservationError(message: string): Error {
  const messages: Record<string, string> = {
    DISCORD_V2_DISABLED: "Discord V2 est désactivé.",
    DISCORD_V2_ALREADY_REQUESTED:
      "Cette recherche a déjà été reçue. Actualise ton solde avant une nouvelle consultation.",
    DISCORD_V2_PRICE_CHANGED:
      "Le tarif a changé. Vérifie le prix actualisé avant de confirmer à nouveau.",
    DISCORD_V2_ACCOUNT_UNAVAILABLE: "Votre compte est indisponible.",
    DISCORD_V2_ACCOUNT_NOT_LINKED: "Relie et vérifie ton compte Discord avant cette consultation.",
    DISCORD_V2_INSUFFICIENT_CREDITS: "Crédits insuffisants pour cette consultation.",
    DISCORD_V2_DAILY_LIMIT: "Quota journalier de recherches atteint.",
    DISCORD_V2_RATE_LIMIT: "Limite partagée de requêtes atteinte. Réessaie dans une minute.",
    DISCORD_V2_USER_RATE_LIMIT:
      "Trois consultations par minute au maximum. Patiente avant de réessayer.",
    DISCORD_V2_PROVIDER_LIMIT:
      "Les appels fournisseur sont temporairement suspendus. Vérifie la date du prochain essai.",
  };
  const code = Object.keys(messages).find((key) => message.includes(key));
  return new Error(code ? messages[code] : "Discord V2 est momentanément indisponible.");
}

export async function readDiscordV2Config(userId?: string): Promise<DiscordV2Config> {
  // Recovers abandoned credit reservations even after an application restart.
  const cleanup = await db.rpc("discord_v2_cleanup", {});
  if (cleanup.error) throw new Error("Discord V2 attend l’installation de sa migration serveur.");
  const { data: settings, error } = await db
    .from("discord_v2_settings")
    .select("*")
    .eq("id", true)
    .single();
  if (error || !settings) throw new Error("Configuration de Discord V2 indisponible.");
  let linkedDiscordId: string | null = null;
  if (userId) {
    const linked = await db
      .from("member_integrations")
      .select("discord_id")
      .eq("user_id", userId)
      .maybeSingle();
    if (linked.error) throw new Error("Impossible de vérifier le compte Discord lié.");
    linkedDiscordId = linked.data?.discord_id ?? null;
  }
  const blocked = !!settings.blocked_until && Date.parse(settings.blocked_until) > Date.now();
  return {
    enabled: settings.enabled,
    priceCredits: settings.price_credits,
    chargeEmpty: settings.charge_empty,
    requestsPerMinute: settings.requests_per_minute,
    linkedDiscordId,
    configured: !!process.env["DISCORD_V2_API_KEY"]?.trim(),
    availability: {
      state: blocked ? "blocked" : "unknown",
      retryAt: blocked ? settings.blocked_until : null,
      reason: blocked
        ? "Une limite ou une indisponibilité du fournisseur impose une pause."
        : "Arès ne documente aucun endpoint de santé. La disponibilité en temps réel ne peut pas être vérifiée.",
    },
  };
}

export async function reserveDiscordV2(
  userId: string,
  requestId: string,
  discordId: string,
  price: number,
  chargeEmpty: boolean,
) {
  const { data, error } = await db.rpc("discord_v2_reserve", {
    _user_id: userId,
    _request_id: requestId,
    _discord_id: discordId,
    _expected_price: price,
    _expected_charge_empty: chargeEmpty,
  });
  if (error || !data) throw reservationError(error?.message ?? "");
}

export async function finishDiscordV2(
  userId: string,
  requestId: string,
  success: boolean,
  hasResult: boolean,
) {
  const { data, error } = await db.rpc("discord_v2_finish", {
    _user_id: userId,
    _request_id: requestId,
    _success: success,
    _has_result: hasResult,
  });
  const parsed = z
    .object({
      creditsLeft: z.number().int().min(0),
      chargedCredits: z.number().int().min(0),
      allowed: z.boolean(),
    })
    .safeParse(data);
  if (error || !parsed.success)
    throw new Error(
      "Confirmation interrompue. Actualise ton solde avant de réessayer. Une réservation encore en attente sera remboursée après deux minutes, au prochain accès au module.",
    );
  return parsed.data;
}

export async function pauseDiscordV2(until: string | null) {
  if (!until) return;
  // Concurrent failures must never shorten an existing provider cooldown.
  const result = await db
    .from("discord_v2_settings")
    .update({ blocked_until: until })
    .eq("id", true)
    .or(`blocked_until.is.null,blocked_until.lt.${until}`);
  if (result.error) throw new Error("Impossible d’enregistrer la pause du fournisseur.");
}

export async function updateDiscordV2Settings(data: {
  enabled: boolean;
  priceCredits: number;
  chargeEmpty: boolean;
  requestsPerMinute: number;
}) {
  if (data.enabled && !process.env["DISCORD_V2_API_KEY"]?.trim())
    throw new Error("Configure d’abord le secret serveur DISCORD_V2_API_KEY.");
  const result = await db
    .from("discord_v2_settings")
    .update({
      enabled: data.enabled,
      price_credits: data.priceCredits,
      charge_empty: data.chargeEmpty,
      requests_per_minute: data.requestsPerMinute,
      updated_at: new Date().toISOString(),
    })
    .eq("id", true)
    .select("id")
    .single();
  if (result.error || !result.data)
    throw new Error("Les réglages Discord V2 n’ont pas été enregistrés.");
}
