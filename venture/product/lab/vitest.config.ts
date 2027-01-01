import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [cloudflareTest({ main: "./lab/test-worker.ts", config: "./lab/cloudflare.config.ts" })],
  test: { include: ["lab/*.test.ts"], testTimeout: 20_000 },
});
