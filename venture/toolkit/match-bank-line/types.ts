// The shapes in SPEC.md. Part of the spec, written before any code.

export type Direction = "in" | "out";

export interface BankLine {
  id: string;
  date: string; // YYYY-MM-DD, a real calendar date
  amountPaisa: number; // whole paisa, > 0 (Rs 4,250.00 = 425000)
  direction: Direction;
  currency: string; // e.g. "PKR"
  reference?: string; // cheque no., IBFT/Raast ID, invoice no.
}

// A recorded transaction has the same shape as a bank line.
export type RecordedTx = BankLine;

export type MatchResult =
  | { lineId: string; status: "matched"; txId: string }
  | { lineId: string; status: "no_match"; reason: "no_candidate" | "foreign_currency" }
  | { lineId: string; status: "ambiguous"; candidateTxIds: string[] };
