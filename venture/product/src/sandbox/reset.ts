// Resetting the sandbox: delete the sandbox company's rows, seed the made-up world
// again. The company id is a constant, so no input can point the reset at a customer.

import { sandboxWorld } from "./seed.js";
import { SANDBOX_COMPANY_ID, assertSandboxCompany, type SandboxStore } from "./types.js";

export type ResetResult = { companyId: string; entries: number; questions: number; resetAt: string };

/**
 * Nightly (and on demand). Order matters: the delete and the seed are one unit of
 * work; if the seed fails after the delete the sandbox is empty, never half a world
 * mixed with an old one. It is idempotent: running it twice gives the same rows.
 */
export async function resetSandbox(store: SandboxStore, now: Date = new Date()): Promise<ResetResult> {
  const companyId = SANDBOX_COMPANY_ID;
  assertSandboxCompany(companyId);
  const world = sandboxWorld();
  await store.deleteCompanyData(companyId);
  await store.insert(companyId, { entries: world.entries, questions: world.questions });
  const counted = await store.count(companyId);
  return { companyId, entries: counted.entries, questions: counted.questions, resetAt: now.toISOString() };
}

/** A tiny in-memory store, the shape a Neon adapter follows. */
export function memorySandboxStore(initial: Record<string, { entries: unknown[]; questions: unknown[] }> = {}) {
  const rows = new Map<string, { entries: unknown[]; questions: unknown[] }>(
    Object.entries(initial).map(([company, world]) => [company, { entries: [...world.entries], questions: [...world.questions] }]),
  );
  const store: SandboxStore = {
    async deleteCompanyData(companyId) {
      rows.delete(companyId);
    },
    async insert(companyId, world) {
      rows.set(companyId, { entries: [...world.entries], questions: [...world.questions] });
    },
    async count(companyId) {
      const world = rows.get(companyId);
      return { entries: world?.entries.length ?? 0, questions: world?.questions.length ?? 0 };
    },
  };
  return { store, rows };
}
