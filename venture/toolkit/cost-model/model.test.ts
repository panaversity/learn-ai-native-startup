// Written from SPEC.md BEFORE model.ts existed (seen failing first: "Cannot find module './model.ts'").
import { describe, expect, it } from "vitest";
import { costMonth, contribution, sensitivity, TYPICAL_SHOP, PRICES, type Assumptions } from "./model.ts";

const simple: Assumptions = {
  parts: [
    { name: "photo", items: { value: 10, label: "guessed" }, tokensIn: { value: 1000, label: "guessed" }, tokensOut: { value: 100, label: "guessed" }, model: "claude-haiku-5-5", whatsappRepliesPerItem: { value: 2, label: "guessed" } },
    { name: "close", items: { value: 1, label: "guessed" }, tokensIn: { value: 10000, label: "guessed" }, tokensOut: { value: 1000, label: "guessed" }, model: "claude-haiku-5-5", whatsappRepliesPerItem: { value: 1, label: "guessed" } },
  ],
  freeWhatsappMessagesPerShop: { value: 0, label: "guessed" },
  runtimePkrPerMonth: { value: 50, label: "guessed" },
  reviewMinutes: { value: 30, label: "guessed" },
  reviewerPkrPerHour: { value: 400, label: "guessed" },
  pricePkrPerMonth: { value: 500, label: "quoted" },
};

describe("cost of one month", () => {
  it("is the sum of its parts, each checked by hand", () => {
    const c = costMonth(simple);
    const rate = PRICES.pkrPerUsd.value;
    // haiku: $0.10 in, $0.50 out per million
    const photoUsd = (10 * 1000 * 0.1 + 10 * 100 * 0.5) / 1_000_000;
    const closeUsd = (10000 * 0.1 + 1000 * 0.5) / 1_000_000;
    expect(c.modelPkr).toBeCloseTo((photoUsd + closeUsd) * rate, 6);
    const messages = 10 * 2 + 1;
    expect(c.whatsappMessages).toBe(messages);
    expect(c.whatsappPkr).toBeCloseTo(messages * PRICES.whatsappServiceUsd.value * rate, 6);
    expect(c.runtimePkr).toBe(50);
    expect(c.reviewPkr).toBeCloseTo(200, 6); // 30 min at Rs 400/hour
    expect(c.totalPkr).toBeCloseTo(c.modelPkr + c.whatsappPkr + c.runtimePkr + c.reviewPkr, 6);
  });

  it("a price below cost gives a negative contribution", () => {
    const cheap = { ...simple, pricePkrPerMonth: { value: 100, label: "guessed" as const } };
    expect(contribution(cheap)).toBeLessThan(0);
    expect(contribution(simple)).toBeCloseTo(500 - costMonth(simple).totalPkr, 6);
  });

  it("doubling the review minutes changes only the review line", () => {
    const a = costMonth(simple);
    const b = costMonth({ ...simple, reviewMinutes: { value: 60, label: "guessed" } });
    expect(b.reviewPkr).toBeCloseTo(a.reviewPkr * 2, 6);
    expect(b.modelPkr).toBe(a.modelPkr);
    expect(b.whatsappPkr).toBe(a.whatsappPkr);
    expect(b.runtimePkr).toBe(a.runtimePkr);
  });

  it("messages inside the free allowance cost nothing", () => {
    const free = { ...simple, freeWhatsappMessagesPerShop: { value: 15, label: "guessed" as const } };
    const c = costMonth(free);
    expect(c.whatsappPkr).toBeCloseTo((21 - 15) * PRICES.whatsappServiceUsd.value * PRICES.pkrPerUsd.value, 6);
    const allFree = costMonth({ ...simple, freeWhatsappMessagesPerShop: { value: 1000, label: "guessed" } });
    expect(allFree.whatsappPkr).toBe(0);
  });

  it("every input of the typical shop carries a label", () => {
    const labels: string[] = [];
    const walk = (v: unknown) => {
      if (v && typeof v === "object") {
        if ("label" in v && "value" in v) labels.push((v as { label: string }).label);
        else Object.values(v).forEach(walk);
      }
    };
    walk(TYPICAL_SHOP);
    walk(PRICES);
    expect(labels.length).toBeGreaterThan(10);
    expect(labels.every((l) => ["measured", "quoted", "guessed"].includes(l))).toBe(true);
  });

  it("the sensitivity table halves and doubles each assumption", () => {
    const rows = sensitivity(simple);
    expect(rows.find((r) => r.assumption === "reviewMinutes")?.half).toBeCloseTo(contribution({ ...simple, reviewMinutes: { value: 15, label: "guessed" } }), 6);
    expect(rows.length).toBeGreaterThanOrEqual(6);
  });
});
