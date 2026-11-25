import { providerStatusSchema, type ProviderStatus } from "./provider-status";

const STATUS_URL = "https://lookup2bz.org/api/v1/status";
let cached: { value: ProviderStatus; expiresAt: number } | null = null;
let pending: Promise<ProviderStatus | null> | null = null;

export async function fetchProviderStatus(): Promise<ProviderStatus | null> {
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  if (pending) return pending;
  pending = (async () => {
    try {
      const response = await fetch(STATUS_URL, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(8000),
        redirect: "manual",
      });
      if (!response.ok) return null;
      const result = providerStatusSchema.safeParse(await response.json());
      if (!result.success) return null;
      cached = { value: result.data, expiresAt: Date.now() + 45000 };
      return result.data;
    } catch {
      return null;
    }
  })();
  try {
    return await pending;
  } finally {
    pending = null;
  }
}