// Why: situations that a general tool gets wrong and a good bookkeeper gets right. This list is meant to become the map
// of our moat. TODAY IT IS A DRAFT: an AI wrote it. None is a real scenario, and no expert confirmed one. docs/edge-cases.md
import type { BankLine, Entry, OpenDocument } from "../../src/dsor/port.ts";

export type Do = "book" | "ask" | "person";
export type EdgeCase = {
  id: string;
  /** What happened, as the shop would tell it. The amounts, names and dates are made up. */
  situation: string;
  lines: BankLine[];
  documents?: OpenDocument[];
  entries?: Entry[];
  answers?: Record<string, string>;
  /** What the AI thinks is right for each line. `account` or `document` where it can be booked at once. */
  right: Record<string, { do: Do; to?: string; because: string }>;
  /** What our code does now. "ask" goes to the owner, "person" to the accountant. If this changes, the test says so. */
  today: Record<string, { do: Do; to?: string }>;
  generic: string;
  /** The expert's own words, the day and the rule's document and version. Only the expert fills this in, through the founder. */
  confirmed: null | { on: string; rule: string };
};

const m = (amount: string, currency = "EUR") => ({ amount, currency });
let n = 0;
const l = (date: string, direction: "in" | "out", amount: string, reference: string, more: Partial<BankLine> = {}): BankLine => ({ bankId: `l${(n += 1)}`, date, direction, money: m(amount), reference, isReversal: false, ...more });
const d = (number: string, kind: OpenDocument["kind"], amount: string, expectedDate: string, account: string): OpenDocument => ({ id: number.toLowerCase(), number, kind, open: m(amount), expectedDate, account });
type Out = { do: Do; to?: string };
const one = (id: string, situation: string, line: BankLine, right: Out, because: string, today: Out, generic: string, more: Partial<EdgeCase> = {}): EdgeCase =>
  ({ id, situation, lines: [line], right: { [line.bankId]: { ...right, because } }, today: { [line.bankId]: today }, generic, confirmed: null, ...more });
const ask: Out = { do: "ask" }, person: Out = { do: "person" };
const book = (to: string): Out => ({ do: "book", to });

export const CASES: EdgeCase[] = [
  one("card-takings-net", "The card company pays yesterday's sales less its fee: 485.50 for sales of 500.00", l("2026-11-04", "in", "485.50", "CARDPAY SETTLEMENT 0311"), ask, "Sales are 500.00 and the fee is a cost of 14.50. Booking 485.50 as sales hides both", ask, "Books 485.50 as sales, so sales and costs are both too low"),
  one("card-takings-weekend", "Friday, Saturday and Sunday arrive on Monday in one sum, over the end of the month", l("2026-12-01", "in", "1260.00", "CARDPAY SETTLEMENT 27-29/11"), ask, "The sales belong to November though the money came in December", ask, "Counts all of it as December's sales"),
  one("market-cash", "A market stall pays in cash, less what was spent there on the day", l("2026-11-09", "in", "310.00", "CASH DEPOSIT BRANCH 12"), ask, "The day's sales were more: some cash went on parking and bags first", ask, "Books the deposit as the day's sales"),
  one("owner-lends", "The owner moves savings in to pay the rent", l("2026-11-02", "in", "2000.00", "TRANSFER J SAVINGS"), ask, "Owner's money, and not a sale", ask, "Money in from outside: income"),
  one("owner-takes", "A round sum each Friday to a person's name", l("2026-11-06", "out", "400.00", "STANDING ORDER HOME"), ask, "What the owner takes isn't a cost of the shop", ask, "Books it as wages"),
  one("supermarket-cleaning", "A supermarket, for bin bags and bleach", l("2026-11-11", "out", "23.40", "FRESHMART 221"), ask, "What it was for decides, and the bank doesn't say", ask, "The seller is a supermarket: groceries, or personal"),
  one("credit-note-reverses", "A supplier's credit note cancels last month's bill, and pays it back", l("2026-11-12", "in", "120.00", "CN-55 MILL AND CO"), book("purchases"), "It lowers what the goods cost. It isn't income", book("purchases"), "Money in: income", { documents: [d("CN-55", "supplier_credit", "120.00", "2026-11-12", "purchases")] }),
  one("credit-noted-invoice", "A credit note and an invoice of the same amount are open together", l("2026-11-12", "out", "90.00", "MILL AND CO"), person, "Paying out can settle the bill or be a refund, and the text names neither", person, "Takes the first that fits", { documents: [d("BILL-9", "bill", "90.00", "2026-11-11", "purchases"), d("CC-3", "customer_credit", "90.00", "2026-11-12", "sales")] }),
  one("paid-net-of-credit", "A supplier is paid 450.00: a bill of 500.00 less a credit of 50.00", l("2026-11-16", "out", "450.00", "BILL-31 LESS CN-8"), person, "One payment settles two papers, in two directions", ask, "Finds no 450.00, and makes a new cost of it"),
  one("early-discount", "A bill of 1,000.00, paid within the week, less two per cent", l("2026-11-05", "out", "980.00", "BILL-40"), person, "The bill is settled in full, and 20.00 is a discount we got", ask, "Leaves 20.00 owed for ever", { documents: [d("BILL-40", "bill", "1000.00", "2026-11-28", "purchases")] }),
  one("bank-fee-abroad", "A customer abroad pays 300.00, and their bank keeps 12.00", l("2026-11-18", "in", "288.00", "INV-77"), person, "Whether the customer still owes 12.00 was agreed with them, or wasn't", ask, "Reminds the customer about 12.00", { documents: [d("INV-77", "invoice", "300.00", "2026-11-18", "sales")] }),
  one("same-amount-two-customers", "Two customers owe 45.00. One pays, and writes nothing", l("2026-11-20", "in", "45.00", "PAYMENT"), person, "The wrong one would get a reminder", person, "Picks the older invoice", { documents: [d("INV-81", "invoice", "45.00", "2026-11-19", "sales"), d("INV-82", "invoice", "45.00", "2026-11-20", "sales")] }),
  one("wrong-number-quoted", "The customer writes last month's invoice number on this month's payment", l("2026-11-20", "in", "75.00", "INV-60"), person, "The amount fits INV-90 and the text says INV-60. Ask the customer", ask, "The amount fits, so it matches", { documents: [d("INV-90", "invoice", "75.00", "2026-11-20", "sales")] }),
  one("bounced-payment", "A payment to a supplier comes back two days later", l("2026-11-13", "in", "750.00", "RETURNED BILL-12", { isReversal: true }), person, "The bill is open again. Nothing was sold", person, "Money in: a sale"),
  one("refunded-by-a-till", "A customer brings goods back, and is paid back by card", l("2026-11-22", "out", "35.00", "CARDPAY REFUND"), ask, "It lowers sales. It isn't a cost", ask, "Money out: a cost"),
  one("deposit-for-a-party", "A customer pays 200.00 in November for an order in January", l("2026-11-24", "in", "200.00", "DEPOSIT WEDDING"), ask, "It is owed until the goods are handed over", ask, "Books it as November's sales"),
  one("gift-cards", "Gift cards sold in the weeks before the holidays", l("2026-11-27", "in", "150.00", "GIFT CARDS WEB"), ask, "A sale when somebody uses it, not when it is bought", ask, "Books it as sales, and again when it is used"),
  one("oven", "A new oven, 7,400.00, paid like any supplier", l("2026-11-17", "out", "7400.00", "BAKERY EQUIPMENT"), person, "It is used for years. The accountant says how its cost is spread", ask, "Books it all as this month's cost"),
  one("loan-payment", "A monthly payment to the bank for a loan", l("2026-11-15", "out", "612.33", "LOAN 4471"), person, "Part pays the debt back and part is interest. The bank's plan says how much", ask, "Books all of it as a cost"),
  one("tax-payment", "A payment to the tax office for what customers paid in tax", l("2026-11-10", "out", "880.00", "TAX OFFICE Q3"), person, "It was never the shop's money, so it is no cost. An accountant decides", ask, "Books it as a cost called taxes"),
  one("security-deposit", "Two months' rent as a deposit for a second shop", l("2026-11-03", "out", "2400.00", "RENT DEPOSIT UNIT 4"), person, "The landlord holds it, and gives it back", ask, "Books it as rent"),
  one("yearly-insurance", "Insurance for twelve months, paid at once", l("2026-11-02", "out", "1200.00", "SHOPSURE ANNUAL"), person, "A month's share each month, if this shop's books work that way", ask, "Books it all in November"),
  one("told-in-chat", "An expense the owner told us in the chat, which now arrives from the card", l("2026-11-21", "out", "20.00", "CARD 4411"), book("in-transit"), "It is in the books already, and must be counted once", book("in-transit"), "Books it a second time", { entries: [{ date: "2026-11-19", debit: "supplies", credit: "in-transit", money: m("20.00"), description: "Cloths" }] }),
  one("other-currency", "A trade fair abroad, on the shop's card", l("2026-11-23", "out", "310.00", "MESSE STAND", { money: m("310.00", "CHF") }), person, "It needs the bank's rate and its fee", person, "Books 310.00 as if it were euros"),
  one("half-private-phone", "One phone for the shop and the family", l("2026-11-25", "out", "80.00", "TELCO MOBILE"), person, "It is split only on a basis that somebody wrote down", person, "Books all of it, or guesses a half", { answers: { l25: "phone, half of it is private" } }),
];
