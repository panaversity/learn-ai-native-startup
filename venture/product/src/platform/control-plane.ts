// Step 29: the control plane. Workers are versioned definitions with a lifecycle;
// assignments are routed to an active worker and charged to one worker and one company.
// The company on an assignment comes from the caller, never from the request body.

import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Caller } from "../core/context.js";
import { Refused } from "../core/errors.js";
import type { UsageInput, UsageStore } from "../usage/usage.js";
import { recordUsage } from "../usage/usage.js";

export const dataClassSchema = z.enum(["public", "customer-financial", "personal"]);
export type DataClass = z.infer<typeof dataClassSchema>;

const actionSchema = z.enum(["read_books", "answer_question", "record_expense", "post_entries", "approve_close", "start_close", "invite_member", "change_settings"]);

export const workerDefinitionSchema = z
  .object({
    id: z.string().regex(/^[a-z][a-z0-9-]{1,40}$/),
    name: z.string().min(1).max(100),
    version: z.number().int().min(1),
    instructions: z.string().min(1).max(20_000),
    tools: z.array(z.string().min(1)).min(1),
    roleContract: z.object({ actions: z.array(actionSchema).min(1), dataClasses: z.array(dataClassSchema).min(1) }).strict(),
    modelPolicy: z.object({ activity: z.string().min(1), maxDataClass: dataClassSchema }).strict(),
  })
  .strict();

export type WorkerDefinition = z.infer<typeof workerDefinitionSchema>;
export type WorkerStatus = "active" | "suspended" | "retired";

export type Assignment = {
  id: string;
  companyId: string;
  workerId: string;
  workerVersion: number;
  activity: string;
  /** One id follows this assignment through its calls. */
  correlationId: string;
  at: string;
};

export interface ControlPlaneStore {
  saveDefinition(definition: WorkerDefinition): Promise<void>;
  definitions(id: string): Promise<WorkerDefinition[]>;
  status(id: string): Promise<WorkerStatus>;
  setStatus(id: string, status: WorkerStatus): Promise<void>;
  saveAssignment(assignment: Assignment): Promise<void>;
  assignments(companyId: string): Promise<Assignment[]>;
}

export function memoryControlPlaneStore(): ControlPlaneStore {
  const definitions = new Map<string, WorkerDefinition[]>();
  const statuses = new Map<string, WorkerStatus>();
  const assignments: Assignment[] = [];
  return {
    async saveDefinition(definition) {
      const list = definitions.get(definition.id) ?? [];
      if (list.some((row) => row.version === definition.version)) throw new Refused("version-exists", `Version ${definition.version} already exists.`);
      definitions.set(definition.id, [...list, definition]);
      if (!statuses.has(definition.id)) statuses.set(definition.id, "active");
    },
    async definitions(id) {
      return definitions.get(id) ?? [];
    },
    async status(id) {
      return statuses.get(id) ?? "retired";
    },
    async setStatus(id, status) {
      statuses.set(id, status);
    },
    async saveAssignment(assignment) {
      assignments.push(assignment);
    },
    async assignments(companyId) {
      return assignments.filter((row) => row.companyId === companyId);
    },
  };
}

export class ControlPlane {
  constructor(
    private readonly deps: {
      store: ControlPlaneStore;
      usage: UsageStore;
      now: () => Date;
      newCorrelationId: () => string;
    },
  ) {}

  /** Registers the next version; the previous versions stay, so an assignment can say which ran. */
  async register(definition: Omit<WorkerDefinition, "version">): Promise<WorkerDefinition> {
    const existing = await this.deps.store.definitions(definition.id);
    const version = (existing.at(-1)?.version ?? 0) + 1;
    const parsed = workerDefinitionSchema.parse({ ...definition, version });
    await this.deps.store.saveDefinition(parsed);
    return parsed;
  }

  async latest(id: string): Promise<WorkerDefinition> {
    const versions = await this.deps.store.definitions(id);
    const latest = versions.at(-1);
    if (!latest) throw new Refused("not-found", `No worker ${id} is registered.`);
    return latest;
  }

  async suspend(id: string): Promise<void> {
    await this.deps.store.setStatus(id, "suspended");
  }

  async resume(id: string): Promise<void> {
    await this.deps.store.setStatus(id, "active");
  }

  async retire(id: string): Promise<void> {
    await this.deps.store.setStatus(id, "retired");
  }

  async status(id: string): Promise<WorkerStatus> {
    return this.deps.store.status(id);
  }

  /** Routes an activity to an active worker; a suspended or retired worker takes nothing. */
  async assign(caller: Caller, activity: string, workers: string[]): Promise<Assignment> {
    for (const workerId of workers) {
      if ((await this.deps.store.status(workerId)) !== "active") continue;
      const definition = await this.latest(workerId);
      if (definition.modelPolicy.activity !== activity) continue;
      const assignment: Assignment = {
        id: `assignment-${randomUUID()}`,
        companyId: caller.companyId,
        workerId,
        workerVersion: definition.version,
        activity,
        correlationId: this.deps.newCorrelationId(),
        at: this.deps.now().toISOString(),
      };
      await this.deps.store.saveAssignment(assignment);
      return assignment;
    }
    throw new Refused("no-worker", `No active worker handles ${activity}.`);
  }

  /** Charges usage to the assignment's one worker and one company (the caller's). */
  async charge(caller: Caller, assignment: Assignment, input: Omit<UsageInput, "jobId">): Promise<string> {
    if (assignment.companyId !== caller.companyId) throw new Refused("not-yours", "This assignment belongs to another company.");
    return recordUsage(
      caller,
      { ...input, jobId: assignment.correlationId, workerId: assignment.workerId, activity: assignment.activity },
      this.deps.usage,
      this.deps.now,
    );
  }

  async assignmentsOf(caller: Caller): Promise<Assignment[]> {
    return this.deps.store.assignments(caller.companyId);
  }
}
