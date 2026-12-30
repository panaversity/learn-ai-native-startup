// Matches each bank line to the recorded transaction it pays, or says there is none.
// Written to SPEC.md and match.test.ts. It only suggests: nothing is posted, changed or deleted.
import type { BankLine, MatchResult, RecordedTx } from "./types.ts";

const MAX_DAYS_APART = 3; // SPEC rule 4
const DAY_MS = 24 * 60 * 60 * 1000;

export function matchBankLines(
  lines: BankLine[],
  recorded: RecordedTx[],
  businessCurrency: string,
): MatchResult[] {
  // Rule 9: check every input first, so bad data fails loudly instead of being skipped.
  for (const item of [...lines, ...recorded]) validate(item);

  // Step 1: for each line, the candidates that pass rules 1 to 5.
  const candidatesByLine = lines.map((bankLine) => {
    const home = businessCurrency.toUpperCase(); // founder's decision 11 Dec 2026: currency ignores case
    if (bankLine.currency.toUpperCase() !== home) return null; // rule 1: foreign currency
    let candidates = recorded.filter(
      (t) =>
        t.currency.toUpperCase() === home &&
        t.direction === bankLine.direction && // rule 2
        t.amountPaisa === bankLine.amountPaisa && // rule 3
        Math.abs(dayNumber(t.date) - dayNumber(bankLine.date)) <= MAX_DAYS_APART && // rule 4
        !referencesConflict(bankLine.reference, t.reference), // rule 5
    );
    const lineRef = normalize(bankLine.reference);
    if (lineRef) {
      const sameRef = candidates.filter((t) => normalize(t.reference) === lineRef);
      if (sameRef.length === 1) candidates = sameRef; // rule 5: a matching reference settles it
    }
    return candidates.map((t) => t.id);
  });

  // Rule 7: how many lines would take each transaction as their only candidate.
  const claims = new Map<string, number>();
  for (const ids of candidatesByLine) {
    if (ids && ids.length === 1) claims.set(ids[0]!, (claims.get(ids[0]!) ?? 0) + 1);
  }

  // Step 2: one result per line, in input order (rules 6 and 7).
  return lines.map((bankLine, i): MatchResult => {
    const ids = candidatesByLine[i]!;
    if (ids === null) return { lineId: bankLine.id, status: "no_match", reason: "foreign_currency" };
    if (ids.length === 0) return { lineId: bankLine.id, status: "no_match", reason: "no_candidate" };
    if (ids.length === 1 && claims.get(ids[0]!) === 1) {
      return { lineId: bankLine.id, status: "matched", txId: ids[0]! };
    }
    return { lineId: bankLine.id, status: "ambiguous", candidateTxIds: [...ids].sort() };
  });
}

function normalize(reference: string | undefined): string {
  return (reference ?? "").trim().toLowerCase();
}

function referencesConflict(a: string | undefined, b: string | undefined): boolean {
  const x = normalize(a);
  const y = normalize(b);
  return x !== "" && y !== "" && x !== y;
}

// Whole days since 1970-01-01 (UTC), so the time zone never moves a date.
function dayNumber(date: string): number {
  return Math.round(Date.parse(`${date}T00:00:00Z`) / DAY_MS);
}

function validate(item: BankLine): void {
  // The round trip catches dates that don't exist: Date.parse("2026-02-30") quietly rolls over to 2 March.
  const parsed = Date.parse(`${item.date}T00:00:00Z`);
  const real = !Number.isNaN(parsed) && new Date(parsed).toISOString().slice(0, 10) === item.date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(item.date) || !real) {
    throw new Error(`${item.id}: invalid date "${item.date}", expected YYYY-MM-DD`);
  }
  if (typeof item.amountPaisa !== "number") {
    // founder's decision 11 Dec 2026: say what type arrived
    const kind = typeof item.amountPaisa === "string" ? "text" : typeof item.amountPaisa;
    throw new Error(`${item.id}: amount must be a number of paisa, got ${kind} "${String(item.amountPaisa)}"`);
  }
  if (!Number.isInteger(item.amountPaisa) || item.amountPaisa <= 0) {
    throw new Error(`${item.id}: amount must be a whole number of paisa greater than 0, got ${item.amountPaisa}`);
  }
  if (item.direction !== "in" && item.direction !== "out") {
    throw new Error(`${item.id}: direction must be "in" or "out", got "${String(item.direction)}"`);
  }
}
