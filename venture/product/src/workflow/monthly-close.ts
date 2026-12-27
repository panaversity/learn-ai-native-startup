// The monthly close as a durable process: steps saved as they run, a stable id
// from company and period, events that move it, and a review that can time out.

import { newCorrelationId } from "../usage/usage.js";
import type { Coordinator } from "./coordinator.js";

export type CloseStep = { name: string; status: "pending" | "done"; attempts: number; result?: unknown; correlationId: string };

export type CloseState = {
  processId: string;
  companyId: string;
  period: string;
  /** One correlation id per job (one company's close for one period), on every line (step 25). */
  correlationId: string;
  status: "running" | "waiting-owner" | "waiting-review" | "done" | "timed-out" | "stopped";
  reason?: string;
  /** Who started it: the person whose authority is re-checked before consequential steps. */
  startedBy?: string;
  steps: CloseStep[];
  events: Array<{ type: string; payload: unknown; at: string; correlationId: string }>;
  startedAt: string;
  updatedAt: string;
};

export interface WorkflowStore {
  load(processId: string): Promise<CloseState | null>;
  save(processId: string, state: CloseState): Promise<void>;
}

export function memoryWorkflowStore(): WorkflowStore {
  const rows = new Map<string, CloseState>();
  return {
    async load(processId) {
      const state = rows.get(processId);
      return state ? structuredClone(state) : null;
    },
    async save(processId, state) {
      rows.set(processId, structuredClone(state));
    },
  };
}

export type CloseSteps = {
  reconcile: (state: CloseState) => Promise<unknown>;
  postMatches: (state: CloseState) => Promise<unknown>;
  collectExceptions: (state: CloseState) => Promise<unknown>;
  deliverReports: (state: CloseState) => Promise<unknown>;
};

export class MonthlyClose {
  constructor(
    private readonly deps: {
      store: WorkflowStore;
      now: () => Date;
      coordinator?: Coordinator;
      reviewTimeoutMs?: number;
      steps: CloseSteps;
      /** The current membership, read fresh: a person removed mid-run can't approve. */
      authority?: (person: { userId: string; companyId: string }) => Promise<boolean>;
      /** The paid check: refuses an unpaid company before the first step runs. */
      paidCheck?: (companyId: string) => Promise<void>;
    },
  ) {}

  processId(companyId: string, period: string): string {
    return `company:${companyId}:close:${period}`;
  }

  async inspect(companyId: string, period: string): Promise<CloseState | null> {
    return this.deps.store.load(this.processId(companyId, period));
  }

  async start(companyId: string, period: string, actor?: { userId: string }): Promise<CloseState> {
    const processId = this.processId(companyId, period);
    // The deepest guard: no Workflow step runs for a company whose plan is not paid.
    if (this.deps.paidCheck) await this.deps.paidCheck(companyId);
    let state = await this.deps.store.load(processId);
    if (!state) {
      const at = this.deps.now().toISOString();
      state = {
        processId,
        companyId,
        period,
        correlationId: newCorrelationId(),
        status: "running",
        steps: [],
        events: [],
        startedAt: at,
        updatedAt: at,
        ...(actor ? { startedBy: actor.userId } : {}),
      };
      await this.deps.store.save(processId, state);
    }
    if (state.status !== "running") return state;
    if (await this.stopped(companyId)) return state;

    await this.runStep(state, "reconcile", () => this.deps.steps.reconcile(state));
    if (await this.stopped(companyId)) return state;
    await this.runStep(state, "post_matches", () => this.deps.steps.postMatches(state));
    if (await this.stopped(companyId)) return state;
    await this.runStep(state, "collect_exceptions", () => this.deps.steps.collectExceptions(state));

    state.status = "waiting-owner";
    state.updatedAt = this.deps.now().toISOString();
    await this.deps.store.save(processId, state);
    return state;
  }

  /** The owner's answers move it on. Only from waiting-owner: a repeat changes nothing. */
  async ownerAnswered(companyId: string, period: string, answer: string): Promise<CloseState | null> {
    const state = await this.deps.store.load(this.processId(companyId, period));
    if (!state || state.status !== "waiting-owner") return state;
    state.events.push({ type: "owner_answered", payload: answer, at: this.deps.now().toISOString(), correlationId: state.correlationId });
    state.status = "waiting-review";
    state.updatedAt = this.deps.now().toISOString();
    await this.deps.store.save(state.processId, state);
    return state;
  }

  /**
   * The reviewer's decision. Approved delivers the reports; rejected goes back for
   * answers. Authority is re-checked when the action happens, not when the work started:
   * a reviewer removed or demoted mid-run stops the close with a clear reason.
   */
  async reviewed(companyId: string, period: string, decision: "approved" | "rejected", reviewer?: { userId: string }): Promise<CloseState | null> {
    const state = await this.deps.store.load(this.processId(companyId, period));
    if (!state || state.status !== "waiting-review") return state;
    if (decision === "approved" && reviewer && this.deps.authority) {
      const allowed = await this.deps.authority({ userId: reviewer.userId, companyId });
      if (!allowed) {
        state.status = "stopped";
        state.reason = "The reviewer was removed or demoted mid-run; the close is not delivered.";
        state.updatedAt = this.deps.now().toISOString();
        await this.deps.store.save(state.processId, state);
        return state;
      }
    }
    state.events.push({ type: "close_reviewed", payload: decision, at: this.deps.now().toISOString(), correlationId: state.correlationId });
    if (decision === "rejected") {
      state.status = "waiting-owner";
      state.reason = "The reviewer rejected the close; more answers are needed.";
    } else {
      await this.runStep(state, "deliver_reports", () => this.deps.steps.deliverReports(state));
      state.status = "done";
      delete state.reason;
    }
    state.updatedAt = this.deps.now().toISOString();
    await this.deps.store.save(state.processId, state);
    return state;
  }

  /** A customer's cancel stops the process; a finished close is never rewritten. */
  async cancel(companyId: string, period: string): Promise<CloseState | null> {
    const state = await this.deps.store.load(this.processId(companyId, period));
    if (!state) return null;
    if (state.status === "done") return state;
    state.status = "stopped";
    state.reason = "Cancelled by the customer.";
    state.updatedAt = this.deps.now().toISOString();
    await this.deps.store.save(state.processId, state);
    return state;
  }

  /** A review that never comes ends the process with a clear state, not a stuck one. */
  async expireReview(companyId: string, period: string): Promise<CloseState | null> {
    const state = await this.deps.store.load(this.processId(companyId, period));
    if (!state || state.status !== "waiting-review") return state;
    const waited = this.deps.now().getTime() - new Date(state.updatedAt).getTime();
    if (waited < (this.deps.reviewTimeoutMs ?? 0)) return state;
    state.status = "timed-out";
    state.reason = `The reviewer did not answer within ${Math.round((this.deps.reviewTimeoutMs ?? 0) / 60000)} minute(s); the close is not delivered.`;
    state.updatedAt = this.deps.now().toISOString();
    await this.deps.store.save(state.processId, state);
    return state;
  }

  private async stopped(companyId: string): Promise<boolean> {
    return this.deps.coordinator ? this.deps.coordinator.isStopped(companyId) : false;
  }

  private async runStep(state: CloseState, name: string, run: () => Promise<unknown>): Promise<void> {
    let step = state.steps.find((s) => s.name === name);
    if (!step) {
      step = { name, status: "pending", attempts: 0, correlationId: state.correlationId };
      state.steps.push(step);
    }
    if (step.status === "done") return; // a saved step never runs twice
    step.attempts += 1;
    step.result = await run();
    step.status = "done";
    state.updatedAt = this.deps.now().toISOString();
    await this.deps.store.save(state.processId, state);
  }
}
