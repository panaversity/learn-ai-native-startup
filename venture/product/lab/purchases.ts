// Why: the read-only tool's arithmetic, on made-up records. Code adds up money; a model never does.

type Purchase = { date: string; category: "supplies" | "stock" | "rent" | "utilities"; cents: number };

const CURRENCY = "USD";

// MADE-UP DATA. No real shop.
const PURCHASES: Record<string, Purchase[]> = {
  "demo-bakery": [
    { date: "2026-10-06", category: "supplies", cents: 4125 },
    { date: "2026-10-21", category: "utilities", cents: 21000 },
    { date: "2026-11-03", category: "supplies", cents: 6000 },
    { date: "2026-11-12", category: "supplies", cents: 3950 },
    { date: "2026-11-14", category: "stock", cents: 128050 },
    { date: "2026-11-27", category: "supplies", cents: 8500 },
    { date: "2026-12-01", category: "supplies", cents: 1999 },
  ],
  "demo-toyshop": [{ date: "2026-11-01", category: "rent", cents: 90000 }],
  "demo-grocery": [
    { date: "2026-11-09", category: "supplies", cents: 9525 },
    { date: "2026-11-18", category: "stock", cents: 50000 },
  ],
};

export const MONTH = "^\\d{4}-(0[1-9]|1[0-2])$";

export function suppliesSpend(shop: string, month: string): string {
  const inMonth = (PURCHASES[shop] ?? []).filter((p) => p.date.startsWith(`${month}-`));
  if (inMonth.length === 0) return `There are no purchase records for ${month}.`;
  const supplies = inMonth.filter((p) => p.category === "supplies");
  const cents = supplies.reduce((sum, p) => sum + p.cents, 0);
  return `Supplies in ${month}: ${(cents / 100).toFixed(2)} ${CURRENCY}, from ${supplies.length} purchases.`;
}
