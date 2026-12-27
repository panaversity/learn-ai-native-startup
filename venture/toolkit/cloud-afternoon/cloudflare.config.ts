// The current cf config shape (verified against cf 1.2.0, 19 Dec 2026):
// the Worker's settings live under `worker`, and its own Durable Object is
// declared as an export. The Worker reaches it at run time through
// ctx.exports.Counter - the loopback binding to its own exports.
import { bindings, defineConfig, exports } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "ledger-desk-toolkit",
    compatibilityDate: "2026-12-19",
    entrypoint,
    exports: {
      Counter: exports.durableObject({ storage: "sqlite" }),
    },
    env: {
      // The Worker's own Neon role (no BYPASSRLS). Its value comes from .dev.vars
      // locally and from Worker secrets when deployed - never from this file.
      APP_DATABASE_URL: bindings.secret(),
    },
  },
});
