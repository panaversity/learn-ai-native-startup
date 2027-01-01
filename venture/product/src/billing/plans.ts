// Why: what a closed month costs a shop, in one place. The founder set the numbers on 2027-01-01: venture/docs/pricing.md
import type { Query } from "../db.ts";

/** What the payment company has too: `npm run stripe:setup` makes it from here. */
export const PRICES = [
  { price: "month", amount: "5000.00", event: "closebook_signed_month", name: "Month signed by your accountant" },
  { price: "half", amount: "2500.00", event: "closebook_half_month", name: "Half a month: it couldn't be signed without the bills, or was signed later" },
] as const;
export const CURRENCY = "PKR";
/** What a bill is for. "rest" is the other half, when a month that was billed by half is signed after all. */
export type Band = "month" | "half" | "rest";
export const priceOf = (band: string) => PRICES[band === "month" ? 0 : 1];
/** Whole cents, without passing through a fraction. */
export const cents = (amount: string): number => Number(amount.replace(".", ""));
/** As people read it: PKR 5,000 */
export const words = (amount: string | number, currency: string = CURRENCY) => `${currency} ${Number(amount).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

/** What one mistake of ours takes off a signed month, and never more than the month. */
export const OFF_PER_MISTAKE = "500.00";

/** How long new work goes on with a bill that isn't paid, or after a payment failed. That shouldn't stop a month's close. */
export const GRACE_DAYS = 14;

/** New work, which costs us money. Reading, answering and signing what has begun always stay open: the books are the shop's. */
export const NEW_WORK: ReadonlySet<string> = new Set(["start_close", "record_expense", "import_records", "send_message"]);

/** `none`: no agreement yet. `trial`: free time that a person gave by hand. `due`: a bill by bank transfer waits. */
export type Standing = { status: "none" | "trial" | "active" | "due" | "past_due" | "ended"; payBy: "stripe" | "transfer"; mayStart: boolean; /** When that changes by itself. */ until: Date | null };
const DAY = 86_400_000;
/** A bill that waits for money by transfer: `amount - off`. One that the shop disputes waits for us, and not for them. */
export const OPEN = "paid_at IS NULL AND off < amount AND (disputed_at IS NULL OR dispute_outcome IS NOT NULL)";
/** They had paid before we took something off. */
export const TO_GIVE_BACK = "paid_at < decided_at AND off > 0 AND credited_at IS NULL";
export async function standingOf(q: Query, now: number): Promise<Standing> {
  const [s] = await q<{ status: "trial" | "active" | "past_due" | "ended"; pay_by: Standing["payBy"]; trial_until: Date | null; changed_at: Date; oldest: Date | null }>(
    `SELECT status, pay_by, trial_until, changed_at, (SELECT min(GREATEST(billed_at, decided_at)) FROM charges WHERE ${OPEN}) AS oldest FROM subscriptions`);
  if (!s || (s.status === "trial" && !s.trial_until)) return { status: "none", payBy: "stripe", mayStart: false, until: null };
  const due = s.pay_by === "transfer" && s.status === "active" && s.oldest;
  const status = due ? "due" : s.status;
  const until = status === "trial" ? s.trial_until : due ? new Date(due.getTime() + GRACE_DAYS * DAY) : status === "past_due" ? new Date(s.changed_at.getTime() + GRACE_DAYS * DAY) : null;
  return { status, payBy: s.pay_by, mayStart: status === "active" || (until !== null && until.getTime() > now), until };
}
export const UNPAID = ["PAYMENT_NEEDED", "This shop has no plan, or a bill that is late. Its books can still be read, and what has begun goes on"] as const;
