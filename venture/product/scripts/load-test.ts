// Step 35: a load harness for the product's in-process close path, with made-up
// companies. It replays recorded model answers, so it NEVER calls a model and the
// run costs $0. The estimate below is what a real run with model calls would spend.
//
// It refuses to run without an explicit budget cap, prints the estimate first, and
// stops for approval unless --approved is passed:
//
//   npx tsx scripts/load-test.ts --pilot-jobs-per-month 25 --max-cost-usd 60
//   ... prints the estimate and stops; add --approved to run.
//
// The run includes the busiest moment (every close starting at once), records
// latency percentiles and failures per operation, and writes a JSON summary.
// The real staged run with model calls is the founder's, with the cap.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { Coordinator, memoryCoordinatorStore } from "../src/workflow/coordinator.js";
import { MonthlyClose, memoryWorkflowStore, type CloseState } from "../src/workflow/monthly-close.js";

export const DEFAULT_MULTIPLE = 10;
/** The step 13/25 cost model's price for one shop-month close, in USD. */
export const DEFAULT_PRICE_PER_JOB_USD = 0.207;
export const LOAD_PERIOD = "2026-11";
export const OPERATIONS = ["start", "owner-answer", "review", "duplicate-start"] as const;
export type OperationName = (typeof OPERATIONS)[number];

export class LoadRefusal extends Error {
  constructor(
    readonly code: "budget-cap-required" | "bad-argument",
    message: string,
  ) {
    super(message);
    this.name = "LoadRefusal";
  }
}

export type LoadOptions = {
  pilotJobsPerMonth: number;
  multiple: number;
  maxCostUsd: number;
  pricePerJobUsd: number;
  approved: boolean;
  failRatePercent: number;
  outPath: string;
};

const VALUE_FLAGS = new Set(["pilot-jobs-per-month", "multiple", "max-cost-usd", "price-per-job-usd", "fail-rate", "out"]);

export function parseLoadArgs(argv: string[]): LoadOptions {
  const values = new Map<string, string>();
  let approved = false;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]!;
    if (arg === "--approved") {
      approved = true;
      continue;
    }
    if (!arg.startsWith("--")) throw new LoadRefusal("bad-argument", `Unexpected argument: ${arg}`);
    const name = arg.slice(2);
    if (!VALUE_FLAGS.has(name)) throw new LoadRefusal("bad-argument", `Unknown option: ${arg}`);
    const value = argv[index + 1];
    if (value === undefined || value.startsWith("--")) throw new LoadRefusal("bad-argument", `${arg} needs a value.`);
    values.set(name, value);
    index += 1;
  }

  const cap = values.get("max-cost-usd");
  if (cap === undefined) {
    throw new LoadRefusal("budget-cap-required", "--max-cost-usd is required: an explicit budget cap in USD, for example --max-cost-usd 60.");
  }
  const pilot = values.get("pilot-jobs-per-month");
  if (pilot === undefined) {
    throw new LoadRefusal("bad-argument", "--pilot-jobs-per-month is required: your pilot's closes in a month.");
  }

  return {
    pilotJobsPerMonth: integerOption(pilot, "--pilot-jobs-per-month", 1),
    multiple: integerOption(values.get("multiple") ?? String(DEFAULT_MULTIPLE), "--multiple", 1),
    maxCostUsd: numberOption(cap, "--max-cost-usd", 0),
    pricePerJobUsd: numberOption(values.get("price-per-job-usd") ?? String(DEFAULT_PRICE_PER_JOB_USD), "--price-per-job-usd", Number.MIN_VALUE),
    approved,
    failRatePercent: integerOption(values.get("fail-rate") ?? "0", "--fail-rate", 0, 100),
    outPath: values.get("out") ?? "load-summary.json",
  };
}

function numberOption(text: string, name: string, min: number): number {
  const value = Number(text);
  if (!Number.isFinite(value) || value < min) throw new LoadRefusal("bad-argument", `${name} must be a number of at least ${min} (got ${text}).`);
  return value;
}

function integerOption(text: string, name: string, min: number, max = Number.MAX_SAFE_INTEGER): number {
  const value = numberOption(text, name, min);
  if (!Number.isInteger(value) || value > max) throw new LoadRefusal("bad-argument", `${name} must be a whole number from ${min} to ${max} (got ${text}).`);
  return value;
}

export type LoadEstimate = {
  jobs: number;
  companies: number;
  pricePerJobUsd: number;
  estimatedCostUsd: number;
  maxCostUsd: number;
  withinCap: boolean;
};

function round(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

export function estimateLoad(options: LoadOptions): LoadEstimate {
  const jobs = options.pilotJobsPerMonth * options.multiple;
  const estimatedCostUsd = round(jobs * options.pricePerJobUsd, 6);
  return {
    jobs,
    companies: jobs,
    pricePerJobUsd: options.pricePerJobUsd,
    estimatedCostUsd,
    maxCostUsd: options.maxCostUsd,
    withinCap: estimatedCostUsd <= options.maxCostUsd,
  };
}

export function formatUsd(value: number): string {
  return `$${value.toFixed(4)}`;
}

export type OperationStats = {
  count: number;
  failures: number;
  p50Ms: number | null;
  p90Ms: number | null;
  p95Ms: number | null;
  p99Ms: number | null;
  maxMs: number | null;
  meanMs: number | null;
};

export function percentile(values: readonly number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const rank = Math.ceil((p / 100) * sorted.length) - 1;
  const index = Math.min(sorted.length - 1, Math.max(0, rank));
  return round(sorted[index]!, 2);
}

function statsFor(durations: readonly number[], failures: number): OperationStats {
  const total = durations.reduce((sum, value) => sum + value, 0);
  return {
    count: durations.length,
    failures,
    p50Ms: percentile(durations, 50),
    p90Ms: percentile(durations, 90),
    p95Ms: percentile(durations, 95),
    p99Ms: percentile(durations, 99),
    maxMs: durations.length === 0 ? null : round(Math.max(...durations), 2),
    meanMs: durations.length === 0 ? null : round(total / durations.length, 2),
  };
}

export type LoadFailure = {
  operation: OperationName;
  companyId: string;
  correlationId: string;
  message: string;
};

export type LoadSummary = {
  generatedAt: string;
  mode: { path: string; model: string; callsRealModel: boolean; note: string };
  cost: { pricePerJobUsd: number; estimatedUsd: number; actualUsd: number; maxCostUsd: number; note: string };
  volume: {
    pilotJobsPerMonth: number;
    multiple: number;
    closes: number;
    companies: number;
    period: string;
    busiestMoment: string;
    statuses: Record<string, number>;
  };
  options: { failRatePercent: number };
  operations: Record<OperationName, OperationStats>;
  failures: LoadFailure[];
  checks: { crossCompanyLeaks: number; duplicateStarts: number; duplicateStartsThatRanAgain: number };
  latencyNote: string;
};

type RecordedAnswer = { step: CloseStepName; text: string; latencyMs: number };
type CloseStepName = "reconcile" | "post_matches" | "collect_exceptions" | "deliver_reports";

/** Recorded answers, replayed with their recorded latency. No model is involved. */
export const RECORDED_ANSWERS: readonly RecordedAnswer[] = [
  { step: "reconcile", text: "replayed: 42 bank lines matched; 3 have no match", latencyMs: 12 },
  { step: "post_matches", text: "replayed: 39 matches posted; 3 left for the owner", latencyMs: 18 },
  { step: "collect_exceptions", text: "replayed: 2 questions for the owner (a duplicate payment, an unknown fee)", latencyMs: 9 },
  { step: "deliver_reports", text: "replayed: close pack delivered (profit and loss, balance sheet, exceptions)", latencyMs: 7 },
];

function recordedAnswer(step: CloseStepName): RecordedAnswer {
  const answer = RECORDED_ANSWERS.find((candidate) => candidate.step === step);
  if (!answer) throw new Error(`No recorded answer for ${step}.`);
  return answer;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function mapLimit<T, R>(items: readonly T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  async function worker(): Promise<void> {
    for (;;) {
      const index = next;
      next += 1;
      if (index >= items.length) return;
      results[index] = await fn(items[index]!);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}

/** Spreads the requested failure share evenly over the jobs, so a run is reproducible. */
function failsAt(index: number, total: number, failRatePercent: number): boolean {
  if (failRatePercent <= 0) return false;
  return Math.floor((index * 100) / total) < failRatePercent;
}

export async function runLoad(options: LoadOptions): Promise<LoadSummary> {
  const estimate = estimateLoad(options);
  const total = estimate.jobs;
  const jobs = Array.from({ length: total }, (_, index) => {
    const number = String(index + 1).padStart(4, "0");
    return { index, companyId: `company-load-${number}`, correlationId: `job-load-${number}`, period: LOAD_PERIOD };
  });

  // Half of the failing jobs fail in the first step, half at delivery, so a
  // failure is attributed to the operation it really happened in.
  const failAt = new Map<string, CloseStepName>();
  for (const job of jobs) {
    if (failsAt(job.index, total, options.failRatePercent)) failAt.set(job.companyId, job.index % 2 === 0 ? "reconcile" : "deliver_reports");
  }

  const durations = new Map<OperationName, number[]>();
  const failureCounts = new Map<OperationName, number>();
  const failures: LoadFailure[] = [];

  async function attempt<T>(operation: OperationName, job: { companyId: string; correlationId: string }, fn: () => Promise<T>): Promise<T | undefined> {
    const startedAt = performance.now();
    try {
      const value = await fn();
      const list = durations.get(operation) ?? [];
      list.push(performance.now() - startedAt);
      durations.set(operation, list);
      return value;
    } catch (error) {
      failureCounts.set(operation, (failureCounts.get(operation) ?? 0) + 1);
      failures.push({ operation, companyId: job.companyId, correlationId: job.correlationId, message: error instanceof Error ? error.message : String(error) });
      return undefined;
    }
  }

  async function replay(step: CloseStepName, state: CloseState): Promise<string> {
    const answer = recordedAnswer(step);
    await sleep(answer.latencyMs);
    if (failAt.get(state.companyId) === step) throw new Error(`injected failure at ${step} for ${state.companyId}`);
    return answer.text;
  }

  const coordinator = new Coordinator(memoryCoordinatorStore(), () => new Date());
  const close = new MonthlyClose({
    store: memoryWorkflowStore(),
    now: () => new Date(),
    coordinator,
    reviewTimeoutMs: 60 * 60 * 1000,
    authority: async () => true,
    steps: {
      reconcile: (state) => replay("reconcile", state),
      postMatches: (state) => replay("post_matches", state),
      collectExceptions: (state) => replay("collect_exceptions", state),
      deliverReports: (state) => replay("deliver_reports", state),
    },
  });

  // The busiest moment: every close starts at once, like the first working day of the month.
  await Promise.all(jobs.map((job) => attempt("start", job, () => close.start(job.companyId, job.period))));

  // A retried start must find the first process, not start a second one.
  const started: typeof jobs = [];
  for (const job of jobs) {
    const state = await close.inspect(job.companyId, job.period);
    if (state?.status === "waiting-owner") started.push(job);
  }
  let duplicateStartsThatRanAgain = 0;
  await mapLimit(started, 16, async (job) => {
    const before = attemptsOf(await close.inspect(job.companyId, job.period));
    await attempt("duplicate-start", job, () => close.start(job.companyId, job.period));
    const after = attemptsOf(await close.inspect(job.companyId, job.period));
    if (after > before) duplicateStartsThatRanAgain += 1;
  });

  // People answer and review with limited concurrency, not all at once.
  const waitingForOwner: typeof jobs = [];
  for (const job of jobs) {
    const state = await close.inspect(job.companyId, job.period);
    if (state?.status === "waiting-owner") waitingForOwner.push(job);
  }
  await mapLimit(waitingForOwner, 8, (job) => attempt("owner-answer", job, () => close.ownerAnswered(job.companyId, job.period, "replayed: not a duplicate; the fee is bank charges")));

  const waitingForReview: typeof jobs = [];
  for (const job of jobs) {
    const state = await close.inspect(job.companyId, job.period);
    if (state?.status === "waiting-review") waitingForReview.push(job);
  }
  await mapLimit(waitingForReview, 8, (job) => attempt("review", job, () => close.reviewed(job.companyId, job.period, "approved", { userId: "reviewer-load" })));

  // The tenant check: each close may only ever hold its own company.
  let crossCompanyLeaks = 0;
  const statuses: Record<string, number> = {};
  for (const job of jobs) {
    const state = await close.inspect(job.companyId, job.period);
    if (state && state.companyId !== job.companyId) crossCompanyLeaks += 1;
    const status = state?.status ?? "never-started";
    statuses[status] = (statuses[status] ?? 0) + 1;
  }

  const operations = Object.fromEntries(
    OPERATIONS.map((operation) => [operation, statsFor(durations.get(operation) ?? [], failureCounts.get(operation) ?? 0)]),
  ) as Record<OperationName, OperationStats>;

  return {
    generatedAt: new Date().toISOString(),
    mode: {
      path: "in-process close path (MonthlyClose + Coordinator, memory stores)",
      model: "recorded answers replayed",
      callsRealModel: false,
      note: "No real model is called: recorded answers are replayed, so this run costs $0. The real staged run with model calls is the founder's, run with the cap.",
    },
    cost: {
      pricePerJobUsd: options.pricePerJobUsd,
      estimatedUsd: estimate.estimatedCostUsd,
      actualUsd: 0,
      maxCostUsd: options.maxCostUsd,
      note: "estimatedUsd is what a real run with model calls would spend at the per-job price; actualUsd is what this run spent (nothing).",
    },
    volume: {
      pilotJobsPerMonth: options.pilotJobsPerMonth,
      multiple: options.multiple,
      closes: total,
      companies: total,
      period: LOAD_PERIOD,
      busiestMoment: `all ${total} closes started at once`,
      statuses,
    },
    options: { failRatePercent: options.failRatePercent },
    operations,
    failures,
    checks: { crossCompanyLeaks, duplicateStarts: started.length, duplicateStartsThatRanAgain },
    latencyNote: "Percentiles are wall-clock in this process only: they measure the close state machine and the in-memory stores, not Neon, the network, Durable Objects or Workflows on Cloudflare.",
  };
}

function attemptsOf(state: CloseState | null): number {
  return (state?.steps ?? []).reduce((sum, step) => sum + step.attempts, 0);
}

export type LoadIo = { out: (line: string) => void; err: (line: string) => void };

export function usage(): string[] {
  return [
    "Usage: npx tsx scripts/load-test.ts --pilot-jobs-per-month <n> --max-cost-usd <usd> [options]",
    "",
    "Required:",
    "  --pilot-jobs-per-month <n>  your pilot's closes in a month",
    "  --max-cost-usd <usd>        the budget cap; the run refuses without it",
    "",
    "Options:",
    `  --multiple <n>              how many times the pilot volume (default ${DEFAULT_MULTIPLE})`,
    `  --price-per-job-usd <usd>   the per-close price used for the estimate (default ${DEFAULT_PRICE_PER_JOB_USD})`,
    "  --approved                  run after the estimate; without it the script stops for approval",
    "  --fail-rate <percent>       inject a failure into this share of jobs (default 0)",
    "  --out <path>                where the JSON summary is written (default load-summary.json)",
  ];
}

function ms(value: number | null): string {
  return value === null ? "-" : `${value.toFixed(2)}ms`;
}

export async function main(argv: string[], io: LoadIo = { out: console.log, err: console.error }): Promise<number> {
  if (argv.includes("--help")) {
    for (const line of usage()) io.out(line);
    return 0;
  }

  let options: LoadOptions;
  try {
    options = parseLoadArgs(argv);
  } catch (error) {
    if (error instanceof LoadRefusal) {
      io.err(`error: ${error.message}`);
      return 2;
    }
    throw error;
  }

  const estimate = estimateLoad(options);
  io.out("Ledger Desk load test - in-process close path, made-up companies");
  io.out("No real model is called: recorded answers are replayed, so this run costs $0.");
  io.out(`Volume: ${estimate.jobs} close(s) = ${options.pilotJobsPerMonth} pilot jobs/month x ${options.multiple}; ${estimate.companies} made-up companies.`);
  io.out(`Estimated model cost at ${formatUsd(options.pricePerJobUsd)}/job: ${formatUsd(estimate.estimatedCostUsd)} (what a real run with model calls would spend).`);
  io.out(`Budget cap: ${formatUsd(options.maxCostUsd)}.`);

  if (!estimate.withinCap) {
    io.err(`error: the estimate ${formatUsd(estimate.estimatedCostUsd)} is over the cap ${formatUsd(options.maxCostUsd)}; raise the cap on purpose or lower the volume.`);
    return 2;
  }
  if (!options.approved) {
    io.out("Not approved yet: stopping before any work. Re-run with --approved when you approve the spend.");
    return 3;
  }

  io.out("Approved: running.");
  io.out(`Busiest moment: all ${estimate.companies} closes started at once.`);
  const summary = await runLoad(options);
  for (const operation of OPERATIONS) {
    const stats = summary.operations[operation];
    io.out(
      `${operation.padEnd(16)} count ${String(stats.count).padStart(4)}  failures ${String(stats.failures).padStart(3)}  p50 ${ms(stats.p50Ms)}  p90 ${ms(stats.p90Ms)}  p95 ${ms(stats.p95Ms)}  p99 ${ms(stats.p99Ms)}  max ${ms(stats.maxMs)}`,
    );
  }
  io.out(`Failures: ${summary.failures.length} (listed in the JSON summary).`);
  io.out(`Cross-company leaks: ${summary.checks.crossCompanyLeaks}; duplicate starts that ran again: ${summary.checks.duplicateStartsThatRanAgain}.`);

  mkdirSync(dirname(options.outPath), { recursive: true });
  writeFileSync(options.outPath, `${JSON.stringify(summary, null, 2)}\n`);
  io.out(`JSON summary written to ${options.outPath}`);
  return 0;
}

if (process.argv[1]?.endsWith("load-test.ts")) {
  void main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
