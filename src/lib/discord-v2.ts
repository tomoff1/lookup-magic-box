import { z } from "zod";

export const discordV2RequestSchema = z
  .object({
    requestId: z.string().uuid(),
    consent: z.literal(true),
    expectedPriceCredits: z.number().int().min(0).max(10000),
    expectedChargeEmpty: z.boolean(),
  })
  .strict();
export const discordV2SettingsSchema = z
  .object({
    enabled: z.boolean(),
    priceCredits: z.number().int().min(0).max(10000),
    chargeEmpty: z.boolean(),
    requestsPerMinute: z.number().int().min(1).max(600),
  })
  .strict();

export type DiscordV2Profile = {
  userId: string;
  username: string | null;
  displayName: string | null;
  accountCreatedAt: string | null;
  avatarUrl: string | null;
  badges: string[];
};

export type DiscordV2Config = {
  enabled: boolean;
  priceCredits: number;
  chargeEmpty: boolean;
  configured: boolean;
  linkedDiscordId: string | null;
  requestsPerMinute: number;
  availability: { state: "unknown" | "blocked"; reason: string; retryAt: string | null };
};
