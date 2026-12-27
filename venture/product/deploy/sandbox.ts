// The sandbox's nightly reset, as a Cron Trigger on the staging Worker.
//
// This is the deploy-time shell around the tested core in src/sandbox/:
//   resetSandbox(store) deletes the sandbox company's rows and seeds the made-up world.
// The store here is the staging database, and the sandbox company is a constant
// (SANDBOX_COMPANY_ID), so no request can point the reset at a customer's rows.
//
// To run it, the founder adds to wrangler.pi.jsonc:
//   "triggers": { "crons": ["0 3 * * *"] }        // 03:00 UTC every night
//   "main": "deploy/sandbox.ts" for a dedicated Worker, or the scheduled() below
//   into the staging worker's entry.
// The Neon-backed SandboxStore is written where the staging database is wired
// (deploy/pi-worker.ts already holds the door's Neon stores); it is not written
// here because it cannot be verified without the founder's staging deploy.

import { resetSandbox, type SandboxStore } from "../src/sandbox/index.js";

export type SandboxEnv = {
  /** Set by the staging shell: a store limited to the sandbox company by RLS. */
  SANDBOX_STORE?: SandboxStore;
};

export default {
  async scheduled(_event: unknown, env: SandboxEnv): Promise<void> {
    if (!env.SANDBOX_STORE) {
      // Never guess a store: an unconfigured Cron does nothing rather than touching rows.
      console.warn("sandbox reset skipped: SANDBOX_STORE is not configured");
      return;
    }
    const result = await resetSandbox(env.SANDBOX_STORE);
    console.log(`sandbox reset: ${result.entries} entries, ${result.questions} questions at ${result.resetAt}`);
  },
};
