import { describe, expect, it } from "vitest";
import { CloseSession, type Txn } from "../src/close.js";

const txns: Txn[] = [
  { id: "T01", date: "2026-11-02", description: "FLOUR SUPPLIER", amountPkr: 4250, category: "5100" },
  { id: "T02", date: "2026-11-03", description: "MISC DEBIT", amountPkr: 1999, category: null },
  { id: "T03", date: "2026-11-04", description: "ELECTRIC UTILITY", amountPkr: 1180, category: null },
  { id: "T04", date: "2026-11-05", description: "POS SETTLEMENT", amountPkr: -8640, category: "4000" },
  { id: "T05", date: "2026-11-06", description: "CHEQUE 004512", amountPkr: 700, category: null },
  { id: "T06", date: "2026-11-07", description: "TRANSFER TO SAVINGS", amountPkr: 5000, category: null },
];

const options = ["5100", "6100", "6200", "ASK_BOOKKEEPER"];

describe("the month close session", () => {
  it("asks at most three questions, only about unclear transactions", () => {
    const session = new CloseSession(txns, options);
    const questions = session.questions();
    expect(questions).toHaveLength(3);
    expect(questions.map((q) => q.txnId)).toEqual(["T02", "T03", "T05"]);
    expect(questions.map((q) => q.txnId)).not.toContain("T01");
  });

  it("stays open while a question is unanswered", () => {
    const session = new CloseSession(txns, options);
    session.answer("T02", "5100");
    session.answer("T03", "6100");
    expect(session.isClosed()).toBe(false);
  });

  it("closes after every question is answered, and the summary counts each answer", () => {
    const session = new CloseSession(txns, options);
    for (const q of session.questions()) session.answer(q.txnId, options[0]!);
    expect(session.isClosed()).toBe(true);
    const summary = session.summary();
    expect(summary.answered).toBe(3);
    expect(summary.categorized).toBe(5); // T01, T04 and the three answers
  });

  it("keeps 'ask my bookkeeper' as an open item, not a category", () => {
    const session = new CloseSession(txns, options);
    for (const q of session.questions()) session.answer(q.txnId, "ASK_BOOKKEEPER");
    const summary = session.summary();
    // The three asked ones, plus T06, which the round did not reach.
    expect(summary.openItems).toHaveLength(4);
    expect(summary.openItems.filter((i) => i.reason === "owner asked the bookkeeper")).toHaveLength(3);
    expect(summary.categorized).toBe(2); // only T01 and T04
  });

  it("refuses an answer outside the options, and does not count it", () => {
    const session = new CloseSession(txns, options);
    expect(() => session.answer("T02", "9999")).toThrow(/not an option/);
    expect(session.questions().find((q) => q.txnId === "T02")?.answered).toBe(false);
  });

  it("refuses an answer for a transaction that was not asked", () => {
    const session = new CloseSession(txns, options);
    expect(() => session.answer("T01", "5100")).toThrow(/not asked/);
  });
});
