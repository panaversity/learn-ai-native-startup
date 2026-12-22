import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";
import { APP_URL, AUTH_URL, OWNER_URL } from "./test/postgres.ts";

export default defineConfig({
  // test/worker.ts is the real worker with a scripted model in place of a paid one.
  plugins: [
    cloudflareTest({
      main: "./test/worker.ts",
      wrangler: { configPath: "./wrangler.jsonc" },
      miniflare: { bindings: { BASE_URL: "https://closebook.test", AUTH_DATABASE_URL: AUTH_URL, AUTH_SECRET: "one-more-made-up-secret-for-tests-only-012345", WHATSAPP_PHONE_ID: "made-up-phone-id", WHATSAPP_APP_SECRET: "made-up-app-secret", WHATSAPP_VERIFY_TOKEN: "made-up-verify-token", WHATSAPP_TOKEN: "made-up-whatsapp-token", DATABASE_URL: APP_URL, OWNER_URL, EVENT_SECRET: "another-made-up-secret-for-tests-only-012345", LINK_SECRET: "made-up-secret-for-tests-only-0123456789" } },
    }),
  ],
  test: { testTimeout: 20_000, globalSetup: ["./test/postgres.ts"],
    // pg-cloudflare rejects a read when we close our own connection. Nothing is lost by it.
    onUnhandledError: (error) => !(error.message === "This socket has been closed." && error.stack?.includes("pg-cloudflare")) },
});
