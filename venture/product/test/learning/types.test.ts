// Step 43: the record schemas - strict, and honest about status and scope.
import { describe, expect, it } from "vitest";
import {
  experienceRecordSchema,
  isVisibleTo,
  memoryRecordSchema,
} from "../../src/learning/types.js";
import { candidate, experience, memory } from "./helpers.js";

describe("experience records", () => {
  it("accepts a finished assignment with a correction and its reason", () => {
    const parsed = experienceRecordSchema.parse(experience());
    expect(parsed.outcome).toBe("corrected");
    expect(parsed.correction?.why).toContain("two channels");
  });

  it("refuses unknown fields", () => {
    expect(() => experienceRecordSchema.parse({ ...experience(), mood: "happy" })).toThrow();
  });

  it("refuses a correction without a reason to learn from", () => {
    expect(() => experienceRecordSchema.parse({ ...experience(), correction: undefined })).toThrow(/what changed and why/);
  });

  it("refuses an accepted assignment that also carries a correction", () => {
    expect(() => experienceRecordSchema.parse({ ...experience(), outcome: "accepted" })).toThrow(/no correction/);
  });

  it("always belongs to one company", () => {
    expect(() => experienceRecordSchema.parse({ ...experience(), companyId: "" })).toThrow();
  });
});

describe("memory records", () => {
  it("accepts an approved lesson with a decider", () => {
    expect(memoryRecordSchema.parse(memory()).status).toBe("approved");
  });

  it("refuses a shared lesson that is not approved", () => {
    expect(() => memoryRecordSchema.parse(candidate({ scope: "shared" }))).toThrow(/approved lesson can be shared/);
  });

  it("refuses a candidate with a decision attached", () => {
    expect(() => memoryRecordSchema.parse({ ...candidate(), decidedBy: "owner-a" })).toThrow(/no decision yet/);
  });

  it("refuses an approved lesson with nobody who decided", () => {
    expect(() => memoryRecordSchema.parse({ ...memory(), decidedBy: undefined })).toThrow(/who decided/);
  });

  it("refuses a lesson without evidence", () => {
    expect(() => memoryRecordSchema.parse({ ...memory(), evidence: [] })).toThrow();
  });
});

describe("who may see a lesson", () => {
  it("its own company sees it; a neighbour does not", () => {
    expect(isVisibleTo(memory(), "company-a")).toBe(true);
    expect(isVisibleTo(memory(), "company-b")).toBe(false);
  });

  it("a lesson approved as shared is the one exception", () => {
    const shared = memory({ id: "mem-shared", companyId: "company-a", scope: "shared" });
    expect(isVisibleTo(shared, "company-b")).toBe(true);
  });

  it("a candidate is never shared, so a neighbour never sees it", () => {
    expect(isVisibleTo(candidate(), "company-b")).toBe(false);
  });
});
