// Step 23: long work as a task. `start_close` starts the step 19 Workflow with the
// tenant envelope and returns a handle at once; `tasks/get` and the `get_job_status`
// fallback report the same status, for the caller's own company only.

import type { Caller } from "../core/context.js";
import { Refused } from "../core/errors.js";
import { can } from "../core/roles.js";
import type { EventBus } from "../events/events.js";
import { closeEventFor } from "../events/events.js";
import type { CloseState, MonthlyClose } from "../workflow/monthly-close.js";

export type TaskStatus = "working" | "input_required" | "completed" | "failed" | "cancelled";

export type TaskView = {
  taskId: string;
  status: TaskStatus;
  period: string;
  detail: string;
  /** Apps without the Tasks extension poll this tool instead. */
  pollWith: "get_job_status";
};

function statusOf(state: CloseState | null): TaskStatus {
  if (!state) return "working";
  switch (state.status) {
    case "running":
      return "working";
    case "waiting-owner":
    case "waiting-review":
      return "input_required";
    case "done":
      return "completed";
    case "timed-out":
    case "stopped":
      return "failed";
  }
}

function detailOf(state: CloseState | null): string {
  if (!state) return "No close has started for this period yet.";
  if (state.reason) return state.reason;
  switch (state.status) {
    case "running":
      return "The worker is on it.";
    case "waiting-owner":
      return "Waiting for the owner's answers.";
    case "waiting-review":
      return "Waiting for the reviewer's decision.";
    case "done":
      return "Done: the close is delivered.";
    case "timed-out":
      return "The review timed out; the close is not delivered.";
    case "stopped":
      return "Stopped: the person's authority changed mid-run.";
  }
}

/**
 * The task service: the Workflow's stable process id IS the task handle, so a
 * second start finds the first and a task can never close a month twice.
 */
export class Tasks {
  constructor(
    private readonly deps: {
      close: MonthlyClose;
      now: () => Date;
      /** A fresh read of the person's membership, so a removed person can't start work. */
      roleOf?: (userId: string, companyId: string) => Promise<Caller["role"] | null>;
      events?: EventBus;
      newEventId?: () => string;
    },
  ) {}

  async start(caller: Caller, period: string): Promise<TaskView> {
    if (!can(caller.role, "start_close")) throw new Refused("forbidden", `The ${caller.role} role may not start a close.`);
    if (this.deps.roleOf) {
      const role = await this.deps.roleOf(caller.userId, caller.companyId);
      if (!role || !can(role, "start_close")) throw new Refused("forbidden", "Your current role may not start a close.");
    }
    const state = await this.deps.close.start(caller.companyId, period, { userId: caller.userId });
    await this.announce(state);
    return this.view(state, caller.companyId, period);
  }

  /** The same handle the start returned: only the caller's own company can read it. */
  async get(caller: Caller, taskId: string): Promise<TaskView> {
    const expected = `company:${caller.companyId}:close:`;
    // Never confirm that another company's task exists: it is simply not found.
    if (!taskId.startsWith(expected)) throw new Refused("not-found", "No such task for your company.");
    const period = taskId.slice(expected.length);
    return this.getJobStatus(caller, period);
  }

  /** The fallback for apps without the Tasks extension: status by period, same answer. */
  async getJobStatus(caller: Caller, period: string): Promise<TaskView> {
    if (!can(caller.role, "read_books")) throw new Refused("forbidden", `The ${caller.role} role may not read the close.`);
    const state = await this.deps.close.inspect(caller.companyId, period);
    return this.view(state, caller.companyId, period);
  }

  async cancel(caller: Caller, taskId: string): Promise<TaskView> {
    const expected = `company:${caller.companyId}:close:`;
    if (!taskId.startsWith(expected)) throw new Refused("not-found", "No such task for your company.");
    const period = taskId.slice(expected.length);
    if (!can(caller.role, "start_close")) throw new Refused("forbidden", `The ${caller.role} role may not cancel a close.`);
    const state = await this.deps.close.cancel(caller.companyId, period);
    return this.view(state, caller.companyId, period);
  }

  private async announce(state: CloseState): Promise<void> {
    if (!this.deps.events) return;
    const event = closeEventFor(state, this.deps.newEventId?.() ?? `event-${state.period}-${state.updatedAt}`, this.deps.now().toISOString());
    if (event) await this.deps.events.publish(event);
  }

  private view(state: CloseState | null, companyId: string, period: string): TaskView {
    return {
      taskId: `company:${companyId}:close:${period}`,
      status: statusOf(state),
      period,
      detail: detailOf(state),
      pollWith: "get_job_status",
    };
  }
}
