// Why: what each command means: its input, the checks on the books, and when a person must decide.
// The door runs `prepare` twice, before asking and again before posting, so it only reads.
import { z } from "zod";
import { fromMinor, Money, toMinor } from "../money.ts";
import { type Applied, categoryFor, expenseLimit, type Rule } from "../rules/rules.ts";
import { type BankPart, type Caller, Day, Entry, type Imported, type LedgerPort, partsOf, Period, type Receipt } from "./port.ts";

/** The lines one close can hold. A person checks each, and nobody checks more than this. */
export const MONTH_HOLDS = 500;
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
  entries: z.array(Entry.omit({ undoes: true }).extend({ money: Positive })).max(MONTH_HOLDS),
  openLines: z.array(z.strictObject({ bankId: z.string(), why: z.string().min(1).max(300) })).max(MONTH_HOLDS),
});

const Balance = z.string().regex(/^-?\d{1,12}\.\d{2}$/);
/** What the owner calls a bank account. It can't hold the account's number, which we neither need nor want. */
export const AccountName = z.string().regex(/^[A-Za-z0-9]([A-Za-z0-9 ]{0,28}[A-Za-z0-9])?$/).refine((n) => !/\d{5}|  /.test(n));
export const MOST_ACCOUNTS = 4;
const Code = z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/);
/** A month from the bank, and what the old system knew. Read by `src/import/records.ts`, and checked again here. */
export const Records = z.strictObject({
  period: Period,
  statement: z.strictObject({ opening: Balance, closing: Balance, parts: z.array(z.strictObject({ name: AccountName, opening: Balance, closing: Balance })).min(1).max(MOST_ACCOUNTS).optional() }).nullable(),
  lines: z.array(z.strictObject({ bankId: z.string().min(1).max(200), date: Day, money: Positive, direction: z.enum(["in", "out"]), reference: z.string().min(1).max(500), isReversal: z.boolean(), account: AccountName.optional() })).max(500),
  accounts: z.array(z.strictObject({ code: Code, name: z.string().min(1).max(100), kind: z.enum(["income", "expense", "other"]), ownerOnly: z.boolean() })).max(200),
  documents: z.array(z.strictObject({ id: z.string().min(1).max(200), number: z.string().min(1).max(100), kind: z.enum(["invoice", "bill", "customer_credit", "supplier_credit"]), open: Positive, expectedDate: Day, account: Code })).max(500),
  /** The files as they were sent, by their fingerprints. */
  files: z.array(z.strictObject({ name: z.enum(["bank", "accounts", "documents"]), sha256: z.string().regex(/^[0-9a-f]{64}$/) })).min(1).max(2 + MOST_ACCOUNTS),
}).refine((r) => r.statement !== null || r.lines.length === 0, "bank lines need the balances they lie between");
export type Records = z.infer<typeof Records>;

export const UndoExpense = z.strictObject({ period: Period, entryId: z.string().min(1).max(300), why: z.string().trim().min(1).max(200) });

export type World = { caller: Caller; ledger: LedgerPort; rules: Rule[]; currency: string; today: string; hasReceipt(caller: Caller, sha256: string): Promise<boolean>; hasFile(caller: Caller, sha256: string): Promise<boolean> };
/** What will be posted. The approval covers exactly this. */
export type Posting = { period: string; entries: Entry[]; receipt?: Receipt; closes?: true; openLines?: { bankId: string; why: string }[]; /** What was recorded in the month before its close. Part of what is signed, and not posted again. */ booked?: Entry[]; /** Records that come in, and no entries. */ records?: Imported };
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

/** Each bank account goes on where it ended. One that still held money and isn't there any more was forgotten: its payments would be missed, and nobody would know. */
function follows(first: BankPart[], second: BankPart[], gap: (p: BankPart, next: string) => string) {
  for (const p of first) {
    const next = second.find((s) => s.name.toLowerCase() === p.name.toLowerCase());
    if (!next && toMinor(p.closing) !== 0n) throw new Denied("ACCOUNT_MISSING", `The bank account "${p.name}" held ${p.closing} at the end of one month and isn't in the next. Bring in all accounts of a month together, each with the name it had`);
    if (next && next.opening !== p.closing) throw new Denied("GAP", `${first.length > 1 ? `${p.name}: ` : ""}${gap(p, next.opening)}`);
  }
}

async function importRecords(input: Records, w: World): Promise<Prepared> {
  const { period, statement, lines, accounts, documents, files } = input;
  for (const { sha256 } of files) if (!(await w.hasFile(w.caller, sha256))) throw new Denied("NO_FILE", "This shop has sent no such file");
  if ([...lines.map((l) => l.money), ...documents.map((d) => d.open)].some((m) => m.currency !== w.currency)) throw new Denied("CURRENCY", `This shop's books are in ${w.currency}`);
  const twice = (all: string[]) => new Set(all).size !== all.length;
  if (twice(lines.map((l) => l.bankId))) throw new Denied("LINE_TWICE", "A bank line is there twice");
  if (lines.some((l) => monthOf(l.date) !== period)) throw new Denied("WRONG_PERIOD", `A bank line is outside ${period}`);

  const there = await w.ledger.listAccounts(w.caller);
  const codes = [...there, ...accounts].map((a) => a.code);
  if (twice(codes)) throw new Denied("ALREADY_THERE", "An account with one of these codes is there already");
  const open = await w.ledger.listOpenDocuments(w.caller);
  if (twice([...open, ...documents].map((d) => d.id))) throw new Denied("ALREADY_THERE", "One of these invoices or bills is there already");
  if (documents.some((d) => !codes.includes(d.account))) throw new Denied("UNKNOWN_ACCOUNT", "An invoice or bill names an account that isn't there");

  if (statement) {
    if ((await w.ledger.statement(w.caller, period)) || (await w.ledger.listTransactions(w.caller, period)).length) throw new Denied("ALREADY_THERE", `${period} has its bank records already`);
    const parts = partsOf(statement);
    if (twice(parts.map((p) => p.name.toLowerCase()))) throw new Denied("ALREADY_THERE", "Two bank accounts have the same name");
    const nameless = parts.length === 1 ? parts[0]!.name : undefined;
    if (lines.some((l) => !parts.some((p) => p.name === (l.account ?? nameless)))) throw new Denied("UNKNOWN_ACCOUNT", "A bank line names a bank account that isn't in this statement");
    // Each account by itself. Two mistakes that cancel each other out would pass if only the sum were looked at.
    for (const p of parts) {
      const end = lines.filter((l) => (l.account ?? nameless) === p.name).reduce((sum, l) => sum + (l.direction === "in" ? 1n : -1n) * toMinor(l.money.amount), toMinor(p.opening));
      if (end !== toMinor(p.closing)) throw new Denied("NOT_RECONCILED", "The bank lines don't lead from the opening balance to the closing one");
    }
    const sum = (of: "opening" | "closing") => parts.reduce((all, p) => all + toMinor(p[of]), 0n);
    if (sum("opening") !== toMinor(statement.opening) || sum("closing") !== toMinor(statement.closing)) throw new Denied("NOT_RECONCILED", "The balances of the bank accounts don't add up to those of the month");
    const [before, after] = [await w.ledger.statement(w.caller, nextTo(period, -1)), await w.ledger.statement(w.caller, nextTo(period, 1))];
    if (before) follows(partsOf(before), parts, (p, next) => `The month before ended at ${p.closing} ${w.currency}, and this one starts at ${next}`);
    if (after) follows(parts, partsOf(after), (p, next) => `The month after starts at ${next} ${w.currency}, and this one ends at ${p.closing}`);
  }
  return {
    posting: { period, entries: [], records: { statement, currency: w.currency, lines, accounts, documents } }, controls: [],
    needs: ["the books start from these records, so the accountant checks them first"],
  };
}
const nextTo = (period: string, by: 1 | -1) => new Date(Date.UTC(Number(period.slice(0, 4)), Number(period.slice(5)) - 1 + by, 1)).toISOString().slice(0, 7);

/** The entry stays, and an opposite one takes it back. */
async function undoExpense({ period, entryId, why }: z.infer<typeof UndoExpense>, w: World): Promise<Prepared> {
  const entry = (await w.ledger.listBooked(w.caller, period)).find((e) => e.id === entryId);
  if (!entry?.supplier || entry.bankId) throw new Denied("NOT_AN_EXPENSE", "Only an expense that was recorded from a receipt can be undone here");
  const closed = (await w.ledger.statement(w.caller, period))?.closed === true;
  const date = closed ? w.today : entry.date;
  for (const month of new Set([period, monthOf(w.today)])) {
    if ((await w.ledger.listEntries(w.caller, month)).some((e) => e.undoes === entryId)) throw new Denied("ALREADY_UNDONE", "This expense was undone before");
  }
  const back: Entry = { date, debit: entry.credit, credit: entry.debit, money: entry.money, description: `Undone: ${entry.description}`.slice(0, 300), undoes: entryId };
  return { posting: { period: monthOf(date), entries: [back] }, controls: [], needs: [`an expense is taken back. The owner says: ${why}`, ...(closed ? [`${period} is closed, so it is entered today`] : [])] };
}

export const operations = {
  import_records: { input: Records, prepare: importRecords },
  undo_expense: { input: UndoExpense, prepare: undoExpense },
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
