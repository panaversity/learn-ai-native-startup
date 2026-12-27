// One test per case in SPEC.md, written before match.ts. All data is made up.

import { describe, expect, it } from "vitest";
import { matchBankLine } from "./match.ts";
import type { BankLine, OpenDocument } from "./types.ts";

const line = (change: Partial<BankLine> = {}): BankLine => ({
  date: "2026-03-10",
  amountMinor: 45000,
  currency: "EUR",
  direction: "in",
  reference: "",
  isReversal: false,
  ...change,
});

const doc = (number: string, change: Partial<OpenDocument> = {}): OpenDocument => ({
  id: `id-${number}`,
  number,
  kind: "invoice",
  openMinor: 45000,
  currency: "EUR",
  expectedDate: "2026-03-10",
  ...change,
});

const bill77 = doc("BILL-77", {
  kind: "bill",
  openMinor: 128050,
  currency: "USD",
  expectedDate: "2026-04-08",
});
const twins = [doc("INV-10"), doc("INV-104")];

describe("matchBankLine", () => {
  it("1: matches by reference", () => {
    const result = matchBankLine(line({ reference: "INV-104" }), [
      doc("INV-104", { expectedDate: "2026-03-09" }),
    ]);
    expect(result).toEqual({ kind: "match", documentId: "id-INV-104", basis: "reference" });
  });

  it("2: INV-104 is not INV-10, whatever the case or spacing", () => {
    for (const reference of ["inv 104 thanks", "INV104", "Ref:INV-104."]) {
      expect(matchBankLine(line({ reference }), twins)).toEqual({
        kind: "match",
        documentId: "id-INV-104",
        basis: "reference",
      });
    }
  });

  it("3: INV-10 may be INV-104 cut short, so a person decides", () => {
    expect(matchBankLine(line({ reference: "INV-10" }), twins)).toEqual({
      kind: "ambiguous",
      documentIds: ["id-INV-10", "id-INV-104"],
    });
  });

  it("18: a longer number that doesn't fit the line can't be the one cut short", () => {
    const others = [doc("INV-104", { openMinor: 99 }), doc("INV-105", { expectedDate: "2026-06-01" }), doc("INV-2")];
    expect(matchBankLine(line({ reference: "INV-10" }), [doc("INV-10"), ...others])).toEqual({
      kind: "match",
      documentId: "id-INV-10",
      basis: "reference",
    });
  });

  it("4: two possible matches are ambiguous, never a guess", () => {
    expect(matchBankLine(line({ reference: "payment thanks" }), twins)).toEqual({
      kind: "ambiguous",
      documentIds: ["id-INV-10", "id-INV-104"],
    });
  });

  it("5: day three counts, and a match with no reference says so", () => {
    const paid = line({
      direction: "out", amountMinor: 128050, currency: "USD", date: "2026-04-05",
    });
    expect(matchBankLine(paid, [bill77])).toEqual({
      kind: "match",
      documentId: "id-BILL-77",
      basis: "amount_and_date",
    });
    expect(matchBankLine({ ...paid, date: "2026-04-11" }, [bill77]).kind).toBe("match");
  });

  it("6: day four doesn't count, and names the near miss", () => {
    const paid = line({
      direction: "out", amountMinor: 128050, currency: "USD", date: "2026-04-04",
    });
    const miss = { kind: "no_match", reason: "date", nearMissIds: ["id-BILL-77"] };
    expect(matchBankLine(paid, [bill77])).toEqual(miss);
    expect(matchBankLine({ ...paid, date: "2026-04-12" }, [bill77])).toEqual(miss);
  });

  it("7: money in never settles a bill", () => {
    const received = line({ amountMinor: 128050, currency: "USD", date: "2026-04-08" });
    expect(matchBankLine(received, [bill77])).toMatchObject({ reason: "direction" });
  });

  it("8: a refund out settles a customer credit note, not an invoice", () => {
    const refund = line({ direction: "out", amountMinor: 6000, reference: "CN-5 refund" });
    const credit = doc("CN-5", { kind: "customer_credit", openMinor: 6000 });
    expect(matchBankLine(refund, [doc("INV-6", { openMinor: 6000 }), credit])).toEqual({
      kind: "match",
      documentId: "id-CN-5",
      basis: "reference",
    });
    expect(
      matchBankLine(line({ amountMinor: 6000 }), [{ ...credit, kind: "supplier_credit" }]).kind,
    ).toBe("match");
  });

  it("9: a fee or part payment is not a match, even with the right reference", () => {
    expect(
      matchBankLine(line({ amountMinor: 97100, reference: "INV-201" }), [
        doc("INV-201", { openMinor: 100000 }),
      ]),
    ).toEqual({ kind: "no_match", reason: "amount", nearMissIds: ["id-INV-201"] });
  });

  it("10: the same number in another currency is not a match", () => {
    expect(matchBankLine(line(), [doc("INV-202", { currency: "USD" })])).toMatchObject({
      reason: "currency",
    });
  });

  it("11: a reference that names another document vetoes the match", () => {
    expect(matchBankLine(line({ reference: "INV-98" }), [doc("INV-104")])).toEqual({
      kind: "no_match",
      reason: "reference_conflict",
      nearMissIds: ["id-INV-104"],
    });
  });

  it("12: one payment for two invoices goes to a person", () => {
    expect(
      matchBankLine(line({ amountMinor: 50000, reference: "INV-301 INV-302" }), [
        doc("INV-301", { openMinor: 20000 }),
        doc("INV-302", { openMinor: 30000 }),
      ]),
    ).toMatchObject({ reason: "several_documents_referenced" });
  });

  it("13: the last instalment matches the open balance", () => {
    expect(
      matchBankLine(line({ amountMinor: 40000, reference: "INV-310" }), [
        doc("INV-310", { openMinor: 40000 }),
      ]).kind,
    ).toBe("match");
  });

  it("14: a reversal is never matched", () => {
    expect(
      matchBankLine(line({ reference: "INV-104", isReversal: true }), [doc("INV-104")]),
    ).toMatchObject({ reason: "reversal" });
  });

  it("15: no open documents is a plain no match", () => {
    expect(matchBankLine(line(), [])).toEqual({
      kind: "no_match",
      reason: "no_open_documents",
      nearMissIds: [],
    });
  });

  it("16: bad input throws, on the line and on a document", () => {
    for (const bad of [{ amountMinor: 45000.5 }, { amountMinor: 0 }, { date: "2026-02-30" }]) {
      expect(() => matchBankLine(line(bad), [doc("INV-1")])).toThrow(/amount|date/);
    }
    expect(() => matchBankLine(line(), [doc("INV-1", { openMinor: -5 })])).toThrow(/amount/);
    expect(() => matchBankLine(line(), [doc("INV-1", { expectedDate: "soon" })])).toThrow(/date/);
  });

  it("17: a longer number is not read as a shorter one", () => {
    for (const reference of ["INV-10-4", "INV-10/4", "XINV-10"]) {
      expect(matchBankLine(line({ reference }), [doc("INV-10")])).toMatchObject({
        kind: "match",
        basis: "amount_and_date",
      });
    }
    expect(matchBankLine(line({ reference: "INV-010" }), [doc("INV-10")])).toMatchObject({
      reason: "reference_conflict",
    });
  });
});
