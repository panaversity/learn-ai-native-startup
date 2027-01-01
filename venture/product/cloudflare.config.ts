// Why: the one file that says what this Worker is, in each place it runs. `cf` reads it to run, check and deploy.
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { bindings, defineConfig, exports, triggers } from "cf/config";

/** All that differs between the two places. The rest is the same by construction, and every name starts with the Worker's own. */
const PLACES = {
  // Made-up data only. Also what `npm run dev`, the demo and the tests run.
  staging: { name: "closebook-staging", calls: "1001", baseUrl: "http://localhost:8787", emailFrom: "closebook@example.com" },
  // Real shops. Deploy it only as docs/deploy.md says.
  live: { name: "closebook-prod", calls: "1002", baseUrl: "", emailFrom: "" },
};

/**
 * Secrets the Worker can do without: payments, WhatsApp and the like. A secret named below must exist or `cf deploy` stops, so
 * these are named only on our own computer, where a secret that isn't named never reaches the Worker. A deploy leaves them as they are.
 */
const EXTRAS = ["ANTHROPIC_API_KEY", "SHOP_OPENERS", "WHATSAPP_APP_SECRET", "WHATSAPP_VERIFY_TOKEN", "WHATSAPP_TOKEN", "STRIPE_KEY", "STRIPE_WEBHOOK_SECRET", "QUICKBOOKS_CLIENT_ID", "QUICKBOOKS_CLIENT_SECRET", "LOCAL_EMBEDDER_URL"];

/** `cf build` and `cf deploy` without a mode mean "production". Real shops must be meant, so that word is refused and the place is said. */
function placeOf(mode: string | undefined) {
  if (mode === "live") return PLACES.live;
  if (!mode || mode === "staging" || mode === "development" || mode === "test") return PLACES.staging;
  throw new Error(`Say which place: --mode staging, or --mode live for real shops. This was "${mode}"`);
}

export default defineConfig(({ mode }) => {
  const { name, calls, baseUrl, emailFrom } = placeOf(mode);
  const durable = (exportName: string) => bindings.durableObject({ worker: name, exportName });
  const workflow = (what: string, exportName: string) => bindings.workflow({ name: `${name}-${what}`, worker: name, exportName });
  // What .dev.vars says on our own computer. Cloudflare's tools take only secrets from it, so its settings are put in here.
  const file = `${process.env.DEMO_DIR ?? "."}/.dev.vars`;
  const local: Record<string, string | undefined> = mode === "development" && existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {};
  const texts = {
    PI_MODEL: "claude-sonnet-5-5",
    CLOUDFLARE_ACCOUNT_ID: "",
    CLOUDFLARE_GATEWAY_ID: "",
    SIGN_IN_CHAT: "", // "on" lets an accountant allow an AI app to sign. Off: months are signed on our page only. docs/long-work.md
    LEARNING: "", // "on" only after the founder dated docs/learning-rules.md
    QUICKBOOKS: "", // "sandbox" or "production". Empty: nobody can connect it. docs/quickbooks.md
    OUR_COMPANY: "", // the ID of our own company here, for our own workers. Empty: they don't run. docs/internal-workers.md
    SANDBOX_COMPANY: "", // a shop with made-up data that starts again each night. docs/sandbox.md
    BASE_URL: baseUrl, // the public address, once there is one
    EMAIL_FROM: emailFrom,
    ALERT_EMAIL: "", // who is woken when something is wrong. Empty: it only goes in the log
    STRIPE_PRICES: "",
    STRIPE_LIVE: "",
    WHATSAPP_PHONE_ID: "",
    WHATSAPP_TEMPLATE: "message_waiting",
    WHATSAPP_LANGUAGE: "en",
    GRAPH_VERSION: "v26.0",
    PRIVACY_FILTER_URL: "", // only on our own computer. In the cloud it is a container: docs/personal-data-flows.md
  };
  const sqlite = exports.durableObject({ storage: "sqlite" });
  return {
    worker: {
      name,
      entrypoint: "src/index.ts" as unknown as typeof import("./src/index.ts"), // a path. The type lets a test call the Worker
      compatibilityDate: "2026-12-15",
      // No public URL: docs/deploy.md says what must be true before there is one.
      workersDev: false,
      // No line per request: an address can hold a signed link. We log what we choose to, in src/log.ts and src/mcp.ts.
      observability: { enabled: true, logs: { enabled: true, invocationLogs: false } },
      triggers: [
        // 06:00 UTC: start the closes that are due. Every ten minutes: send events a crash left behind.
        triggers.scheduled({ schedule: "0 6 * * *" }),
        triggers.scheduled({ schedule: "*/10 * * * *" }),
        triggers.queue({ name: `${name}-events`, maxBatchTimeout: 0, maxRetries: 5, deadLetterQueue: `${name}-events-failed` }),
        triggers.queue({ name: `${name}-events-failed`, maxBatchTimeout: 0, maxRetries: 100 }),
      ],
      env: {
        ...Object.fromEntries(Object.entries(texts).map(([key, value]) => [key, bindings.text(local[key] ?? value)])) as Record<keyof typeof texts, ReturnType<typeof bindings.text<string>>>,
        AI: bindings.ai({}), // turns documents into numbers: src/search/embed.ts
        EMAIL: bindings.sendEmail({}),
        CALLS: bindings.rateLimit({ namespace: calls, simple: { limit: 240, period: 60 } }), // how often one person's apps may call in a minute
        RECEIPTS: bindings.r2({ name: `${name}-receipts` }),
        EVENTS: bindings.queue({ name: `${name}-events` }),
        CLOSEBOOK_WORKER: durable("CloseBookWorker"),
        COORDINATOR: durable("Coordinator"),
        REVIEW_DRAFTS: durable("ReviewDrafts"),
        MONTHLY_CLOSE: workflow("monthly-close", "MonthlyClose"),
        READ_DOCUMENT: workflow("read-document", "ReadDocument"),
        DREAM: workflow("dream", "Dream"),
        // Without one of these `cf deploy` stops.
        DATABASE_URL: bindings.secret(),
        AUTH_DATABASE_URL: bindings.secret(),
        LINK_SECRET: bindings.secret(),
        EVENT_SECRET: bindings.secret(),
        CONNECTION_SECRET: bindings.secret(),
        AUTH_SECRET: bindings.secret(),
        OPS_SECRET: bindings.secret(),
        CLOUDFLARE_API_KEY: bindings.secret(),
        ...Object.fromEntries(EXTRAS.filter((extra) => local[extra]).map((extra) => [extra, bindings.secret()])),
      },
      exports: {
        CloseBookWorker: sqlite,
        Coordinator: sqlite,
        ReviewDrafts: sqlite,
        MonthlyClose: exports.workflow({ name: `${name}-monthly-close` }),
        ReadDocument: exports.workflow({ name: `${name}-read-document` }),
        Dream: exports.workflow({ name: `${name}-dream` }),
      },
    },
  };
});
