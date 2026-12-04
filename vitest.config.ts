import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: [
      "src/lib/discord-v2-provider.test.ts",
      "src/lib/discord-v2.functions.test.ts",
      "src/lib/admin-suspension.test.ts",
      "src/lib/signup-guard.test.ts",
      "src/lib/loyalty.test.ts",
      "src/lib/member-tools.test.ts",
      "src/lib/discord-return.test.ts",
      "src/lib/reviews.test.ts",
      "src/lib/provider-status.test.ts",
      "src/lib/api-keys.test.ts",
      "src/lib/temp-api-keys.test.ts",
      "src/lib/fallback-connectors.test.ts",
      "src/lib/public-api.test.ts",
    ],
  },
});
