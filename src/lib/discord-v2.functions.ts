import { createServerFn } from "@tanstack/react-start";
import { requireActiveAccount } from "./account-auth";
import { discordV2RequestSchema, discordV2SettingsSchema } from "./discord-v2";

export const getDiscordV2Config = createServerFn({ method: "GET" })
  .middleware([requireActiveAccount])
  .handler(async ({ context }) => {
    const { readDiscordV2Config } = await import("./discord-v2-store.server");
    return readDiscordV2Config(context.userId);
  });

export const getDiscordV2Admin = createServerFn({ method: "GET" })
  .middleware([requireActiveAccount])
  .handler(async ({ context }) => {
    const admin = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (admin.error || !admin.data) throw new Error("Accès refusé.");
    const { readDiscordV2Config } = await import("./discord-v2-store.server");
    const { linkedDiscordId: _, ...config } = await readDiscordV2Config();
    return config;
  });

export const saveDiscordV2Settings = createServerFn({ method: "POST" })
  .middleware([requireActiveAccount])
  .inputValidator((input: unknown) => discordV2SettingsSchema.parse(input))
  .handler(async ({ context, data }) => {
    const admin = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (admin.error || !admin.data) throw new Error("Accès refusé.");
    const { updateDiscordV2Settings } = await import("./discord-v2-store.server");
    await updateDiscordV2Settings(data);
    return { ok: true as const };
  });

export const runDiscordV2 = createServerFn({ method: "POST" })
  .middleware([requireActiveAccount])
  .inputValidator((input: unknown) => discordV2RequestSchema.parse(input))
  .handler(async ({ context, data }) => {
    const store = await import("./discord-v2-store.server");
    const provider = await import("./discord-v2-provider.server");
    const config = await store.readDiscordV2Config(context.userId);
    if (!config.enabled) throw new Error("Discord V2 est désactivé.");
    if (!config.configured) throw new Error("Discord V2 attend sa configuration serveur.");
    if (!config.linkedDiscordId)
      throw new Error("Relie et vérifie ton compte Discord avant cette consultation.");
    // The browser cannot supply a target, an endpoint or a charge amount.
    await store.reserveDiscordV2(
      context.userId,
      data.requestId,
      config.linkedDiscordId,
      data.expectedPriceCredits,
      data.expectedChargeEmpty,
    );
    let response: Awaited<ReturnType<typeof provider.fetchDiscordV2Profile>>;
    try {
      response = await provider.fetchDiscordV2Profile(config.linkedDiscordId, data.requestId);
    } catch (error) {
      // Refund first, even if persisting provider cooldown subsequently fails.
      await store.finishDiscordV2(context.userId, data.requestId, false, false);
      if (error instanceof provider.DiscordV2ProviderError) {
        await store.pauseDiscordV2(error.retryAt).catch(() => undefined);
        throw new Error(error.message);
      }
      throw new Error("La recherche n’a pas abouti. Aucun crédit facturé.");
    }
    // Finalization revalidates the active account, module and linked identity.
    const result = await store.finishDiscordV2(
      context.userId,
      data.requestId,
      true,
      response.profile !== null,
    );
    await store.pauseDiscordV2(response.blockedUntil).catch(() => undefined);
    if (!result.allowed)
      throw new Error("Cette consultation n’est plus autorisée. Actualise le module.");
    return {
      profile: response.profile,
      creditsLeft: result.creditsLeft,
      chargedCredits: result.chargedCredits,
    };
  });
