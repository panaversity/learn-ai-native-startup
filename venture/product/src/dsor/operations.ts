// Why: what each command means: its input, the checks on the books, and when a person must decide.
// The door runs `prepare` twice, before asking and again before posting, so it only reads.
import { z } from "zod";
import { fromMinor, Money, toMinor } from "../money.ts";
import { type Applied, categoryFor, expenseLimit, type Rule } from "../rules/rules.ts";
import { type Caller, Day, Entry, type LedgerPort, Period, type Receipt } from "./port.ts";

const Positive = Money.refine((m) => /[1-9]/.test(m.amount), "more than zero");
// The other checks report an inexact amount, so this one only compares exact ones.
const EXACT = /^\d{1,12}\.\d{2}$/;
const taxFits = (tax: string | undefined, total: string) => !tax || !EXACT.test(tax) || !EXACT.test(total) || toMinor(tax) <= toMinor(total);

export const RecordExpense = z
  .strictObject({
    receiptId: z.string().regex(/^[0-9a-f]{64}$/),
    supplier: z.string().trim().min(1).max(200),
    date: Day,
    money: Positive,
    tax: z.string().regex(EXACT).optional(),
    what: z.string().trim().min(1).max(300),
    paidFrom: z.enum(["bank", "cash", "owner"]),
  })
  .refine((e) => taxFits(e.tax, e.money.amount), "tax can't be more than the total");

export const CloseMonth = z.strictObject({
  period: Period,
  entries: z.array(Entry.extend({ money: Positive })).max(500),
  openLines: z.array(z.strictObject({ bankId: z.string(), why: z.string().min(1).max(300) })).max(500),
});

export type World = { caller: Caller; ledger: LedgerPort; rules: Rule[]; currency: string; today: string; hasReceipt(caller: Caller, sha256: string): Promise<boolean> };
/** What will be posted. The approval covers exactly this. */
export type Posting = { period: string; entries: Entry[]; receipt?: Receipt; closes?: true; openLines?: { bankId: string; why: string }[]; /** What was recorded in the month before its close. Part of what is signed, and not posted again. */ booked?: Entry[] };
export type Prepared = { posting: Posting; controls: Applied[]; needs: string[] };

/** The command breaks a rule that no approval can lift. */
export class Denied extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

const applied = (rule: Rule, result: string): Applied => ({ document: rule.document, version: rule.version, result });
const monthOf = (day: string) => day.slice(0, 7);

async function recordExpense(input: z.infer<typeof RecordExpense>, w: World): Promise<Prepared> {
  if (input.money.currency !== w.currency) throw new Denied("CURRENCY", `This shop's books are in ${w.currency}. A person must enter ${input.money.currency}.`);
  if (input.date > w.today) throw new Denied("FUTURE_DATE", "The date on the receipt is in the future");
  if (!(await w.hasReceipt(w.caller, input.receiptId))) throw new Denied("NO_RECEIPT", "This shop has sent no receipt with that ID");
  const controls: Applied[] = [];
  const needs: string[] = [];

  const limit = expenseLimit(w.rules, input.money.currency);
  if (!limit) needs.push("no approved rule sets a limit");
  else {
    const over = toMinor(input.money.amount) > limit.minor;
    controls.push(applied(limit.rule, over ? "over the limit" : "within the limit"));
    if (over) needs.push(`over the limit of ${fromMinor(limit.minor)}`);
  }
  const category = categoryFor(w.rules, input.what);
  if (category) controls.push(applied(category.rule, category.account));
  else needs.push("no approved rule gives its category");

  const receipt: Receipt = { sha256: input.receiptId, supplier: input.supplier, date: input.date, money: input.money, ...(input.tax && { tax: input.tax }) };
  const seen = await w.ledger.findReceipt(w.caller, receipt);
  if (seen) needs.push(`possible duplicate: ${seen === "same_file" ? "this file was recorded before" : "the same supplier, date and amount were recorded before"}`);
  if (seen) receipt.repeatApproved = true; // it can only be posted once a person has said yes

  const late = (await w.ledger.statement(w.caller, monthOf(input.date)))?.closed === true;
  if (late) needs.push(`${monthOf(input.date)} is closed, so it is entered today`);
  const date = late ? w.today : input.date;

  // Money that left the bank waits in "in-transit" until the bank line books it, so it's counted once.
  const from = { bank: "in-transit", cash: "cash", owner: "owner" }[input.paidFrom];
  const entry: Entry = {
    date, debit: category?.account ?? "unsorted", credit: from, money: input.money,
    description: `${input.supplier}: ${input.what}`.slice(0, 260) + (late ? ` (receipt of ${input.date})` : ""),
  };
  return { posting: { period: monthOf(date), entries: [entry], receipt }, controls, needs };
}

async function closeMonth(input: z.infer<typeof CloseMonth>, w: World): Promise<Prepared> {
  const { period, entries, openLines } = input;
  const statement = await w.ledger.statement(w.caller, period);
  if (!statement) throw new Denied("NO_STATEMENT", `There is no bank statement for ${period}`);
  if (statement.closed) throw new Denied("PERIOD_CLOSED", `${period} is closed. Correct it with a new dated entry.`);

  const accounts = new Map((await w.ledger.listAccounts(w.caller)).map((a) => [a.code, a.kind]));
  const lines = new Map((await w.ledger.listTransactions(w.caller, period)).map((l) => [l.bankId, l]));
  const booked = await w.ledger.listEntries(w.caller, period);

  for (const e of entries) {
    if (monthOf(e.date) !== period) throw new Denied("WRONG_PERIOD", `An entry is dated ${e.date}, outside ${period}`);
    if (!accounts.has(e.debit) || !accounts.has(e.credit)) throw new Denied("UNKNOWN_ACCOUNT", `Unknown account in "${e.description}"`);
    if (e.money.currency !== statement.currency) throw new Denied("CURRENCY", `An entry is in ${e.money.currency}, not ${statement.currency}`);
    const [inBank, outBank] = [accounts.get(e.debit) === "bank", accounts.get(e.credit) === "bank"];
    if (!e.bankId) {
      if (inBank || outBank) throw new Denied("LINE_MISMATCH", `"${e.description}" moves bank money but names no bank line`);
      continue;
    }
    const line = lines.get(e.bankId);
    if (!line) throw new Denied("UNKNOWN_LINE", `There is no bank line ${e.bankId}`);
    if (line.money.currency !== e.money.currency) throw new Denied("CURRENCY", `${e.bankId} is in ${line.money.currency}. A person must enter it.`);
    if (line.isReversal && accounts.get(e.credit) === "income") throw new Denied("REFUND_AS_SALE", `${e.bankId} is money coming back, not a sale`);
    const rightSide = line.direction === "in" ? inBank && !outBank : outBank && !inBank;
    if (!rightSide || line.money.amount !== e.money.amount) throw new Denied("LINE_MISMATCH", `The entry for ${e.bankId} differs from the bank line`);
  }

  const named = [...booked, ...entries].flatMap((e) => e.bankId ?? []).concat(openLines.map((l) => l.bankId));
  if (new Set(named).size !== named.length) throw new Denied("LINE_TWICE", "A bank line is used more than once");
  const unknown = openLines.find((l) => !lines.has(l.bankId));
  if (unknown) throw new Denied("UNKNOWN_LINE", `There is no bank line ${unknown.bankId}`);
  const missing = [...lines.keys()].filter((id) => !named.includes(id));
  if (missing.length) throw new Denied("LINE_MISSING", `Not booked and not on the open list: ${missing.join(", ")}`);

  let books = toMinor(statement.opening);
  for (const e of [...booked, ...entries]) {
    if (accounts.get(e.debit) === "bank") books += toMinor(e.money.amount);
    if (accounts.get(e.credit) === "bank") books -= toMinor(e.money.amount);
  }
  for (const { bankId } of openLines) {
    const line = lines.get(bankId)!;
    if (line.money.currency !== statement.currency) throw new Denied("CURRENCY", `${bankId} is in ${line.money.currency}, so the month can't be reconciled yet`);
    books += line.direction === "in" ? toMinor(line.money.amount) : -toMinor(line.money.amount);
  }
  const difference = toMinor(statement.closing) - books;
  if (difference !== 0n) throw new Denied("NOT_RECONCILED", `The bank statement and the books differ by ${fromMinor(difference)} ${statement.currency}`);

  return { posting: { period, entries, closes: true, openLines, booked: booked.filter((e) => !e.bankId) }, controls: [], needs: ["a month is closed only with the reviewer's signature"] };
}

export const operations = {
  record_expense: { input: RecordExpense, prepare: recordExpense },
  close_month: { input: CloseMonth, prepare: closeMonth },
};
export type Operation = keyof typeof operations;

export function prepare(operation: Operation, input: unknown, world: World): Promise<Prepared> {
  const { input: schema, prepare: run } = operations[operation] as { input: z.ZodType; prepare(input: unknown, w: World): Promise<Prepared> };
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new Denied("INVALID_INPUT", z.prettifyError(parsed.error));
  return run(parsed.data, world);
}
