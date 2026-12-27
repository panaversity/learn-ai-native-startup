// Made-up fixtures for the learning tests. Every value here is invented for
// the test (company-a/company-b, exp-1, scores); none is evidence of anything.

import type { GoldenCase } from "../../src/learning/gate.js";
import type { ExperienceRecord, MemoryRecord } from "../../src/learning/types.js";

export function experience(overrides: Partial<ExperienceRecord> = {}): ExperienceRecord {
  return {
    id: "exp-1",
    companyId: "company-a",
    assignmentId: "assignment-1",
    finishedAt: "2026-12-01T10:00:00Z",
    whatHappened: "Closed the month for one made-up outlet.",
    workerOutput: "The close summary counted one made-up rent receipt twice.",
    outcome: "corrected",
    correction: {
      whatChanged: "Removed the duplicate made-up rent line.",
      why: "The same made-up receipt was entered from two channels.",
      correctedAt: "2026-12-01T11:00:00Z",
    },
    correlationId: "corr-1",
    provenance: [{ kind: "conversation", id: "conv-1" }],
    ...overrides,
  };
}

export function memory(overrides: Partial<MemoryRecord> = {}): MemoryRecord {
  return {
    id: "mem-1",
    companyId: "company-a",
    scope: "company",
    status: "approved",
    lesson: "When two made-up receipts share a total, ask which channel did not dedupe.",
    evidence: [{ kind: "experience", id: "exp-1" }],
    authorModelId: "dream-model-1",
    version: 1,
    createdAt: "2026-12-02T10:00:00Z",
    decidedAt: "2026-12-03T10:00:00Z",
    decidedBy: "owner-a",
    ...overrides,
  };
}

export function candidate(overrides: Partial<MemoryRecord> = {}): MemoryRecord {
  return memory({
    id: "mem-candidate-1",
    status: "candidate",
    scope: "company",
    decidedAt: undefined,
    decidedBy: undefined,
    ...overrides,
  });
}

export function goldenCase(overrides: Partial<GoldenCase> = {}): GoldenCase {
  return {
    id: "case-1",
    companyId: "company-a",
    input: "One made-up outlet, a made-up November close.",
    ...overrides,
  };
}
