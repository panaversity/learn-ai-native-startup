// Step 30: deletion with proof. Each store deletes one company's data and can say
// what remains; the lineage record lists every store, what was removed, what was
// verified, and what is kept and why. Append-only records are erased, not rewritten.

import { randomUUID } from "node:crypto";
import type { Caller } from "../core/context.js";
import type { CaseFile } from "../casefile/case-file.js";

export type DeletionTarget = {
  store: string;
  /** Removes the company's data from this store; returns how many items went. */
  deleteCompany(companyId: string): Promise<number>;
  /** Counts what is still there, for the verification after the deletion. */
  remaining(companyId: string): Promise<number>;
  /** What this store can't delete, said honestly (it goes into the record). */
  cantDelete?: string;
};

export type LineageEntry = { store: string; removed: number; remaining: number; note?: string };

export type LineageRecord = {
  id: string;
  companyId: string;
  requestedBy: string;
  at: string;
  complete: boolean;
  deleted: LineageEntry[];
  kept: Array<{ store: string; reason: string }>;
};

export interface LineageStore {
  append(record: LineageRecord): Promise<void>;
}

export function memoryLineageStore(): LineageStore & { rows: LineageRecord[] } {
  const rows: LineageRecord[] = [];
  return {
    rows,
    async append(record) {
      rows.push(record);
    },
  };
}

/**
 * Deletes one company from every store, verifies each, and writes the lineage record.
 * A store that still shows data marks the record incomplete - it is never reported as a
 * clean deletion.
 */
export async function deleteCompany(
  companyId: string,
  deps: {
    targets: DeletionTarget[];
    kept?: Array<{ store: string; reason: string }>;
    lineage: LineageStore;
    requestedBy: string;
    now: () => Date;
  },
): Promise<LineageRecord> {
  const deleted: LineageEntry[] = [];
  for (const target of deps.targets) {
    const removed = await target.deleteCompany(companyId);
    const remaining = await target.remaining(companyId);
    deleted.push({ store: target.store, removed, remaining, ...(target.cantDelete ? { note: target.cantDelete } : {}) });
  }
  const record: LineageRecord = {
    id: `lineage-${randomUUID()}`,
    companyId,
    requestedBy: deps.requestedBy,
    at: deps.now().toISOString(),
    complete: deleted.every((entry) => entry.remaining === 0),
    deleted,
    kept: deps.kept ?? [],
  };
  await deps.lineage.append(record);
  return record;
}

/** Erases the personal content of every record in a company's case files, appending erasure records. */
export async function eraseCompanyCaseFiles(companyId: string, matterIds: string[], caseFile: CaseFile, caller: Caller, reason: string): Promise<number> {
  if (caller.companyId !== companyId) throw new Error("The caller's company must be the company being erased.");
  let erased = 0;
  for (const matterId of matterIds) {
    for (const row of await caseFile.history(caller, matterId)) {
      // Decisions and their ids stay: they are the matter's shape. Personal content goes.
      if (row.kind === "decision") continue;
      if (row.text === "[erased at the company's request]") continue;
      if (row.text.startsWith("erasure:")) continue; // the record of an erasure is not content
      await caseFile.erase(caller, matterId, row.id, reason);
      erased += 1;
    }
  }
  return erased;
}

/** A small world for the tests and the scripts' dry run: every store shape the product has. */
export function memoryDeletionWorld() {
  const rows = new Map<string, string[]>(); // Postgres-style rows, per company
  const conversations = new Map<string, string>(); // Durable Objects
  const workflows = new Map<string, string>(); // Workflow process ids
  const objects = new Map<string, string>(); // R2 keys, org:<orgId>/...
  const drafts = new Map<string, string>(); // the screen drafts
  const phones = new Map<string, string>(); // phone number -> companyId
  const usage = new Map<string, string[]>(); // usage rows per company
  const events = new Map<string, string[]>(); // queued events per company
  const apiKeys = new Map<string, string[]>(); // key ids per company
  const placeholders = new Map<string, string[]>(); // step 31: placeholder mappings per company
  const skills = new Map<string, string[]>(); // step 39: company skills and connection rules

  const push = (map: Map<string, string[]>, companyId: string, value: string) => map.set(companyId, [...(map.get(companyId) ?? []), value]);

  const seed = (companyId: string) => {
    push(rows, companyId, `row for ${companyId}`);
    conversations.set(`company:${companyId}:conversation:c1`, "transcript");
    workflows.set(`company:${companyId}:close:2026-11`, "state");
    objects.set(`org:${companyId}/receipt-1.pdf`, "file");
    drafts.set(`org:${companyId}:user:u1`, "draft");
    phones.set(`phone-of-${companyId}`, companyId);
    push(usage, companyId, "usage row");
    push(events, companyId, "event");
    push(apiKeys, companyId, "key id");
    push(placeholders, companyId, "placeholder mapping");
    push(skills, companyId, "company skill");
  };

  const scoped = (map: Map<string, string>, prefix: (companyId: string) => string) => ({
    deleteCompany: async (companyId: string) => {
      let removed = 0;
      for (const key of [...map.keys()]) {
        if (key.startsWith(prefix(companyId))) {
          map.delete(key);
          removed += 1;
        }
      }
      return removed;
    },
    remaining: async (companyId: string) => [...map.keys()].filter((key) => key.startsWith(prefix(companyId))).length,
  });

  const keyedLists = (map: Map<string, string[]>) => ({
    deleteCompany: async (companyId: string) => {
      const count = map.get(companyId)?.length ?? 0;
      map.delete(companyId);
      return count;
    },
    remaining: async (companyId: string) => map.get(companyId)?.length ?? 0,
  });

  const targets: DeletionTarget[] = [
    { store: "Postgres rows", ...keyedLists(rows as unknown as Map<string, string[]>) },
    { store: "Conversation objects", ...scoped(conversations, (id) => `company:${id}:conversation:`) },
    { store: "Workflows", ...scoped(workflows, (id) => `company:${id}:close:`) },
    { store: "R2 receipt files", ...scoped(objects, (id) => `org:${id}/`) },
    { store: "Screen drafts", ...scoped(drafts, (id) => `org:${id}:`) },
    {
      store: "Phone links",
      deleteCompany: async (companyId: string) => {
        let removed = 0;
        for (const [number, id] of phones) {
          if (id === companyId) {
            phones.delete(number);
            removed += 1;
          }
        }
        return removed;
      },
      remaining: async (companyId: string) => [...phones.values()].filter((id) => id === companyId).length,
    },
    { store: "Usage rows", ...keyedLists(usage) },
    { store: "Queued events", ...keyedLists(events) },
    { store: "API keys", ...keyedLists(apiKeys) },
    { store: "Placeholder mappings", ...keyedLists(placeholders) },
    { store: "Company skills and connection rules", ...keyedLists(skills) },
  ];

  return { seed, targets, rows, conversations, workflows, objects, drafts, phones, usage, events, apiKeys, placeholders, skills };
}
