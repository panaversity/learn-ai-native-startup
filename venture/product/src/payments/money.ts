// Step 37: the exact-money operations billing needs. The core Money is already
// integer minor units plus a currency; nothing here returns a float, and two
// currencies are never added together.

import { MoneyError, type Currency, type Money } from "../core/money.js";

export function zeroMoney(currency: Currency): Money {
  return { amountMinor: 0n, currency };
}

export function multiplyMoney(amount: Money, quantity: bigint): Money {
  if (quantity < 0n) throw new MoneyError("Cannot multiply money by a negative quantity.");
  return { amountMinor: amount.amountMinor * quantity, currency: amount.currency };
}

export function subtractMoney(a: Money, b: Money): Money {
  if (a.currency !== b.currency) throw new MoneyError(`Cannot subtract ${b.currency} from ${a.currency}`);
  return { amountMinor: a.amountMinor - b.amountMinor, currency: a.currency };
}

export function sumMoney(amounts: readonly Money[], currency: Currency): Money {
  let total = 0n;
  for (const amount of amounts) {
    if (amount.currency !== currency) throw new MoneyError(`Cannot add ${amount.currency} to ${currency}`);
    total += amount.amountMinor;
  }
  return { amountMinor: total, currency };
}

/** The same amount, never below zero (a credit larger than its invoice leaves a balance). */
export function atLeastZero(amount: Money): Money {
  return amount.amountMinor < 0n ? zeroMoney(amount.currency) : amount;
}

/**
 * The integer a gateway's JSON field can carry (processors send minor units as
 * integers). Beyond JavaScript's safe integer it refuses rather than rounding.
 */
export function safeMinorUnits(amount: Money): number {
  const max = BigInt(Number.MAX_SAFE_INTEGER);
  if (amount.amountMinor > max || amount.amountMinor < -max) {
    throw new MoneyError(`${amount.amountMinor} ${amount.currency} minor units do not fit a JSON integer safely.`);
  }
  return Number(amount.amountMinor);
}
