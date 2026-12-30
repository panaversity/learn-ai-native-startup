// One test per case in SPEC.md, written before match.ts.
// These tests are the founder's. The code must change to pass them; the tests must not change to pass the code.
import { describe, expect, it } from "vitest";
import { matchBankLines } from "./match.ts";
import type { BankLine, RecordedTx } from "./types.ts";

// Small helpers so each case reads like a row of the spec table. Amounts in rupees, turned into paisa.
const rs = (rupees: number) => Math.round(rupees * 100);
function line(id: string, date: string, rupees: number, extra: Partial<BankLine> = {}): BankLine {
  return { id, date, amountPaisa: rs(rupees), direction: "out", currency: "PKR", ...extra };
}
function tx(id: string, date: string, rupees: number, extra: Partial<RecordedTx> = {}): RecordedTx {
  return { id, date, amountPaisa: rs(rupees), direction: "out", currency: "PKR", ...extra };
}

describe("matchBankLines (SPEC.md cases)", () => {
  it("1. plain match: same amount, same day", () => {
    expect(matchBankLines([line("L1", "2026-12-03", 4250)], [tx("T1", "2026-12-03", 4250)], "PKR")).toEqual([
      { lineId: "L1", status: "matched", txId: "T1" },
    ]);
  });

  it("2. recorded 3 days apart still matches", () => {
    expect(matchBankLines([line("L1", "2026-12-05", 1800)], [tx("T1", "2026-12-02", 1800)], "PKR")).toEqual([
      { lineId: "L1", status: "matched", txId: "T1" },
    ]);
  });

  it("3. 4 days apart is no match", () => {
    expect(matchBankLines([line("L1", "2026-12-06", 1800)], [tx("T1", "2026-12-02", 1800)], "PKR")).toEqual([
      { lineId: "L1", status: "no_match", reason: "no_candidate" },
    ]);
  });

  it("4. two possible matches: ambiguous, never a guess", () => {
    const result = matchBankLines(
      [line("L1", "2026-12-10", 2000)],
      [tx("T2", "2026-12-10", 2000), tx("T1", "2026-12-09", 2000)],
      "PKR",
    );
    expect(result).toEqual([{ lineId: "L1", status: "ambiguous", candidateTxIds: ["T1", "T2"] }]);
  });

  it("5. a matching reference settles it (trimmed, any case)", () => {
    const result = matchBankLines(
      [line("L1", "2026-12-10", 2000, { reference: " ibft-7781 " })],
      [tx("T1", "2026-12-10", 2000, { reference: "IBFT-7781" }), tx("T2", "2026-12-10", 2000)],
      "PKR",
    );
    expect(result).toEqual([{ lineId: "L1", status: "matched", txId: "T1" }]);
  });

  it("6. conflicting references are no match", () => {
    const result = matchBankLines(
      [line("L1", "2026-12-12", 3500, { reference: "CHQ-104" })],
      [tx("T1", "2026-12-12", 3500, { reference: "CHQ-105" })],
      "PKR",
    );
    expect(result).toEqual([{ lineId: "L1", status: "no_match", reason: "no_candidate" }]);
  });

  it("7. split payment: never adds transactions up", () => {
    const result = matchBankLines(
      [line("L1", "2026-12-15", 10000)],
      [tx("T1", "2026-12-15", 6000), tx("T2", "2026-12-15", 4000)],
      "PKR",
    );
    expect(result).toEqual([{ lineId: "L1", status: "no_match", reason: "no_candidate" }]);
  });

  it("8. refund in does not match the purchase out", () => {
    const result = matchBankLines(
      [line("L1", "2026-12-18", 1200, { direction: "in" })],
      [tx("T1", "2026-12-17", 1200, { direction: "out" })],
      "PKR",
    );
    expect(result).toEqual([{ lineId: "L1", status: "no_match", reason: "no_candidate" }]);
  });

  it("9. refund in matches a refund recorded as money in", () => {
    const result = matchBankLines(
      [line("L1", "2026-12-18", 1200, { direction: "in" })],
      [tx("T1", "2026-12-18", 1200, { direction: "in" })],
      "PKR",
    );
    expect(result).toEqual([{ lineId: "L1", status: "matched", txId: "T1" }]);
  });

  it("10. a line in another currency is no match, never converted", () => {
    const result = matchBankLines(
      [line("L1", "2026-12-20", 50, { currency: "USD" })],
      [tx("T1", "2026-12-20", 5000)],
      "PKR",
    );
    expect(result).toEqual([{ lineId: "L1", status: "no_match", reason: "foreign_currency" }]);
  });

  it("11. one transaction is never used for two lines", () => {
    const result = matchBankLines(
      [line("L1", "2026-12-22", 750), line("L2", "2026-12-22", 750)],
      [tx("T1", "2026-12-22", 750)],
      "PKR",
    );
    expect(result).toEqual([
      { lineId: "L1", status: "ambiguous", candidateTxIds: ["T1"] },
      { lineId: "L2", status: "ambiguous", candidateTxIds: ["T1"] },
    ]);
  });

  // Added after the co-founder talk (prompt 6): the monthly close is where lines and entries straddle two months.
  it("15. a payment across the year end still matches (31 Dec line, 2 Jan entry)", () => {
    expect(matchBankLines([line("L1", "2026-12-31", 3000)], [tx("T1", "2027-01-02", 3000)], "PKR")).toEqual([
      { lineId: "L1", status: "matched", txId: "T1" },
    ]);
  });

  it("12. no bank lines gives an empty result", () => {
    expect(matchBankLines([], [tx("T1", "2026-12-01", 500)], "PKR")).toEqual([]);
  });

  it("13. nothing recorded yet: every line is no match, in input order", () => {
    const result = matchBankLines([line("L2", "2026-12-02", 900), line("L1", "2026-12-01", 500)], [], "PKR");
    expect(result).toEqual([
      { lineId: "L2", status: "no_match", reason: "no_candidate" },
      { lineId: "L1", status: "no_match", reason: "no_candidate" },
    ]);
  });

  it("14a. an amount of zero throws, naming the line", () => {
    expect(() => matchBankLines([line("L9", "2026-12-01", 0)], [], "PKR")).toThrow(/L9/);
  });

  it("14b. a date that doesn't exist throws, naming the transaction", () => {
    expect(() => matchBankLines([line("L1", "2026-02-28", 500)], [tx("T9", "2026-02-30", 500)], "PKR")).toThrow(/T9/);
  });
  // Added 11 Dec 2026 from the founder's decisions on REVIEW.md findings 3 and 5 (written by Claude, failing first).
  it("16. currency ignores case: a line in \"pkr\" still matches a PKR entry", () => {
    expect(matchBankLines([line("L1", "2026-12-03", 4250, { currency: "pkr" })], [tx("T1", "2026-12-03", 4250)], "PKR")).toEqual([
      { lineId: "L1", status: "matched", txId: "T1" },
    ]);
  });

  it("17. an amount sent as text says it was text", () => {
    const bad = { ...line("L7", "2026-12-01", 1), amountPaisa: "425000" as unknown as number };
    expect(() => matchBankLines([bad], [], "PKR")).toThrow(/L7.*text/);
  });
});
