// Why: the one interface to a shop's books, whatever system holds them.
import { z } from "zod";
import { Money } from "../money.ts";

/** Who is asking. It comes from a verified sign-in, never from a tool, a message or the model. */
export type Caller = {
  companyId: string;
  memberId: string;
  /** "agent" when the worker acts for the member, "direct" when the person acts on our page, "screen" when they click on our screen in an AI app, "confirmed" when that app asked them, and "code" when they typed the code we sent. */
  via: "agent" | "direct" | "screen" | "confirmed" | "code";
  /** The worker or the key that acts for the member, and all that it may do. The member's role is checked as well. */
  within?: { name: string; may: readonly string[] };
};

export const PERIOD = /^\d{4}-(0[1-9]|1[0-2])$/;
export const Day = z.iso.date();
export const Period = z.string().regex(PERIOD, "a month like 2026-11");

export const Entry = z.strictObject({
  date: Day,
  debit: z.string().min(1),
  credit: z.string().min(1),
  money: Money,
  description: z.string().min(1).max(300),
  bankId: z.string().optional().describe("The bank line this entry books, if any"),
  documentId: z.string().optional().describe("The invoice or bill this entry settles, if any"),
  undoes: z.string().optional().describe("The entry this one takes back, if any"),
});
export type Entry = z.infer<typeof Entry>;

export type Account = { code: string; name: string; kind: "bank" | "cash" | "income" | "expense" | "owner" | "other"; /** Payroll and the like, which a viewer may not see. */ ownerOnly?: boolean };
/** An entry in the books, with an ID to point at, and the supplier if it came with a receipt. */
export type BookedEntry = Entry & { id: string; supplier?: string };
export type BankLine = { bankId: string; date: string; money: Money; direction: "in" | "out"; reference: string; isReversal: boolean; /** Which of the shop's bank accounts, as its owner calls it. */ account?: string | undefined };
export type OpenDocument = { id: string; number: string; kind: "invoice" | "bill" | "customer_credit" | "supplier_credit"; open: Money; expectedDate: string; /** Where its payment is booked. */ account: string };
/** One of a shop's bank accounts in one month. */
export type BankPart = { name: string; opening: string; closing: string };
/** All bank accounts of the shop together. `parts` are they one by one. */
export type Statement = { opening: string; closing: string; currency: string; closed: boolean; parts?: BankPart[] | undefined };
/** What an account is called when nobody gave it a name. */
export const BANK = "Bank";
export const partsOf = (s: { opening: string; closing: string; parts?: BankPart[] | undefined }): BankPart[] => s.parts ?? [{ name: BANK, opening: s.opening, closing: s.closing }];
export type Receipt = { sha256: string; supplier: string; date: string; money: Money; tax?: string | undefined; /** A person approved recording it again. */ repeatApproved?: true };
/** What a shop brings from its bank and its old system, all checked. */
export type Imported = { statement: { opening: string; closing: string; parts?: BankPart[] | undefined } | null; currency: string; lines: BankLine[]; accounts: Account[]; documents: OpenDocument[] };

/** The books refused, and nothing changed. Any other error means that the outcome isn't known. */
export class Refused extends Error {
  constructor(readonly code: "PERIOD_CLOSED" | "ALREADY_BOOKED" | "ALREADY_THERE" | "UNKNOWN_ACCOUNT" | "DUPLICATE_RECEIPT" | "NOT_ACCEPTED", message: string) {
    super(message);
  }
}

export interface LedgerPort {
  listAccounts(caller: Caller): Promise<Account[]>;
  listTransactions(caller: Caller, period: string): Promise<BankLine[]>;
  /** Invoices and bills no entry has settled yet. */
  listOpenDocuments(caller: Caller): Promise<OpenDocument[]>;
  listEntries(caller: Caller, period: string): Promise<Entry[]>;
  /** The same entries, to answer a question from and to name as evidence. */
  listBooked(caller: Caller, period: string): Promise<BookedEntry[]>;
  statement(caller: Caller, period: string): Promise<Statement | null>;
  /** A receipt with the same file, or the same supplier, date and amount. */
  findReceipt(caller: Caller, receipt: Receipt): Promise<"same_file" | "same_details" | null>;
  /** Keeps each bank line once, by the bank's own ID. Returns how many are new. */
  addBankLines(caller: Caller, period: string, lines: BankLine[]): Promise<number>;
  /** All or nothing. The same key posts once, however often it is called. */
  postEntries(caller: Caller, period: string, entries: Entry[], key: string, receipt?: Receipt): Promise<void>;
  /** Brings a shop's own records in, all or nothing, and once for each key. */
  importRecords(caller: Caller, period: string, records: Imported, key: string): Promise<void>;
  closePeriod(caller: Caller, period: string): Promise<void>;
  /** Was this key posted? Used to settle an unknown outcome. */
  wasPosted(caller: Caller, key: string): Promise<boolean>;
}
