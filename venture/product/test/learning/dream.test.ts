// Step 43: dreaming writes candidates only, from the company's own experience.
// The model is a fake: no key, no network. The rules' numbers are made up for
// the test and labelled, not a recommendation.
import { describe, expect, it } from "vitest";
import { Dream, type DreamInput, type DreamModel } from "../../src/learning/dream.js";
import {
  memoryCandidateStore,
  memoryExperienceStore,
  memoryMemoryStore,
} from "../../src/learning/store.js";
import { experience, memory } from "./helpers.js";

// Made-up numbers for the test only.
const rules = { experienceWindow: 10, minEvidenceAssignments: 2, maxCandidates: 3 };

function fakeModel(id: string, answer: unknown, seen: DreamInput[] = []): DreamModel {
  return {
    id,
    async propose(input) {
      seen.push(input);
      return answer;
    },
  };
}

async function world() {
  const experiences = memoryExperienceStore();
  const candidates = memoryCandidateStore();
  const memoryStore = memoryMemoryStore();
  await experiences.save(experience({ id: "exp-a1", companyId: "company-a", assignmentId: "a-1" }));
  await experiences.save(experience({ id: "exp-a2", companyId: "company-a", assignmentId: "a-2" }));
  await experiences.save(experience({ id: "exp-b1", companyId: "company-b", assignmentId: "b-1" }));
  return { experiences, candidates, memoryStore };
}

const proposal = {
  lesson: "When two made-up receipts share a total, check which channel did not dedupe.",
  evidenceExperienceIds: ["exp-a1", "exp-a2"],
  rationale: "Both made-up corrections were the same duplicate receipt.",
};

describe("Dream", () => {
  it("writes candidate lessons with their evidence, and leaves memory byte-for-byte unchanged", async () => {
    const { experiences, candidates, memoryStore } = await world();
    await memoryStore.save(memory({ id: "mem-approved", companyId: "company-a", embedding: [1, 0] }));
    const snapshot = async () =>
      JSON.stringify({
        own: await memoryStore.forCompany("company-a"),
        search: await memoryStore.search("company-a", [1, 0], 10),
      });
    const before = await snapshot();

    const dream = new Dream({
      model: fakeModel("dream-model-1", [proposal]),
      experiences,
      candidates,
      rules,
      newId: () => "cand-1",
      now: () => "2026-12-20T10:00:00Z",
    });
    const result = await dream.run("company-a");

    expect(result.rejected).toEqual([]);
    expect(result.candidates.map((row) => row.id)).toEqual(["cand-1"]);
    const saved = await candidates.forCompany("company-a");
    expect(saved[0]).toMatchObject({
      id: "cand-1",
      companyId: "company-a",
      scope: "company",
      status: "candidate",
      authorModelId: "dream-model-1",
      version: 1,
      createdAt: "2026-12-20T10:00:00Z",
    });
    expect(saved[0]?.evidence.map((ref) => ref.id)).toEqual(["exp-a1", "exp-a2"]);
    expect(await snapshot()).toBe(before);
  });

  it("gives the model only the company's own experience", async () => {
    const { experiences, candidates } = await world();
    const seen: DreamInput[] = [];
    const dream = new Dream({ model: fakeModel("dream-model-1", [proposal], seen), experiences, candidates, rules });
    await dream.run("company-a");
    expect(seen[0]?.companyId).toBe("company-a");
    expect(seen[0]?.experiences.map((row) => row.id).sort()).toEqual(["exp-a1", "exp-a2"]);
  });

  it("refuses invented evidence: a proposal citing another company's experience writes nothing", async () => {
    const { experiences, candidates } = await world();
    const dream = new Dream({
      model: fakeModel("dream-model-1", [{ ...proposal, evidenceExperienceIds: ["exp-a1", "exp-b1"] }]),
      experiences,
      candidates,
      rules,
    });
    await expect(dream.run("company-a")).rejects.toThrow(/did not read/);
    expect(await candidates.count("company-a")).toBe(0);
  });

  it("rejects a lesson resting on too few independent assignments", async () => {
    const { experiences, candidates } = await world();
    const dream = new Dream({
      model: fakeModel("dream-model-1", [{ ...proposal, evidenceExperienceIds: ["exp-a1"] }]),
      experiences,
      candidates,
      rules,
    });
    const result = await dream.run("company-a");
    expect(result.candidates).toEqual([]);
    expect(result.rejected[0]?.reason).toMatch(/at least 2/);
    expect(await candidates.count("company-a")).toBe(0);
  });

  it("refuses a proposal that tries to arrive approved", async () => {
    const { experiences, candidates } = await world();
    const dream = new Dream({
      model: fakeModel("dream-model-1", [{ ...proposal, status: "approved" }]),
      experiences,
      candidates,
      rules,
    });
    await expect(dream.run("company-a")).rejects.toThrow(/not a candidate lesson/);
    expect(await candidates.count("company-a")).toBe(0);
  });

  it("refuses a proposal that names a company: the run's company is the only one", async () => {
    const { experiences, candidates } = await world();
    const dream = new Dream({
      model: fakeModel("dream-model-1", [{ ...proposal, companyId: "company-b" }]),
      experiences,
      candidates,
      rules,
    });
    await expect(dream.run("company-a")).rejects.toThrow(/not a candidate lesson/);
  });

  it("does not propose a lesson it already has as a candidate", async () => {
    const { experiences, candidates } = await world();
    await candidates.save({
      ...memory({ id: "cand-existing", status: "candidate", decidedAt: undefined, decidedBy: undefined }),
      lesson: proposal.lesson,
    });
    const dream = new Dream({ model: fakeModel("dream-model-1", [proposal]), experiences, candidates, rules });
    const result = await dream.run("company-a");
    expect(result.candidates).toEqual([]);
    expect(result.rejected[0]?.reason).toMatch(/exists/);
    expect(await candidates.count("company-a")).toBe(1);
  });
});
