// Written by hand from SPEC.md, BEFORE match.ts existed.
// One test per spec case, including the awkward ones.

import { describe, expect, it } from "vitest";
import { matchBankLine, type BankLine, type Transaction } from "./match.js";

const line = (over: Partial<BankLine> = {}): BankLine => ({
  id: "L-1",
  amountCents: -425000,
  date: "2026-12-10",
  currency: "USD",
  ...over,
});

const tx = (over: Partial<Transaction> = {}): Transaction => ({
  id: "T-1",
  amountCents: -425000,
  date: "2026-12-10",
  currency: "USD",
  ...over,
});

describe("matchBankLine", () => {
  // Case 1
  it("matches an exact amount on the same day", () => {
    expect(matchBankLine(line(), [tx()])).toEqual({ status: "matched", transactionId: "T-1" });
  });

  // Case 2
  it("matches three calendar days apart, in either direction", () => {
    expect(matchBankLine(line({ date: "2026-12-10" }), [tx({ date: "2026-12-13" })])).toEqual({
      status: "matched",
      transactionId: "T-1",
    });
    expect(matchBankLine(line({ date: "2026-12-10" }), [tx({ date: "2026-12-07" })])).toEqual({
      status: "matched",
      transactionId: "T-1",
    });
  });

  // Case 3
  it("does not match four days apart", () => {
    expect(matchBankLine(line({ date: "2026-12-10" }), [tx({ date: "2026-12-14" })])).toEqual({
      status: "none",
    });
  });

  // Case 4
  it("reports every candidate when two transactions could match", () => {
    expect(matchBankLine(line(), [tx({ id: "T-2" }), tx({ id: "T-1" })])).toEqual({
      status: "ambiguous",
      candidateIds: ["T-1", "T-2"],
    });
  });

  // Case 5
  it("does not match a split payment to one line", () => {
    expect(
      matchBankLine(line({ amountCents: -10000 }), [
        tx({ id: "T-1", amountCents: -6000 }),
        tx({ id: "T-2", amountCents: -4000 }),
      ]),
    ).toEqual({ status: "none" });
  });

  // Case 6
  it("matches a refund only to the refund transaction, never the original sale", () => {
    const refundLine = line({ amountCents: 5000 });
    expect(matchBankLine(refundLine, [tx({ id: "T-1", amountCents: -5000 })])).toEqual({
      status: "none",
    });
    expect(matchBankLine(refundLine, [tx({ id: "T-2", amountCents: 5000 })])).toEqual({
      status: "matched",
      transactionId: "T-2",
    });
  });

  // Case 7
  it("never matches a transaction in another currency", () => {
    expect(matchBankLine(line(), [tx({ currency: "EUR" })])).toEqual({ status: "none" });
  });

  // Case 8
  it("rejects a candidate when the bank reference does not match", () => {
    expect(matchBankLine(line({ reference: "INV-7" }), [tx({ reference: "INV-8" })])).toEqual({
      status: "none",
    });
    expect(matchBankLine(line({ reference: "inv-7 " }), [tx({ reference: "INV-7" })])).toEqual({
      status: "matched",
      transactionId: "T-1",
    });
  });

  it("rejects a candidate with no reference when the bank line has one", () => {
    expect(matchBankLine(line({ reference: "INV-7" }), [tx()])).toEqual({ status: "none" });
  });

  // Case 9
  it("returns none for an empty list", () => {
    expect(matchBankLine(line(), [])).toEqual({ status: "none" });
  });

  // Case 10
  it("throws on a wrong input type instead of guessing", () => {
    expect(() => matchBankLine(line(), "not a list" as unknown as Transaction[])).toThrow(/list/);
    expect(() => matchBankLine(line({ amountCents: 1.5 }), [])).toThrow(/cents/);
    expect(() => matchBankLine(line({ date: "10/12/2026" }), [])).toThrow(/date/);
  });

  // Added after the review found that a transaction's date was never validated
  // unless the transaction became a candidate. The amount differs, so it never does.
  it("validates every transaction's date, even when it never becomes a candidate", () => {
    expect(() => matchBankLine(line(), [tx({ date: "banana", amountCents: 1 })])).toThrow(/date/);
  });
});
