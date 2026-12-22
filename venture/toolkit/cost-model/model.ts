// What one month of books for one kiryana shop costs Ledger Desk (step 13).
// Every input says where it came from: measured, quoted or guessed.
// Money is in Pakistani rupees; model and WhatsApp prices are read in US dollars.

export type Label = "measured" | "quoted" | "guessed";
export type Input = { value: number; label: Label; note?: string };
export type ModelName = "claude-opus-5-5" | "claude-sonnet-5-5" | "claude-haiku-5-5";

/** Every price in one place, with the date it was read. */
export const PRICES = {
  readOn: "2026-12-10",
  // https://platform.claude.com/docs/en/about-claude/pricing (read 9 Dec 2026, step 2), USD per million tokens
  models: {
    "claude-opus-5-5": { in: { value: 4.0, label: "quoted" }, out: { value: 20.0, label: "quoted" } },
    "claude-sonnet-5-5": { in: { value: 2.0, label: "quoted" }, out: { value: 10.0, label: "quoted" } },
    "claude-haiku-5-5": { in: { value: 0.1, label: "quoted" }, out: { value: 0.5, label: "quoted" } },
  } satisfies Record<ModelName, { in: Input; out: Input }>,
  // Meta charges for service messages (replies in the 24-hour window) from 1 Oct 2026, after 1,000 free a month per
  // business number. Pakistan rate as reported by ProPakistani, 15 Sep 2026; CHECK Meta's official rate card.
  whatsappServiceUsd: { value: 0.015, label: "quoted", note: "$0.0150 Pakistan service/utility from 1 Oct 2026: ProPakistani 15 Sep 2026 and ChatMaxima's copy of Meta's rate card (read 11 Dec 2026); Meta's own page lists no country figures in text" } as Input,
  // Interbank close, 7 Dec 2026 (Mettis Global).
  pkrPerUsd: { value: 276.32, label: "quoted", note: "interbank close 7 Dec 2026" } as Input,
};
export type Prices = typeof PRICES;

export type Part = {
  name: string;
  items: Input; // per month
  tokensIn: Input; // per item, the whole agent loop (tool calls included)
  tokensOut: Input;
  model: ModelName;
  whatsappRepliesPerItem: Input; // messages Ledger Desk sends back per item
};

export type Assumptions = {
  parts: Part[];
  freeWhatsappMessagesPerShop: Input; // this shop's share of Meta's 1,000 free a month per number
  runtimePkrPerMonth: Input;
  reviewMinutes: Input; // the partner's review of the month (review contract)
  reviewerPkrPerHour: Input;
  pricePkrPerMonth: Input;
};

const g = (value: number, note?: string): Input => ({ value, label: "guessed", ...(note ? { note } : {}) });

/** A typical shop. Mostly GUESSED until step 6 measures tokens and step 12 interviews measure volumes. */
export const TYPICAL_SHOP: Assumptions = {
  parts: [
    // Volumes: typical daily ranges reported by the founding partner via the founder, 11 Dec 2026 (insider, not one counted day), x 26 trading days, midpoint.
    // Confirmation: the founder's decision (b), one daily summary for the owner's yes, so entries get no reply of their own.
    { name: "parchi photo to entry", items: { value: 117, label: "quoted", note: "partner via founder: 3-6 supplier parchis a day" }, tokensIn: g(3000, "image + prompt + chart, two turns"), tokensOut: g(300), model: "claude-haiku-5-5", whatsappRepliesPerItem: g(0, "decision (b): confirmed in the daily summary") },
    { name: "text message to entry", items: { value: 611, label: "quoted", note: "partner via founder: 4-8 expenses without a parchi + 10-25 udhaar entries a day" }, tokensIn: g(2500), tokensOut: g(250), model: "claude-haiku-5-5", whatsappRepliesPerItem: g(0, "decision (b)") },
    { name: "bank or wallet line to entry", items: { value: 169, label: "quoted", note: "partner via founder: 3-10 bank/wallet lines a day" }, tokensIn: g(2000), tokensOut: g(200), model: "claude-haiku-5-5", whatsappRepliesPerItem: g(0, "decision (b)") },
    { name: "daily summary for the owner's yes", items: g(26, "one per trading day"), tokensIn: g(6000), tokensOut: g(800), model: "claude-haiku-5-5", whatsappRepliesPerItem: g(1) },
    { name: "business-or-personal question", items: g(10), tokensIn: g(3000), tokensOut: g(300), model: "claude-haiku-5-5", whatsappRepliesPerItem: g(1) },
    { name: "owner's question about the books", items: g(20), tokensIn: g(4000), tokensOut: g(400), model: "claude-haiku-5-5", whatsappRepliesPerItem: g(1) },
    { name: "month-end close summary", items: g(1), tokensIn: g(30000), tokensOut: g(3000), model: "claude-haiku-5-5", whatsappRepliesPerItem: g(2) },
  ],
  freeWhatsappMessagesPerShop: g(0, "1,000 free a month per number are shared by all shops; ~0 per shop at scale"),
  runtimePkrPerMonth: g(30, "Workers paid plan ~$5/month shared by ~50 shops; $0 on the free tier"),
  reviewMinutes: g(30, "partner's monthly review per shop"),
  reviewerPkrPerHour: g(400, "munshi Rs 5-10k a month (partner, second-hand) for ~20 hours"),
  pricePkrPerMonth: { value: 500, label: "quoted", note: "founder's stop line; partner's stated price (insider, not an interviewee)" },
};

export type MonthCost = {
  modelPkr: number;
  whatsappMessages: number;
  whatsappPkr: number;
  runtimePkr: number;
  reviewPkr: number;
  totalPkr: number;
  byPart: { name: string; modelPkr: number; messages: number }[];
};

export function costMonth(a: Assumptions, prices: Prices = PRICES): MonthCost {
  const rate = prices.pkrPerUsd.value;
  const byPart = a.parts.map((p) => {
    const price = prices.models[p.model];
    const usd = (p.items.value * (p.tokensIn.value * price.in.value + p.tokensOut.value * price.out.value)) / 1_000_000;
    return { name: p.name, modelPkr: usd * rate, messages: p.items.value * p.whatsappRepliesPerItem.value };
  });
  const modelPkr = byPart.reduce((s, p) => s + p.modelPkr, 0);
  const whatsappMessages = byPart.reduce((s, p) => s + p.messages, 0);
  const charged = Math.max(0, whatsappMessages - a.freeWhatsappMessagesPerShop.value);
  const whatsappPkr = charged * prices.whatsappServiceUsd.value * rate;
  const runtimePkr = a.runtimePkrPerMonth.value;
  const reviewPkr = (a.reviewMinutes.value / 60) * a.reviewerPkrPerHour.value;
  return { modelPkr, whatsappMessages, whatsappPkr, runtimePkr, reviewPkr, totalPkr: modelPkr + whatsappPkr + runtimePkr + reviewPkr, byPart };
}

/** Contribution I: price minus the direct cost of the month. */
export function contribution(a: Assumptions, prices: Prices = PRICES): number {
  return a.pricePkrPerMonth.value - costMonth(a, prices).totalPkr;
}

const scaleParts = (a: Assumptions, key: "items" | "tokens" | "whatsappRepliesPerItem", k: number): Assumptions => ({
  ...a,
  parts: a.parts.map((p) =>
    key === "tokens"
      ? { ...p, tokensIn: { ...p.tokensIn, value: p.tokensIn.value * k }, tokensOut: { ...p.tokensOut, value: p.tokensOut.value * k } }
      : { ...p, [key]: { ...p[key], value: p[key].value * k } },
  ),
});
const scaleField = (a: Assumptions, key: "runtimePkrPerMonth" | "reviewMinutes" | "reviewerPkrPerHour", k: number): Assumptions => ({
  ...a,
  [key]: { ...a[key], value: a[key].value * k },
});

export type SensitivityRow = { assumption: string; half: number; base: number; double: number; swing: number };

/** Contribution with each assumption halved and doubled; rows sorted by how much they move it. */
export function sensitivity(a: Assumptions, prices: Prices = PRICES): SensitivityRow[] {
  const base = contribution(a, prices);
  const variants: [string, (k: number) => number][] = [
    ["items per month (all parts)", (k) => contribution(scaleParts(a, "items", k), prices)],
    ["tokens per item (all parts)", (k) => contribution(scaleParts(a, "tokens", k), prices)],
    ["WhatsApp replies per item", (k) => contribution(scaleParts(a, "whatsappRepliesPerItem", k), prices)],
    ["WhatsApp price per message", (k) => contribution(a, { ...prices, whatsappServiceUsd: { ...prices.whatsappServiceUsd, value: prices.whatsappServiceUsd.value * k } })],
    ["reviewMinutes", (k) => contribution(scaleField(a, "reviewMinutes", k), prices)],
    ["reviewerPkrPerHour", (k) => contribution(scaleField(a, "reviewerPkrPerHour", k), prices)],
    ["runtimePkrPerMonth", (k) => contribution(scaleField(a, "runtimePkrPerMonth", k), prices)],
  ];
  return variants
    .map(([assumption, f]) => {
      const half = f(0.5);
      const double = f(2);
      return { assumption, half, base, double, swing: Math.abs(double - half) };
    })
    .sort((x, y) => y.swing - x.swing);
}
