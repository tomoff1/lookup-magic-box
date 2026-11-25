import { z } from "zod";
import { classifyStatus, combineStates, type ModuleState } from "./module-status";

const toolSchema = z.object({
  id: z.string(),
  status: z.enum(["online", "degraded", "maintenance", "offline", "unknown"]),
  last_checked_at: z.string().datetime({ offset: true }).nullable(),
});

export const providerStatusSchema = z.object({
  success: z.literal(true),
  checked_at: z.string().datetime({ offset: true }),
  data_updated_at: z.string().datetime({ offset: true }),
  categories: z.array(z.object({ tools: z.array(toolSchema) })),
});

export type ProviderStatus = z.infer<typeof providerStatusSchema>;
export type StatusConnector = {
  category: string;
  url_template: string;
  last_status: string | null;
  last_called_at: string | null;
};
export type PublicModule = { category: string; state: ModuleState; lastCheck: string | null };

export function providerToolId(urlTemplate: string): string | null {
  try {
    const url = new URL(urlTemplate);
    if (!["lookup2bz.org", "api.lookup2bz.org", "api.lookup2bz.xyz"].includes(url.hostname)) return null;
    const endpoint = url.pathname.replace(/^\/api\/v1\//, "").replace(/\/$/, "");
    const aliases: Record<string, string> = { query: "search", "discord/history": "discord" };
    return aliases[endpoint] ?? endpoint;
  } catch {
    return null;
  }
}

export function buildPublicModules(connectors: StatusConnector[], provider: ProviderStatus | null): PublicModule[] {
  const tools = new Map(provider?.categories.flatMap(category => category.tools).map(tool => [tool.id, tool]) ?? []);
  const grouped = new Map<string, { states: ModuleState[]; last: string | null }>();
  for (const connector of connectors) {
    const id = providerToolId(connector.url_template);
    const tool = id === null ? undefined : tools.get(id);
    // Missing or unreachable provider data is not evidence that a module works.
    const state: ModuleState = id === null ? classifyStatus(connector.last_status)
      : tool?.status === "online" ? "ok"
      : tool?.status === "offline" ? "down"
      : tool?.status === "maintenance" || tool?.status === "degraded" ? "degraded" : "unknown";
    const last = id === null ? connector.last_called_at : tool ? tool.last_checked_at ?? provider?.data_updated_at ?? null : null;
    const entry = grouped.get(connector.category) ?? { states: [], last: null };
    entry.states.push(state);
    if (last && (!entry.last || last > entry.last)) entry.last = last;
    grouped.set(connector.category, entry);
  }
  return [...grouped].map(([category, entry]) => ({ category, state: combineStates(entry.states), lastCheck: entry.last }))
    .sort((a, b) => a.category.localeCompare(b.category));
}