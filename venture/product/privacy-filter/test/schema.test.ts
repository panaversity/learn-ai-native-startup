// Step 31: the filter service's shape rules, without the model.

import { describe, expect, it } from "vitest";
import { checkSpans, detectRequestSchema, detectResponseSchema, OPERATING_POINTS } from "../src/schema.js";

describe("the filter service's request and answer shapes", () => {
  it("accepts text and an optional operating point, and nothing else", () => {
    expect(detectRequestSchema.parse({ text: "hello" })).toEqual({ text: "hello" });
    expect(detectRequestSchema.parse({ text: "hello", operatingPoint: "broad" }).operatingPoint).toBe("broad");
    expect(() => detectRequestSchema.parse({ text: "" })).toThrow();
    expect(() => detectRequestSchema.parse({ text: "x", extra: true })).toThrow();
    expect(() => detectRequestSchema.parse({ text: "x", operatingPoint: "loose" })).toThrow();
  });

  it("validates spans: known labels, ordered, inside the text", () => {
    const good = { spans: [{ label: "private_person", start: 0, end: 5, score: 0.9 }], model: "openai/privacy-filter" };
    expect(detectResponseSchema.parse(good)).toEqual(good);
    expect(() => detectResponseSchema.parse({ spans: [{ label: "name", start: 0, end: 5, score: 0.9 }], model: "m" })).toThrow();
    expect(() => detectResponseSchema.parse({ spans: [{ label: "private_person", start: 5, end: 5, score: 0.9 }], model: "m" })).toThrow();
    expect(() => checkSpans("hello", [{ start: 0, end: 9 }])).toThrow();
    expect(() => checkSpans("hello", [{ start: 3, end: 5 }, { start: 4, end: 5 }])).toThrow();
    expect(() => checkSpans("hello", [{ start: 0, end: 2 }, { start: 3, end: 5 }])).not.toThrow();
  });

  it("has one threshold per operating point, in recall order", () => {
    expect(OPERATING_POINTS.precise).toBeGreaterThan(OPERATING_POINTS.balanced);
    expect(OPERATING_POINTS.balanced).toBeGreaterThan(OPERATING_POINTS.broad);
  });
});
