import { beforeEach, test, vi } from "vitest";
import assert from "node:assert/strict";
import type { DiscordV2Config, DiscordV2Profile } from "./discord-v2";

const activeAccountMiddleware = { name: "requireActiveAccount" };
const events: string[] = [];
const store = {
  readDiscordV2Config: vi.fn(),
  updateDiscordV2Settings: vi.fn(),
  reserveDiscordV2: vi.fn(),
  finishDiscordV2: vi.fn(),
  pauseDiscordV2: vi.fn(),
};
class ProviderError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly retryAt: string | null = null,
  ) {
    super(message);
  }
}
const fetchProfile = vi.fn();
const rpc = vi.fn();
const context = { userId: "98d53ce9-b02b-4812-ad46-6f5ef2640427", supabase: { rpc } };
type Invocation = { context: typeof context; data?: unknown };
type Handler = (args: Invocation) => Promise<unknown>;
type TestFunction = Handler & { middlewares: unknown[] };

vi.doMock("./account-auth", () => ({ requireActiveAccount: activeAccountMiddleware }));
vi.doMock("./discord-v2-store.server", () => store);
vi.doMock("./discord-v2-provider.server", () => ({
  fetchDiscordV2Profile: fetchProfile,
  DiscordV2ProviderError: ProviderError,
}));
vi.doMock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validator: ((input: unknown) => unknown) | undefined;
    let middlewares: unknown[] = [];
    const builder = {
      middleware: (value: unknown[]) => {
        middlewares = value;
        return builder;
      },
      inputValidator: (value: (input: unknown) => unknown) => {
        validator = value;
        return builder;
      },
      handler: (handler: Handler) =>
        Object.assign(
          async (args: Invocation) => {
            const data = validator ? validator(args.data) : args.data;
            return handler({ ...args, data });
          },
          { middlewares },
        ),
    };
    return builder;
  },
}));

const functions = await import("./discord-v2.functions");
const configFn = functions.getDiscordV2Config as unknown as TestFunction;
const adminFn = functions.getDiscordV2Admin as unknown as TestFunction;
const settingsFn = functions.saveDiscordV2Settings as unknown as TestFunction;
const run = functions.runDiscordV2 as unknown as TestFunction;
const linkedId = "372116843129933824";
const request = {
  requestId: "d85ec744-9c55-43fd-ab54-8217642827c9",
  consent: true,
  expectedPriceCredits: 4,
  expectedChargeEmpty: false,
};
const settings = { enabled: true, priceCredits: 4, chargeEmpty: false, requestsPerMinute: 120 };
const config: DiscordV2Config = {
  ...settings,
  configured: true,
  linkedDiscordId: linkedId,
  availability: { state: "unknown", reason: "Pas de route de santé documentée.", retryAt: null },
};
const profile: DiscordV2Profile = {
  userId: linkedId,
  username: "authorized-account",
  displayName: "Compte autorisé",
  accountCreatedAt: "2017-10-23T12:00:00.000Z",
  avatarUrl: null,
  badges: [],
};
const retryAt = "2026-12-04T12:01:00.000Z";

beforeEach(() => {
  vi.resetAllMocks();
  events.length = 0;
  rpc.mockResolvedValue({ data: true, error: null });
  store.readDiscordV2Config.mockResolvedValue({ ...config });
  store.updateDiscordV2Settings.mockResolvedValue(undefined);
  store.reserveDiscordV2.mockResolvedValue(undefined);
  store.finishDiscordV2.mockImplementation(async () => {
    events.push("finish");
    return { creditsLeft: 16, chargedCredits: 4, allowed: true };
  });
  store.pauseDiscordV2.mockImplementation(async () => {
    events.push("pause");
  });
  fetchProfile.mockResolvedValue({ profile, blockedUntil: null });
});

function assertNoProviderWork() {
  assert.equal(store.reserveDiscordV2.mock.calls.length, 0);
  assert.equal(fetchProfile.mock.calls.length, 0);
  assert.equal(store.finishDiscordV2.mock.calls.length, 0);
}

test("toutes les fonctions V2 utilisent le middleware de compte actif", () => {
  for (const fn of [configFn, adminFn, settingsFn, run]) {
    assert.deepEqual(fn.middlewares, [activeAccountMiddleware]);
  }
});

test("la lecture membre ne charge que sa propre configuration", async () => {
  assert.deepEqual(await configFn({ context }), config);
  assert.deepEqual(store.readDiscordV2Config.mock.calls, [[context.userId]]);
  assert.equal(rpc.mock.calls.length, 0);
  assertNoProviderWork();
});

for (const authorization of [
  { label: "un membre ordinaire", response: { data: false, error: null } },
  { label: "un rôle inconnu", response: { data: null, error: null } },
  {
    label: "une erreur de vérification du rôle",
    response: { data: true, error: { message: "unavailable" } },
  },
]) {
  test(`les réglages administrateur sont refusés pour ${authorization.label}`, async () => {
    rpc.mockResolvedValue(authorization.response);
    await assert.rejects(adminFn({ context }), /Accès refusé/);
    await assert.rejects(settingsFn({ context, data: settings }), /Accès refusé/);
    assert.equal(store.readDiscordV2Config.mock.calls.length, 0);
    assert.equal(store.updateDiscordV2Settings.mock.calls.length, 0);
    assertNoProviderWork();
  });
}

test("un administrateur lit les réglages sans recevoir un identifiant lié", async () => {
  const { linkedDiscordId: _, ...expected } = config;
  assert.deepEqual(await adminFn({ context }), expected);
  assert.deepEqual(rpc.mock.calls, [["has_role", { _user_id: context.userId, _role: "admin" }]]);
  assert.deepEqual(store.readDiscordV2Config.mock.calls, [[]]);
});

test("un administrateur enregistre uniquement les réglages validés", async () => {
  assert.deepEqual(await settingsFn({ context, data: settings }), { ok: true });
  assert.deepEqual(store.updateDiscordV2Settings.mock.calls, [[settings]]);
  await assert.rejects(settingsFn({ context, data: { ...settings, apiKey: "browser-value" } }));
  assert.equal(store.updateDiscordV2Settings.mock.calls.length, 1);
});

for (const invalid of [
  { ...request, consent: false },
  { requestId: request.requestId, expectedPriceCredits: 4, expectedChargeEmpty: false },
  { ...request, userId: "999999999999999999" },
  { ...request, endpoint: "https://example.test/other" },
  { ...request, query: "someone-else" },
  { ...request, expectedPriceCredits: -1 },
  { ...request, requestId: "not-an-idempotency-key" },
]) {
  test(`une requête V2 non consentie ou libre est rejetée (${JSON.stringify(invalid)})`, async () => {
    await assert.rejects(run({ context, data: invalid }));
    assert.equal(store.readDiscordV2Config.mock.calls.length, 0);
    assertNoProviderWork();
  });
}

for (const unavailable of [
  { label: "désactivé", value: { ...config, enabled: false }, error: /désactivé/ },
  {
    label: "sans secret serveur",
    value: { ...config, configured: false },
    error: /configuration serveur/,
  },
  {
    label: "sans compte Discord lié",
    value: { ...config, linkedDiscordId: null },
    error: /Relie et vérifie/,
  },
]) {
  test(`aucune réservation ni requête fournisseur pour un module ${unavailable.label}`, async () => {
    store.readDiscordV2Config.mockResolvedValue(unavailable.value);
    await assert.rejects(run({ context, data: request }), unavailable.error);
    assertNoProviderWork();
  });
}

test("un échec de lecture de configuration bloque tout appel facturable", async () => {
  store.readDiscordV2Config.mockRejectedValue(new Error("Migration absente"));
  await assert.rejects(run({ context, data: request }), /Migration absente/);
  assertNoProviderWork();
});

test("une réservation refusée empêche tout appel fournisseur et toute finalisation", async () => {
  store.reserveDiscordV2.mockRejectedValue(new Error("Crédits insuffisants"));
  await assert.rejects(run({ context, data: request }), /Crédits insuffisants/);
  assert.deepEqual(store.reserveDiscordV2.mock.calls, [
    [context.userId, request.requestId, linkedId, 4, false],
  ]);
  assert.equal(fetchProfile.mock.calls.length, 0);
  assert.equal(store.finishDiscordV2.mock.calls.length, 0);
});

test("une erreur fournisseur rembourse avant de persister son délai de reprise", async () => {
  fetchProfile.mockRejectedValue(
    new ProviderError("RATE_LIMITED", "Limite fournisseur atteinte.", retryAt),
  );
  await assert.rejects(run({ context, data: request }), /Limite fournisseur atteinte/);
  assert.deepEqual(store.finishDiscordV2.mock.calls, [
    [context.userId, request.requestId, false, false],
  ]);
  assert.deepEqual(store.pauseDiscordV2.mock.calls, [[retryAt]]);
  assert.deepEqual(events, ["finish", "pause"]);
});

test("une panne de persistance du délai ne précède jamais le remboursement", async () => {
  fetchProfile.mockRejectedValue(new ProviderError("QUOTA_EXCEEDED", "Quota épuisé.", retryAt));
  store.pauseDiscordV2.mockImplementation(async () => {
    events.push("pause-failed");
    throw new Error("Échec du délai");
  });
  await assert.rejects(run({ context, data: request }), /Quota épuisé/);
  assert.deepEqual(store.finishDiscordV2.mock.calls, [
    [context.userId, request.requestId, false, false],
  ]);
  assert.deepEqual(events, ["finish", "pause-failed"]);
});

test("une exception inattendue rembourse sans exposer de détails techniques", async () => {
  fetchProfile.mockRejectedValue(new Error("upstream body with private fields"));
  await assert.rejects(
    run({ context, data: request }),
    /^Error: La recherche n’a pas abouti\. Aucun crédit facturé\.$/,
  );
  assert.deepEqual(store.finishDiscordV2.mock.calls, [
    [context.userId, request.requestId, false, false],
  ]);
  assert.equal(store.pauseDiscordV2.mock.calls.length, 0);
});

test("le succès utilise uniquement l’identité liée puis finalise avant de livrer", async () => {
  const actual = await run({ context, data: request });
  assert.deepEqual(fetchProfile.mock.calls, [[linkedId, request.requestId]]);
  assert.deepEqual(store.finishDiscordV2.mock.calls, [
    [context.userId, request.requestId, true, true],
  ]);
  assert.deepEqual(actual, { profile, creditsLeft: 16, chargedCredits: 4 });
});

test("une erreur de persistance du délai ne masque pas un résultat déjà facturé", async () => {
  fetchProfile.mockResolvedValue({ profile, blockedUntil: retryAt });
  store.pauseDiscordV2.mockRejectedValue(new Error("Échec du délai"));
  assert.deepEqual(await run({ context, data: request }), {
    profile,
    creditsLeft: 16,
    chargedCredits: 4,
  });
  assert.deepEqual(store.finishDiscordV2.mock.calls, [
    [context.userId, request.requestId, true, true],
  ]);
  assert.deepEqual(store.pauseDiscordV2.mock.calls, [[retryAt]]);
});

test("un profil vide est finalisé sans résultat et garde la facturation décidée en base", async () => {
  fetchProfile.mockResolvedValue({ profile: null, blockedUntil: retryAt });
  store.finishDiscordV2.mockResolvedValue({ creditsLeft: 20, chargedCredits: 0, allowed: true });
  assert.deepEqual(await run({ context, data: request }), {
    profile: null,
    creditsLeft: 20,
    chargedCredits: 0,
  });
  assert.deepEqual(store.finishDiscordV2.mock.calls, [
    [context.userId, request.requestId, true, false],
  ]);
  assert.deepEqual(store.pauseDiscordV2.mock.calls, [[retryAt]]);
});

test("une révocation durant l’appel interdit de livrer le profil obtenu", async () => {
  store.finishDiscordV2.mockResolvedValue({ creditsLeft: 20, chargedCredits: 0, allowed: false });
  await assert.rejects(run({ context, data: request }), /consultation n’est plus autorisée/);
  assert.deepEqual(store.finishDiscordV2.mock.calls, [
    [context.userId, request.requestId, true, true],
  ]);
});

test("une finalisation interrompue interdit de livrer le profil", async () => {
  store.finishDiscordV2.mockRejectedValue(new Error("Finalisation indisponible"));
  await assert.rejects(run({ context, data: request }), /Finalisation indisponible/);
  assert.equal(store.pauseDiscordV2.mock.calls.length, 0);
});
