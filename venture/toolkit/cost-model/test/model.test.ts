import { describe, expect, it } from "vitest";
import { contribution, costOfJob, scenarios, type JobModel } from "../src/model.js";

// One worked example, small enough to check by hand.
// Model: 100 items x 10 in + 100 items x 2 out at $2/$10 per MTok
//   = 1000 in x 2 + 200 out x 10 = 2000 + 2000 = 4000 micro-dollars.
// Runtime: 2 minutes x $0.0001 = 0.0002 USD = 200 micro-dollars.
// Review: 6 minutes at $10/hour = 0.1 hour x $10 = $1 = 1,000,000 micro-dollars.
const job: JobModel = {
  work: [
    {
      name: "one kind of work",
      itemsPerJob: 200,
      modelItemsPerJob: 100,
      inputTokensPerItem: 10,
      outputTokensPerItem: 2,
      modelId: "claude-sonnet-5-5",
    },
  ],
  runtimeMinutesPerJob: { value: 2, label: "guessed", note: "no measurement yet" },
  runtimeCostPerMinuteUsd: { value: 0.0001, label: "guessed", note: "no measurement yet" },
  reviewMinutesPerJob: { value: 6, label: "guessed", note: "no measurement yet" },
  reviewerHourlyCostUsd: { value: 10, label: "guessed", note: "no measurement yet" },
};

describe("costOfJob", () => {
  it("test 1: the total is exactly the sum of the parts", () => {
    const cost = costOfJob(job);
    expect(cost.modelMicroUsd).toBe(4000);
    expect(cost.runtimeMicroUsd).toBe(200);
    expect(cost.reviewMicroUsd).toBe(1_000_000);
    expect(cost.totalMicroUsd).toBe(cost.modelMicroUsd + cost.runtimeMicroUsd + cost.reviewMicroUsd);
    expect(cost.totalMicroUsd).toBe(1_004_200);
  });

  it("test 2: a price below cost gives a negative contribution", () => {
    const below = contribution(1_000_000, job); // $1, less than the $1.0042 cost
    expect(below.contributionMicroUsd).toBeLessThan(0);
    const above = contribution(9_000_000, job); // $9, above cost
    expect(above.contributionMicroUsd).toBeGreaterThan(0);
  });

  it("test 3: doubling the review minutes changes only the review and the total", () => {
    const before = costOfJob(job);
    const after = costOfJob({
      ...job,
      reviewMinutesPerJob: { ...job.reviewMinutesPerJob, value: 12 },
    });
    expect(after.modelMicroUsd).toBe(before.modelMicroUsd);
    expect(after.runtimeMicroUsd).toBe(before.runtimeMicroUsd);
    expect(after.reviewMicroUsd).toBe(before.reviewMicroUsd * 2);
    expect(after.totalMicroUsd).toBe(before.totalMicroUsd + before.reviewMicroUsd);
  });
});

describe("scenarios", () => {
  it("changes each assumption by half and by double, and reports the contribution", () => {
    const rows = scenarios(job, 9_000_000);
    expect(rows.map((r) => r.name)).toContain("review minutes");
    const half = rows.find((r) => r.name === "review minutes" && r.factor === 0.5);
    const double = rows.find((r) => r.name === "review minutes" && r.factor === 2);
    expect(half && double).toBeTruthy();
    expect(double!.contributionMicroUsd).toBeLessThan(half!.contributionMicroUsd);
  });
});
