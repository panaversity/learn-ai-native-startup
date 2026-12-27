// Money is an exact decimal: integer minor units (cents/paisa) and a currency.
// Never a float: 0.1 + 0.2 is not 0.3 in floating point, and this is people's money.

export type Currency = "PKR" | "USD";
export type Money = { readonly amountMinor: bigint; readonly currency: Currency };

export class MoneyError extends Error {}

/** "4250.10" -> 425010 minor units. At most two decimals. */
export function money(text: string, currency: Currency): Money {
  const match = /^(-?\d+)(?:\.(\d{1,2}))?$/.exec(text.trim());
  if (!match) throw new MoneyError(`Not an amount with at most two decimals: ${text}`);
  const whole = BigInt(match[1]!.replace("-", ""));
  const fraction = BigInt((match[2] ?? "").padEnd(2, "0"));
  const sign = match[1]!.startsWith("-") ? -1n : 1n;
  return { amountMinor: sign * (whole * 100n + fraction), currency };
}

export function addMoney(a: Money, b: Money): Money {
  if (a.currency !== b.currency) throw new MoneyError(`Cannot add ${a.currency} to ${b.currency}`);
  return { amountMinor: a.amountMinor + b.amountMinor, currency: a.currency };
}

export function formatMoney(amount: Money): string {
  const negative = amount.amountMinor < 0n;
  const abs = negative ? -amount.amountMinor : amount.amountMinor;
  const fraction = (abs % 100n).toString().padStart(2, "0");
  return `${amount.currency} ${negative ? "-" : ""}${abs / 100n}.${fraction}`;
}
