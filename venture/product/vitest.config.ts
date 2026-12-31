import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { builtinModules } from "node:module";
import { defineConfig } from "vitest/config";
import { buildScreens } from "./scripts/build-screens.ts";
import { idpPair } from "./test/enterprise/key.ts";
import { APP_URL, AUTH_URL, OWNER_URL } from "./test/postgres.ts";

await buildScreens();
export default defineConfig({
  // test/worker.ts is the real worker with a scripted model in place of a paid one.
  plugins: [
    cloudflareTest({
      main: "./test/worker.ts",
      remoteBindings: false, // no Cloudflare account: a test puts its own numbers where Workers AI would answer
      wrangler: { configPath: "./wrangler.jsonc" },
      miniflare: { bindings: { BASE_URL: "https://closebook.test", AUTH_DATABASE_URL: AUTH_URL, AUTH_SECRET: "one-more-made-up-secret-for-tests-only-012345", SHOP_OPENERS: "*", QUICKBOOKS: "sandbox", SIGN_IN_CHAT: "on", ...idpPair(), SANDBOX_COMPANY: "sandbox-shop", OUR_COMPANY: "closebook-itself", QUICKBOOKS_CLIENT_ID: "made-up-app", QUICKBOOKS_CLIENT_SECRET: "made-up", STRIPE_KEY: "sk_test_made_up", STRIPE_WEBHOOK_SECRET: "whsec_made_up", STRIPE_PRICES: "price_s,price_m,price_l", OPS_SECRET: "yet-another-made-up-secret-for-tests-0123456", WHATSAPP_PHONE_ID: "made-up-phone-id", WHATSAPP_APP_SECRET: "made-up-app-secret", WHATSAPP_VERIFY_TOKEN: "made-up-verify-token", WHATSAPP_TOKEN: "made-up-whatsapp-token", DATABASE_URL: APP_URL, OWNER_URL, CONNECTION_SECRET: "a-fourth-made-up-secret-for-tests-only-01234", EVENT_SECRET: "another-made-up-secret-for-tests-only-012345", LINK_SECRET: "made-up-secret-for-tests-only-0123456789" } },
    }),
  ],
  test: { include: ["test/**/*.test.ts"],
    // The test loader misreads one of samlify's own CommonJS imports. The real bundle doesn't, so bundle it here too.
    deps: { optimizer: { ssr: { enabled: true, include: ["samlify"], rolldownOptions: { external: [/^node:/, ...builtinModules], platform: "node" } } } }, testTimeout: 20_000, setupFiles: ["./test/warm.ts"], globalSetup: ["./test/postgres.ts"],
    // pg-cloudflare rejects a read when we close our own connection. Nothing is lost by it.
    onUnhandledError: (error) => !(error.message === "This socket has been closed." && error.stack?.includes("pg-cloudflare")) },
});
