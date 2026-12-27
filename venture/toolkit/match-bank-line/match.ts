// Match ONE bank line to AT MOST ONE recorded transaction, or say why it can't.
// In bookkeeping a wrong match costs more than no match, so anything uncertain is
// reported, never guessed. The rules are in SPEC.md.

export type BankLine = {
  id: string;
  amountCents: number;
  date: string;
  currency: string;
  reference?: string;
};

export type Transaction = {
  id: string;
  amountCents: number;
  date: string;
  currency: string;
  reference?: string;
};

export type MatchResult =
  | { status: "matched"; transactionId: string }
  | { status: "ambiguous"; candidateIds: string[] }
  | { status: "none" };

const MAX_DAY_GAP = 3;
const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_SHAPE = /^\d{4}-\d{2}-\d{2}$/;

export function matchBankLine(line: BankLine, transactions: Transaction[]): MatchResult {
  assertLine(line);
  if (!Array.isArray(transactions)) throw new Error("transactions must be a list.");
  for (const transaction of transactions) assertTransaction(transaction);

  // A transaction is a candidate only if every rule passes: same currency, exact
  // signed amount, close enough in time, and a reference that doesn't contradict.
  const candidates = transactions.filter(
    (transaction) =>
      transaction.currency === line.currency &&
      transaction.amountCents === line.amountCents &&
      daysApart(line.date, transaction.date) <= MAX_DAY_GAP &&
      referenceMatches(line.reference, transaction.reference),
  );

  if (candidates.length === 0) return { status: "none" };
  if (candidates.length === 1) return { status: "matched", transactionId: candidates[0].id };
  return { status: "ambiguous", candidateIds: candidates.map((transaction) => transaction.id).sort() };
}

function referenceMatches(lineReference?: string, transactionReference?: string): boolean {
  if (!lineReference) return true; // the bank gave no reference: nothing to confirm
  if (!transactionReference) return false; // the bank gave one; the transaction must confirm it
  return normalizeReference(lineReference) === normalizeReference(transactionReference);
}

const normalizeReference = (reference: string): string => reference.trim().toLowerCase();

function daysApart(first: string, second: string): number {
  return Math.abs(parseDay(first) - parseDay(second)) / DAY_MS;
}

// "YYYY-MM-DD" as UTC midnight. UTC keeps the day count free of time zones and DST,
// and the round-trip rejects impossible dates such as 2026-02-30.
function parseDay(date: string): number {
  if (typeof date !== "string" || !DATE_SHAPE.test(date)) {
    throw new Error(`"${date}" is not a date of the form YYYY-MM-DD.`);
  }
  const [year, month, day] = date.split("-").map(Number);
  const time = Date.UTC(year, month - 1, day);
  const parsed = new Date(time);
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new Error(`"${date}" is not a real date.`);
  }
  return time;
}

function assertCents(amount: number): void {
  if (!Number.isInteger(amount)) throw new Error("amountCents must be a whole number of cents.");
}

function assertLine(line: BankLine): void {
  if (!line || typeof line !== "object") throw new Error("line must be an object.");
  if (typeof line.id !== "string" || line.id.length === 0) throw new Error("line.id must be text.");
  assertCents(line.amountCents);
  parseDay(line.date);
  if (typeof line.currency !== "string" || line.currency.length === 0) {
    throw new Error("line.currency must be text.");
  }
}

function assertTransaction(transaction: Transaction): void {
  if (!transaction || typeof transaction !== "object") throw new Error("each transaction must be an object.");
  if (typeof transaction.id !== "string" || transaction.id.length === 0) {
    throw new Error("transaction.id must be text.");
  }
  assertCents(transaction.amountCents);
  parseDay(transaction.date);
  if (typeof transaction.currency !== "string" || transaction.currency.length === 0) {
    throw new Error("transaction.currency must be text.");
  }
}
