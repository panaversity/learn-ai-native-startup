// The sandbox's made-up world. Every row is invented; the amounts are chosen to
// exercise the review questions (a duplicate, a missing receipt, a wrong account).

import type { SandboxEntry, SandboxQuestion, SandboxWorld } from "./types.js";
import { SANDBOX_COMPANY_ID } from "./types.js";

const entries: SandboxEntry[] = [
  { id: "sbx-e01", date: "2026-11-02", description: "Shop rent, November", amount: "45000.00", currency: "PKR", account: "6300 Rent" },
  { id: "sbx-e02", date: "2026-11-03", description: "Supplier invoice - towels", amount: "12500.00", currency: "PKR", account: "5100 Cost of goods sold" },
  { id: "sbx-e03", date: "2026-11-03", description: "Supplier invoice - towels (again)", amount: "12500.00", currency: "PKR", account: "5100 Cost of goods sold" },
  { id: "sbx-e04", date: "2026-11-05", description: "Electricity bill", amount: "8740.50", currency: "PKR", account: "6400 Utilities" },
  { id: "sbx-e05", date: "2026-11-09", description: "Card machine fee", amount: "312.75", currency: "PKR", account: "6500 Bank charges" },
  { id: "sbx-e06", date: "2026-11-12", description: "Staff salary - November", amount: "38000.00", currency: "PKR", account: "6100 Salaries" },
  { id: "sbx-e07", date: "2026-11-18", description: "Cash sale, no receipt", amount: "2400.00", currency: "PKR", account: "4000 Sales" },
  { id: "sbx-e08", date: "2026-11-20", description: "Repair - door hinge", amount: "1500.00", currency: "PKR", account: "6600 Repairs" },
  { id: "sbx-e09", date: "2026-11-27", description: "Monthly bank charge", amount: "150.00", currency: "PKR", account: "6500 Bank charges" },
  { id: "sbx-e10", date: "2026-11-30", description: "Owner drawing", amount: "10000.00", currency: "PKR", account: "3000 Drawings" },
];

const questions: SandboxQuestion[] = [
  { id: "sbx-q01", entryId: "sbx-e02", question: "Is this invoice a duplicate of another entry?", suggestion: "sbx-e03 looks like the same invoice paid twice - check the bill numbers." },
  { id: "sbx-q02", entryId: "sbx-e07", question: "This sale has no receipt. What should I do with it?", suggestion: "Ask the owner for the slip; if it is lost, record it as a cash sale with a note." },
  { id: "sbx-q03", entryId: "sbx-e10", question: "Is an owner drawing an expense?", suggestion: "It is not an expense: it reduces the owner's equity, so keep it out of the profit total." },
];

/** A fresh copy each call, so a reset never shares objects with an earlier world. */
export function sandboxWorld(): SandboxWorld {
  return {
    companyId: SANDBOX_COMPANY_ID,
    entries: entries.map((e) => ({ ...e })),
    questions: questions.map((q) => ({ ...q })),
  };
}
