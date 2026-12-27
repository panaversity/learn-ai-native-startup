// answer_question is a write, so a retry must not append a second claim.

import { describe, expect, it } from "vitest";
import type { Caller } from "../src/core/context.js";
import { CaseFile } from "../src/casefile/case-file.js";
import { memoryCaseFileStore } from "../src/casefile/store.js";
import { fakeAdapter } from "../src/dsor/adapters/fake.js";
import { Door, memoryDoorStores } from "../src/dsor/door.js";
import { callTool, type ToolDeps } from "../src/tools/registry.js";
import { ApprovalService, memoryApprovalStore } from "../src/worker/approvals.js";

const owner: Caller = { userId: "user-a", companyId: "company-a", role: "owner" };
const now = () => new Date("2026-12-19T10:00:00Z");

function setup(): ToolDeps {
  const stores = memoryDoorStores([]);
  const port = fakeAdapter({ accounts: [], transactions: [] });
  const memberships = stores.memberships([{ userId: "user-a", companyId: "company-a", role: "owner" }]);
  const door = new Door({
    port,
    adapterFor: () => port,
    memberships,
    rules: stores.rules({ approvalThresholdMinor: 100_000n }),
    approvals: stores.approvals(),
    idempotency: stores.idempotency(),
    decisions: stores.decisions(),
    intents: stores.intents(),
    evidence: stores.evidence(),
    now,
  });
  return {
    door,
    now,
    caseFile: new CaseFile(memoryCaseFileStore(), now),
    approvals: new ApprovalService({ secret: "test-secret-at-least-32-characters-long", store: memoryApprovalStore(), memberships, now }),
  };
}

describe("answer_question", () => {
  it("records one claim when the same answer is retried", async () => {
    const deps = setup();
    const matter = await deps.caseFile.openMatter(owner, "2026-11");
    const input = { matterId: matter.id, answer: "it is the flour supplier" };

    const first = await callTool("answer_question", owner, input, deps);
    const second = await callTool("answer_question", owner, input, deps);

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (first.ok && second.ok) {
      // The retry gets the same record back, not a new one.
      expect((second.data as { recorded: string }).recorded).toBe((first.data as { recorded: string }).recorded);
    }
    const history = await deps.caseFile.history(owner, matter.id);
    expect(history.filter((row) => row.kind === "claim")).toHaveLength(1);
  });

  it("still records a genuinely different answer as a new claim", async () => {
    const deps = setup();
    const matter = await deps.caseFile.openMatter(owner, "2026-11");
    await callTool("answer_question", owner, { matterId: matter.id, answer: "first thought" }, deps);
    await callTool("answer_question", owner, { matterId: matter.id, answer: "after checking the receipt" }, deps);
    const history = await deps.caseFile.history(owner, matter.id);
    expect(history.filter((row) => row.kind === "claim")).toHaveLength(2);
  });
});
