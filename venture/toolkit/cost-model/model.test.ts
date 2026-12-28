import { describe, expect, it } from "vitest";
import { PKR_PER_USD, baseCase, contribution, costOfJob, modelCostOf, pakistanCase, sensitivity, validate } from "./model.ts";

const copy = () => structuredClone(baseCase);

describe("cost of one closed month", () => {
  it("is the sum of its parts", () => {
    const c = costOfJob(baseCase);
    expect(c.total).toBeCloseTo(c.model + c.runtime + c.review, 10);
    expect(c.model).toBeCloseTo(baseCase.work.reduce((sum, w) => sum + modelCostOf(w), 0), 10);
  });

  it("works out a known example by hand", () => {
    // 100 items x (1,000 in x $2 + 100 out x $10) per million = $0.30
    const cost = modelCostOf({
      name: "example",
      model: "claude-sonnet-5-6",
      items: { value: 100, label: "guessed" },
      tokensIn: { value: 1000, label: "guessed" },
      tokensOut: { value: 100, label: "guessed" },
    });
    expect(cost).toBeCloseTo(0.3, 10);
  });

  it("gives a negative contribution when the price is below cost", () => {
    const { total } = costOfJob(baseCase);
    expect(contribution(baseCase, total - 1)).toBeCloseTo(-1, 10);
    expect(contribution(baseCase, total + 1)).toBeCloseTo(1, 10);
  });

  it("changes only the review cost when review minutes double", () => {
    const before = costOfJob(baseCase);
    const doubled = copy();
    doubled.reviewMinutes.value *= 2;
    const after = costOfJob(doubled);
    expect(after.review).toBeCloseTo(before.review * 2, 10);
    expect(after.model).toBe(before.model);
    expect(after.runtime).toBe(before.runtime);
  });

  it("refuses a quoted input with no interview ID", () => {
    const input = copy();
    input.reviewMinutes = { value: 60, label: "quoted" };
    expect(() => validate(input)).toThrow(/interview ID/);
    input.reviewMinutes = { value: 60, label: "quoted", source: "INT-01" };
    expect(() => validate(input)).not.toThrow();
  });

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])("refuses %s as an input", (bad) => {
    const input = copy();
    input.runtime.value = bad;
    expect(() => costOfJob(input)).toThrow(/runtime/);
  });

  it("costs a Pakistani review at PKR 1,875, with nothing but guesses", () => {
    expect(costOfJob(pakistanCase).review * PKR_PER_USD).toBeCloseTo(1875, 6);
    expect(pakistanCase.reviewMinutes.label).toBe("guessed");
    expect(pakistanCase.reviewerPerHour.label).toBe("guessed");
  });

  it("puts the largest effect first in the sensitivity table", () => {
    const rows = sensitivity(baseCase, 200);
    const swings = rows.map((r) => Math.abs(r.atDouble - r.atHalf));
    expect(swings).toEqual([...swings].sort((a, b) => b - a));
    expect(rows.map((r) => r.input)).toEqual(expect.arrayContaining(["price", "review minutes", "all token counts"]));
  });
});
