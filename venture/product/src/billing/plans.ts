// Why: what a closed month costs a shop, in one place. The numbers are placeholders until the founder sets them: venture/docs/pricing.md
import type { Query } from "../db.ts";

/** By the number of bank lines in the month. The amount is what the payment company has too: `npm run stripe:setup` makes it from here. */
export const BANDS = [
  { band: "small", upTo: 200, amount: "150.00", event: "closebook_month_small" },
  { band: "medium", upTo: 600, amount: "250.00", event: "closebook_month_medium" },
  { band: "large", upTo: Infinity, amount: "400.00", event: "closebook_month_large" },
] as const;
export const CURRENCY = "USD";
export type Band = (typeof BANDS)[number];
export const bandOf = (lines: number): Band => BANDS.find((b) => lines <= b.upTo)!;
export const bandNamed = (name: string): Band => BANDS.find((b) => b.band === name)!;
/** Whole cents, without passing through a fraction. */
export const cents = (amount: string): number => Number(amount.replace(".", ""));

export const TRIAL_DAYS = 60;
/** How long new work goes on after a payment failed. A card that ran out shouldn't stop a month's close. */
export const GRACE_DAYS = 14;

/** New work, which costs us money. Reading, answering and signing what has begun always stay open: the books are the shop's. */
export const NEW_WORK: ReadonlySet<string> = new Set(["start_close", "record_expense", "import_records", "send_message"]);

export type Standing = { status: "trial" | "active" | "past_due" | "ended"; mayStart: boolean; /** When that changes by itself. */ until: Date | null };
const DAY = 86_400_000;
export async function standingOf(q: Query, now: number): Promise<Standing> {
  const [s] = await q<{ status: Standing["status"]; trial_until: Date; changed_at: Date }>(
    `SELECT COALESCE(s.status, 'trial') AS status, COALESCE(s.trial_until, c.opened_at + $1 * interval '1 day') AS trial_until, COALESCE(s.changed_at, c.opened_at) AS changed_at FROM companies c LEFT JOIN subscriptions s USING (company_id)`, [TRIAL_DAYS]);
  if (!s) return { status: "ended", mayStart: false, until: null };
  const until = s.status === "trial" ? s.trial_until : s.status === "past_due" ? new Date(s.changed_at.getTime() + GRACE_DAYS * DAY) : null;
  return { status: s.status, mayStart: s.status === "active" || (until !== null && until.getTime() > now), until };
}
export const UNPAID = ["PAYMENT_NEEDED", "This shop has no plan that is paid. Its books can still be read, and what has begun goes on"] as const;
