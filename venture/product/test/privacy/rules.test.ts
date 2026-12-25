// Why: a rule must find a number of a person, and leave the shop's own dates, amounts and IDs alone.
import { describe, expect, it } from "vitest";
import { combine, type Span } from "../../src/privacy/rules.ts";
import { spansOf } from "../../privacy-filter/places.ts";

const ALL = ["private_person", "private_email", "private_phone", "account_number"] as const;
const marked = (text: string, found: Span[] = []) => combine(text, found, ALL).map((s) => text.slice(s.start, s.end));

describe("the rules", () => {
  it.each([
    ["mail a.b+c@example.com, please", ["a.b+c@example.com"]],
    ["GB00 TEST 1234 5678 9012 34", ["GB00 TEST 1234 5678 9012 34"]],
    ["acc 0123-4567-8901.", ["0123-4567-8901"]],
    ["call +44 20 7946 0958 now", ["+44 20 7946 0958"]],
    ["call (555) 010-7788", ["(555) 010-7788"]],
    ["حساب ٠١٢٣٤٥٦٧٨٩", ["٠١٢٣٤٥٦٧٨٩"]],
  ])("finds %s", (text, what) => expect(marked(text)).toEqual(what));

  it.each(["80.00 on 2026-11-05", "1 234 567.89 USD", "12,345,678.00", "INV-2041", `receipt ${"a1".repeat(32)}`, "pr-0a1b2c3d-1111-2222-3333-444455556666", "company_abc_close_2026-11_1_12345678", "3 x 12.50 = 37.50"])("leaves %s", (text) => expect(marked(text)).toEqual([]));
});

describe("together with the model", () => {
  it("half a word becomes the whole word, and an amount or a date is never taken", () => {
    expect(marked("Paid Alvarez 180.00 on 2026-11-05", [{ label: "private_person", start: 7, end: 9, score: 1 }, { label: "private_person", start: 13, end: 20, score: 1 }])).toEqual(["Alvarez"]);
    expect(marked("Paid Alvarez 180.00", [{ label: "private_person", start: 5, end: 19, score: 1 }])).toEqual(["Alvarez"]);
  });
  it("nothing that either found stays outside, even when they overlap", () => {
    const text = "Paid Ann Example 0123-4567-8901 today";
    expect(marked(text, [{ label: "private_person", start: 5, end: 9, score: 1 }, { label: "private_person", start: 8, end: 20, score: 1 }])).toEqual(["Ann", "Example 0123-4567-8901"]);
  });
});

describe("the filter's places", () => {
  // Two bytes of a letter as two tokens, as a real tokenizer does.
  const words = ["Paid", " Ann", " \uFFFD", "\uFFFD", " 9"];
  const decode = (ids: number[]) => ids.join() === "2,3" ? " é" : ids.map((i) => words[i]).join("");
  const names = ["O", "B-private_person", "I-private_person"];
  const token = (id: number, ...chances: number[]) => ({ id, chances });
  const ask = (text: string, threshold: number) => spansOf(text, [token(0, 1, 0, 0), token(1, 0.1, 0.9, 0), token(2, 0.6, 0, 0.4), token(3, 0.6, 0, 0.4), token(4, 1, 0, 0)], names, threshold, decode).map((s) => text.slice(s.start, s.end));
  it("are right when a letter is two tokens, and a lower threshold finds more", () => {
    expect(ask("Paid Ann é 9", 0.5)).toEqual(["Ann"]);
    expect(ask("Paid Ann é 9", 0.3)).toEqual(["Ann é"]);
  });
  it("a text that wasn't read to its end is an error, not a clean text", () => {
    expect(() => ask("Paid Ann é 9 and Bob", 0.5)).toThrow();
    expect(() => ask("Paid Bob é 9", 0.5)).toThrow();
  });
});
