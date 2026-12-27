// A sandbox tenant: one made-up company a prospect can try without any real data.
// The reset can only ever touch the sandbox company's rows - the id is a constant
// here, never an input - so a sandbox reset can never reach a customer's data.

import { Refused } from "../core/errors.js";

/** The one company id the sandbox owns. Never taken from input. */
export const SANDBOX_COMPANY_ID = "sandbox-demo";
export const SANDBOX_PREFIX = "sandbox-";

export type SandboxEntry = {
  readonly id: string;
  readonly date: string;
  readonly description: string;
  readonly amount: string; // exact decimal text, e.g. "1250.00"
  readonly currency: "PKR";
  readonly account: string;
};

export type SandboxQuestion = {
  readonly id: string;
  readonly entryId: string;
  readonly question: string;
  readonly suggestion: string;
};

export type SandboxWorld = {
  readonly companyId: typeof SANDBOX_COMPANY_ID;
  readonly entries: readonly SandboxEntry[];
  readonly questions: readonly SandboxQuestion[];
};

/** Where the sandbox rows live. The in-memory one is for tests; a Neon one deploys. */
export type SandboxStore = {
  deleteCompanyData(companyId: string): Promise<void>;
  insert(companyId: string, world: { entries: readonly SandboxEntry[]; questions: readonly SandboxQuestion[] }): Promise<void>;
  count(companyId: string): Promise<{ entries: number; questions: number }>;
};

/** Refuses any company that is not the sandbox's own, before touching the store. */
export function assertSandboxCompany(companyId: string): void {
  if (companyId !== SANDBOX_COMPANY_ID || !companyId.startsWith(SANDBOX_PREFIX)) {
    throw new Refused("not-the-sandbox", "Only the sandbox company can be reset.");
  }
}
