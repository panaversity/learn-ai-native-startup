// Why: what one closed month costs us, so that a price can be checked before a product exists.

export type Label = "measured" | "quoted" | "guessed";
export type Input = { value: number; label: Label; source?: string };

// US dollars per million tokens, up to 100K tokens per call. Read 2026-12-22 from
// a cached price list dated 2026-12-10. Check the provider's page before relying on it.
export const PRICES = {
  "claude-haiku-5-5": { in: 0.1, out: 0.5 },
  "claude-sonnet-5-6": { in: 2, out: 10 },
} as const;

export type Work = {
  name: string;
  model: keyof typeof PRICES;
  items: Input;
  tokensIn: Input;
  tokensOut: Input;
};

export type Job = { work: Work[]; runtime: Input; reviewMinutes: Input; reviewerPerHour: Input };

const guess = (value: number): Input => ({ value, label: "guessed" });

// Nothing here is measured yet: step 6's eval has not run against a real model.
export const baseCase: Job = {
  work: [
    { name: "sort lines", model: "claude-haiku-5-5", items: guess(200), tokensIn: guess(1500), tokensOut: guess(300) },
    { name: "explain exceptions", model: "claude-sonnet-5-6", items: guess(20), tokensIn: guess(6000), tokensOut: guess(1500) },
    { name: "ask the owner", model: "claude-haiku-5-5", items: guess(8), tokensIn: guess(2000), tokensOut: guess(300) },
    { name: "draft the summary", model: "claude-sonnet-5-6", items: guess(1), tokensIn: guess(20000), tokensOut: guess(4000) },
  ],
  runtime: guess(2),
  reviewMinutes: guess(60),
  reviewerPerHour: guess(40),
};

// Interbank rate of 2026-12-22, as published by the State Bank of Pakistan.
export const PKR_PER_USD = 276.15;

// The founder sent 30 to 45 minutes and PKR 2,000 to 2,500 an hour as an estimate.
// The careful end of both is used. Guessed until an accountant is timed on a real close.
export const pakistanCase: Job = {
  ...baseCase,
  reviewMinutes: guess(45),
  reviewerPerHour: guess(2500 / PKR_PER_USD),
};

function inputsOf(job: Job): [string, Input][] {
  return [
    ...job.work.flatMap((w): [string, Input][] => [
      [`${w.name}: items`, w.items],
      [`${w.name}: tokens in`, w.tokensIn],
      [`${w.name}: tokens out`, w.tokensOut],
    ]),
    ["runtime", job.runtime],
    ["review minutes", job.reviewMinutes],
    ["reviewer per hour", job.reviewerPerHour],
  ];
}

export function validate(job: Job): void {
  for (const [name, input] of inputsOf(job)) {
    if (!Number.isFinite(input.value) || input.value < 0) throw new Error(`${name} must be zero or more, got ${input.value}`);
    if (input.label === "quoted" && !/^INT-\d{2}$/.test(input.source ?? "")) throw new Error(`${name} is quoted, so it needs an interview ID`);
  }
}

export function modelCostOf(w: Work): number {
  const price = PRICES[w.model];
  return (w.items.value * (w.tokensIn.value * price.in + w.tokensOut.value * price.out)) / 1_000_000;
}

export function costOfJob(job: Job) {
  validate(job);
  const model = job.work.reduce((sum, w) => sum + modelCostOf(w), 0);
  const runtime = job.runtime.value;
  const review = (job.reviewMinutes.value / 60) * job.reviewerPerHour.value;
  return { model, runtime, review, total: model + runtime + review };
}

export const contribution = (job: Job, price: number): number => price - costOfJob(job).total;

export function sensitivity(job: Job, price: number) {
  const scaled = (change: (copy: Job, by: number) => void) => (by: number) => {
    const copy = structuredClone(job);
    change(copy, by);
    return contribution(copy, price);
  };
  const cases: [string, (by: number) => number][] = [
    ["price", (by) => contribution(job, price * by)],
    ["review minutes", scaled((j, by) => (j.reviewMinutes.value *= by))],
    ["reviewer per hour", scaled((j, by) => (j.reviewerPerHour.value *= by))],
    ["runtime", scaled((j, by) => (j.runtime.value *= by))],
    ["all token counts", scaled((j, by) => j.work.forEach((w) => { w.tokensIn.value *= by; w.tokensOut.value *= by; }))],
  ];
  return cases
    .map(([input, at]) => ({ input, atHalf: at(0.5), atDouble: at(2) }))
    .sort((a, b) => Math.abs(b.atDouble - b.atHalf) - Math.abs(a.atDouble - a.atHalf));
}
