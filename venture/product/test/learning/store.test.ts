// Step 43: the cross-tenant suite for learning stores.
// Two made-up companies, identical text and identical vectors: whatever the
// ranking, company A must never see company B's experience or memory. The one
// exception is a lesson a person explicitly approved as shared.
import { describe, expect, it } from "vitest";
import {
  memoryCandidateStore,
  memoryExperienceStore,
  memoryMemoryStore,
} from "../../src/learning/store.js";
import { candidate, experience, memory } from "./helpers.js";

describe("experience store", () => {
  it("returns only the asking company's rows, even with identical content", async () => {
    const store = memoryExperienceStore();
    await store.save(experience({ id: "exp-a", companyId: "company-a", assignmentId: "assignment-1" }));
    await store.save(experience({ id: "exp-b", companyId: "company-b", assignmentId: "assignment-1" }));
    const rows = await store.forCompany("company-a");
    expect(rows.map((row) => row.id)).toEqual(["exp-a"]);
    expect(rows.every((row) => row.companyId === "company-a")).toBe(true);
  });

  it("filters by company before the recent limit: B's newer row never displaces A's", async () => {
    const store = memoryExperienceStore();
    await store.save(experience({ id: "exp-a-old", companyId: "company-a", assignmentId: "a-1", finishedAt: "2026-12-01T10:00:00Z" }));
    await store.save(experience({ id: "exp-a-new", companyId: "company-a", assignmentId: "a-2", finishedAt: "2026-12-02T10:00:00Z" }));
    await store.save(experience({ id: "exp-b-newest", companyId: "company-b", assignmentId: "b-1", finishedAt: "2026-12-03T10:00:00Z" }));
    expect((await store.recent("company-a", 1)).map((row) => row.id)).toEqual(["exp-a-new"]);
  });

  it("writes one row per finished assignment, per company", async () => {
    const store = memoryExperienceStore();
    await store.save(experience({ id: "exp-a", companyId: "company-a", assignmentId: "assignment-1" }));
    await expect(
      store.save(experience({ id: "exp-a-retry", companyId: "company-a", assignmentId: "assignment-1" })),
    ).rejects.toThrow(/already has its experience row/);
    // The same assignment id in another company is another company's row.
    await store.save(experience({ id: "exp-b", companyId: "company-b", assignmentId: "assignment-1" }));
    expect(await store.forCompany("company-a")).toHaveLength(1);
    expect(await store.forCompany("company-b")).toHaveLength(1);
  });
});

describe("memory store", () => {
  it("search for A never returns B's lesson, even with an identical query and vector", async () => {
    const store = memoryMemoryStore();
    // B first, with exactly the query vector: a rank-then-limit bug would pick it.
    await store.save(memory({ id: "mem-b", companyId: "company-b", embedding: [1, 0] }));
    await store.save(memory({ id: "mem-a", companyId: "company-a", embedding: [1, 0] }));
    const found = await store.search("company-a", [1, 0], 1);
    expect(found.map((row) => row.item.id)).toEqual(["mem-a"]);
  });

  it("byId is a wall too: A cannot read B's record by id", async () => {
    const store = memoryMemoryStore();
    await store.save(memory({ id: "mem-b", companyId: "company-b" }));
    expect(await store.byId("company-a", "mem-b")).toBeNull();
    expect(await store.byId("company-b", "mem-b")).not.toBeNull();
  });

  it("search offers only approved lessons, never a candidate", async () => {
    const store = memoryMemoryStore();
    await store.save(candidate({ id: "mem-candidate", embedding: [1, 0] }));
    expect(await store.search("company-a", [1, 0], 5)).toEqual([]);
  });

  it("the only cross-company exception is a lesson approved as shared", async () => {
    const store = memoryMemoryStore();
    await store.save(memory({ id: "mem-a-private", companyId: "company-a", embedding: [1, 0] }));
    await store.save(memory({ id: "mem-shared", companyId: "company-a", scope: "shared", embedding: [1, 0] }));
    await store.save(memory({ id: "mem-b", companyId: "company-b", embedding: [0, 1] }));
    const found = await store.search("company-b", [1, 0], 5);
    // B sees its own and the shared lesson; A's private lesson stays behind the wall.
    expect(found.map((row) => row.item.id).sort()).toEqual(["mem-b", "mem-shared"]);
  });
});

describe("candidate store", () => {
  it("is company-walled and can never hold approved memory", async () => {
    const store = memoryCandidateStore();
    await store.save(candidate({ id: "cand-b", companyId: "company-b" }));
    expect(await store.count("company-a")).toBe(0);
    expect((await store.forCompany("company-b")).map((row) => row.id)).toEqual(["cand-b"]);
    await expect(store.save(memory({ id: "mem-approved" }))).rejects.toThrow(/candidates only/);
  });
});
