// Why: money is an exact decimal with its currency, never a floating-point number.
import { z } from "zod";

// Currencies with two decimal places only, for now. "60" and "60.5" are refused, not guessed.
export const Money = z.strictObject({
  amount: z.string().regex(/^\d{1,12}\.\d{2}$/, "an amount like 60.00"),
  currency: z.string().regex(/^[A-Z]{3}$/, "a currency code like USD"),
});
export type Money = z.infer<typeof Money>;

/** Hundredths, as a whole number of any size. */
export function toMinor(amount: string): bigint {
  const match = /^(-?)(\d+)\.(\d{2})$/.exec(amount);
  if (!match) throw new Error(`not an exact amount: ${amount}`);
  return BigInt(`${match[1]}${match[2]}${match[3]}`);
}

export function fromMinor(minor: bigint): string {
  const digits = (minor < 0n ? -minor : minor).toString().padStart(3, "0");
  return `${minor < 0n ? "-" : ""}${digits.slice(0, -2)}.${digits.slice(-2)}`;
}
