// Why: suggest which open document a bank line settles. SPEC.md has the rules;
// the numbers in the comments are its rule numbers. It suggests and never posts.

import type { BankLine, MatchResult, NoMatchReason, OpenDocument } from "./types.ts";

const WINDOW_DAYS = 3;
const DAY_MS = 86_400_000;

export function matchBankLine(line: BankLine, documents: OpenDocument[]): MatchResult {
  checkAmount(line.amountMinor);
  const paidOn = dayNumber(line.date);
  for (const document of documents) {
    checkAmount(document.openMinor);
    dayNumber(document.expectedDate);
  }

  if (line.isReversal) return noMatch("reversal", []); // 1

  const named = numbersIn(line.reference, documents); // 2
  if (named.size > 1) {
    const mentioned = documents.filter((d) => named.has(normalNumber(d.number)));
    return noMatch("several_documents_referenced", mentioned); // 3
  }

  if (documents.length === 0) return noMatch("no_open_documents", []);

  // 4 to 7: each rule narrows the list. The first to empty it is the reason.
  const rules: [NoMatchReason, (d: OpenDocument) => boolean][] = [
    ["currency", (d) => d.currency === line.currency],
    ["direction", (d) => settledBy(d.kind) === line.direction],
    ["amount", (d) => d.openMinor === line.amountMinor],
    ["date", (d) => Math.abs(dayNumber(d.expectedDate) - paidOn) <= WINDOW_DAYS],
  ];
  let left = documents;
  for (const [reason, fits] of rules) {
    const next = left.filter(fits);
    if (next.length === 0) return noMatch(reason, left);
    left = next;
  }

  // 8: a named document may veto, not only break a tie.
  if (named.size === 1) {
    const agreed = left.filter((d) => named.has(normalNumber(d.number)));
    if (agreed.length === 0) return noMatch("reference_conflict", left);
    // Banks cut references short: INV-10 may be INV-104, so a longer number that also fits stays.
    const [name = ""] = named;
    left = left.filter((d) => normalNumber(d.number).startsWith(name));
  }

  // 9
  const [only, ...others] = left;
  if (only && others.length === 0) {
    return {
      kind: "match",
      documentId: only.id,
      basis: named.size === 1 ? "reference" : "amount_and_date",
    };
  }
  return { kind: "ambiguous", documentIds: left.map((d) => d.id) };
}

function noMatch(reason: NoMatchReason, nearMisses: OpenDocument[]): MatchResult {
  return { kind: "no_match", reason, nearMissIds: nearMisses.map((d) => d.id) };
}

function settledBy(kind: OpenDocument["kind"]): BankLine["direction"] {
  return kind === "invoice" || kind === "supplier_credit" ? "in" : "out";
}

/** "inv 104" and "INV-104" both become "INV104". Leading zeros stay. */
function normalNumber(text: string): string {
  return text.toUpperCase().replace(/[\s-]/g, "");
}

/** Every document number in the text whose prefix one of the open documents uses. */
function numbersIn(reference: string, documents: OpenDocument[]): Set<string> {
  const prefixes = new Set(
    documents.map((d) => /^([A-Z]+)[\s-]?\d+$/i.exec(d.number)?.[1]?.toUpperCase()),
  );
  const found = new Set<string>();
  // Letters then digits, with no letter or digit touching either end, and not
  // followed by a hyphen or slash and more digits (INV-10-4 is another number).
  const pattern = /(?<![A-Z0-9])([A-Z]+)[\s-]?(\d+)(?![A-Z0-9]|[-/]\d)/g;
  for (const [, prefix = "", digits = ""] of reference.toUpperCase().matchAll(pattern)) {
    if (prefixes.has(prefix)) found.add(prefix + digits);
  }
  return found;
}

function checkAmount(amount: number): void {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error(`amount must be a positive whole number of minor units, got ${amount}`);
  }
}

/** Days since 1970, so a time zone or a clock change can't move a date. */
function dayNumber(date: string): number {
  const ms = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(`${date}T00:00:00Z`) : NaN;
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== date) {
    throw new Error(`date must be a real day as YYYY-MM-DD, got "${date}"`);
  }
  return ms / DAY_MS;
}
