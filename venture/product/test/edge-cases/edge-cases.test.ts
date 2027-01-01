// Why: whatever a case turns out to be, our code must never book it wrongly. It books what is certain and asks about the rest.
import { describe, expect, it } from "vitest";
import page from "../../docs/edge-cases.md?raw";
import { buildMonth } from "../../src/closing/build.ts";
import { CASES, type Do } from "./cases.ts";

const does = (c: (typeof CASES)[number]) => {
  const b = buildMonth({ lines: c.lines, documents: c.documents ?? [], entries: c.entries ?? [], currency: "EUR", rules: [], answers: new Map(Object.entries(c.answers ?? {})) });
  return Object.fromEntries(c.lines.map(({ bankId, direction }): [string, { do: Do; to?: string }] => {
    const e = b.entries.find((x) => x.bankId === bankId);
    return [bankId, e ? { do: "book", to: direction === "in" ? e.credit : e.debit } : { do: b.questions.some((q) => q.bankId === bankId) ? "ask" : "person" }];
  }));
};

describe.each(CASES)("$id", (c) => {
  it("does what it did", () => { expect(does(c)).toEqual(c.today); });
  it("books nothing that is wrong", () => {
    for (const [id, did] of Object.entries(does(c))) if (did.do === "book") expect(did).toEqual({ do: "book", to: c.right[id]!.to });
  });
});

it("the page counts them, and says that none is confirmed as long as none is", () => {
  const confirmed = CASES.filter((c) => c.confirmed);
  expect(page).toContain(`**${CASES.length} cases, ${confirmed.length} confirmed by an expert.**`);
  for (const c of confirmed) expect(c.confirmed).toEqual({ on: expect.stringMatching(/^\d{4}-\d\d-\d\d$/), rule: expect.stringMatching(/^[\w/-]+\.md@.+$/) });
  expect(new Set(CASES.map((c) => c.id)).size).toBe(CASES.length);
  expect(CASES.length).toBeGreaterThanOrEqual(20);
});
