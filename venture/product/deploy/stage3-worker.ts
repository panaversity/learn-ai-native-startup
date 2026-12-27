// Stage 3 (reduced): the MonthlyClose Workflow only. No Queue, DLQ, Cron, R2,
// AI Gateway or Neon. The fake ledger is made up, in code.
// Caps live here AND in wrangler.jsonc's limits.steps, so no instance can run away.
//
// The /close/* endpoints are the staging demo's: they need a signed demo session
// (the company comes from it, never from the request body) and a signed,
// expiring, one-time approval token. They refuse everything unless
// DEMO_MODE=staging, so they cannot become the customer door: that is step 20's
// tenant module and Better Auth.

import { WorkflowEntrypoint } from "cloudflare:workers";

export { ConversationDO, CoordinatorDO } from "./stage2-worker.js";
import stage2 from "./stage2-worker.js";
import { handleClose, type CloseWorkflowBinding } from "../src/workflow/close-api.js";
import { memoryMemberships, type Membership } from "../src/tenant/memberships.js";
import { ApprovalService, memoryApprovalStore } from "../src/worker/approvals.js";
import { newCorrelationId } from "../src/usage/usage.js";

interface Stage3Env {
  MONTHLY_CLOSE: CloseWorkflowBinding;
  DEMO_MODE?: string;
  DEMO_SESSION_SECRET?: string;
  APPROVAL_LINK_SECRET?: string;
  DEMO_MEMBERS?: string;
}

type CloseParams = { companyId: string; period: string; correlationId?: string };

const MAX_STEPS = 12; // the code cap; wrangler.jsonc sets the platform cap too
const APPROVAL_TIMEOUT = "60 seconds"; // short on purpose: no instance waits for days

export class MonthlyClose extends WorkflowEntrypoint {
  async run(event: { payload?: CloseParams }, step: any): Promise<unknown> {
    const { companyId, period } = event.payload ?? ({} as CloseParams);
    if (!companyId || !period) throw new Error("companyId and period are required");
    // One correlation id follows this close through every step line and the output (step 25).
    const correlationId = event.payload?.correlationId ?? newCorrelationId();
    const logStep = (step: string, outcome: "done" | "failed") =>
      console.log(JSON.stringify({ companyId, period, step, outcome, correlationId }));

    let used = 0;
    const cap = async (name: string, run: () => Promise<unknown>, config?: unknown) => {
      used += 1;
      if (used > MAX_STEPS) throw new Error(`step cap reached (${MAX_STEPS})`);
      const logged = async () => {
        try {
          const result = await run();
          logStep(name, "done");
          return result;
        } catch (error) {
          logStep(name, "failed");
          throw error;
        }
      };
      return config ? step.do(name, config, logged) : step.do(name, logged);
    };

    // A fake ledger, in code: a made-up company, no external call.
    const ledger = { accounts: [{ code: "5100", name: "Ingredients" }], posted: 0 };
    const reconciled = await cap("reconcile accounts", async () => ({ accounts: ledger.accounts.length }));

    // One failing step, retried: it always throws here, so the retries run and are recorded.
    let flakyFailed = false;
    try {
      await cap(
        "post matches (flaky, retried)",
        async () => {
          throw new Error("fake ledger hiccup");
        },
        { retries: { limit: 2, delay: "1 second", backoff: "constant" } },
      );
    } catch {
      flakyFailed = true;
    }

    await cap("post matches", async () => {
      ledger.posted += 2;
      return { posted: ledger.posted };
    });
    await cap("collect exceptions", async () => ({ question: "is this flour payment a duplicate?" }));

    used += 1;
    if (used > MAX_STEPS) throw new Error(`step cap reached (${MAX_STEPS})`);
    try {
      await step.waitForEvent("wait for the owner's approval", { type: "approval", timeout: APPROVAL_TIMEOUT });
      logStep("wait for the owner's approval", "done");
    } catch (error) {
      logStep("wait for the owner's approval", "failed");
      // The timeout ends the instance with a clear output; nothing waits for days.
      return { companyId, period, correlationId, timedOut: true, reconciled, flakyFailed };
    }

    await cap("deliver reports", async () => ({ delivered: true }));
    return { companyId, period, correlationId, approved: true, reconciled, flakyFailed };
  }
}

// The demo's memberships come from DEMO_MEMBERS (JSON); empty means everyone is refused.
function membersFromEnv(raw: string | undefined): Membership[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as Membership[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// One store per isolate, so a used approval stays used within it. A real deploy
// uses the Durable Object or Neon; the demo does not claim that durability.
const approvalStore = memoryApprovalStore();

async function handleCloseRequest(request: Request, env: Stage3Env): Promise<Response> {
  if (!env.DEMO_SESSION_SECRET || !env.APPROVAL_LINK_SECRET) {
    // Fail closed: no demo without explicit secrets.
    return Response.json({ error: "demo-only", message: "The demo needs DEMO_SESSION_SECRET and APPROVAL_LINK_SECRET." }, { status: 403 });
  }
  const now = () => new Date();
  const memberships = memoryMemberships(membersFromEnv(env.DEMO_MEMBERS));
  const approvals = new ApprovalService({ secret: env.APPROVAL_LINK_SECRET, store: approvalStore, memberships, now });
  return handleClose(new URL(request.url), request, {
    binding: env.MONTHLY_CLOSE,
    demoMode: env.DEMO_MODE,
    sessionSecret: env.DEMO_SESSION_SECRET,
    memberships,
    approvals,
    now,
  });
}

export default {
  async fetch(request: Request, env: Stage3Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/close/")) return handleCloseRequest(request, env);
    return (stage2 as { fetch(request: Request, env: unknown): Promise<Response> }).fetch(request, env);
  },
};
