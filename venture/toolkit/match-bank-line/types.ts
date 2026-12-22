// Why: the spec's "in and out", as shapes TypeScript can check.

export type BankLine = {
  date: string;
  amountMinor: number;
  currency: string;
  direction: "in" | "out";
  reference: string;
  isReversal: boolean;
};

export type OpenDocument = {
  id: string;
  number: string;
  kind: "invoice" | "bill" | "customer_credit" | "supplier_credit";
  openMinor: number;
  currency: string;
  expectedDate: string;
};

export type NoMatchReason =
  | "reversal"
  | "several_documents_referenced"
  | "no_open_documents"
  | "currency"
  | "direction"
  | "amount"
  | "date"
  | "reference_conflict";

export type MatchResult =
  | { kind: "match"; documentId: string; basis: "reference" | "amount_and_date" }
  | { kind: "ambiguous"; documentIds: string[] }
  | { kind: "no_match"; reason: NoMatchReason; nearMissIds: string[] };
