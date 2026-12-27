// The cost of one Ledger Desk job (one month of books for one shop), in integer
// micro-dollars (1e-6 USD), and the contribution at a price per result.
// Every input carries a label: measured, quoted or guessed.

import { requirePrices } from "./prices.js";

export type Label = "measured" | "quoted" | "guessed";

export type Assumption = {
  value: number;
  label: Label;
  note: string;
};

export type WorkKind = {
  name: string;
  itemsPerJob: number;
  /** Items that need the model; the rest is plain code. */
  modelItemsPerJob: number;
  inputTokensPerItem: number;
  outputTokensPerItem: number;
  modelId: string;
};

export type JobModel = {
  work: WorkKind[];
  runtimeMinutesPerJob: Assumption;
  runtimeCostPerMinuteUsd: Assumption;
  reviewMinutesPerJob: Assumption;
  reviewerHourlyCostUsd: Assumption;
};

export type CostBreakdown = {
  modelMicroUsd: number;
  runtimeMicroUsd: number;
  reviewMicroUsd: number;
  totalMicroUsd: number;
};

export function costOfJob(job: JobModel): CostBreakdown {
  const modelMicroUsd = job.work.reduce((sum, kind) => {
    const prices = requirePrices(kind.modelId);
    const perItem = kind.inputTokensPerItem * prices.input + kind.outputTokensPerItem * prices.output;
    return sum + kind.modelItemsPerJob * perItem;
  }, 0);
  const runtimeMicroUsd = Math.round(job.runtimeMinutesPerJob.value * job.runtimeCostPerMinuteUsd.value * 1_000_000);
  const reviewMicroUsd = Math.round((job.reviewMinutesPerJob.value / 60) * job.reviewerHourlyCostUsd.value * 1_000_000);
  return {
    modelMicroUsd,
    runtimeMicroUsd,
    reviewMicroUsd,
    totalMicroUsd: modelMicroUsd + runtimeMicroUsd + reviewMicroUsd,
  };
}

export type Contribution = {
  revenueMicroUsd: number;
  costMicroUsd: number;
  contributionMicroUsd: number;
};

export function contribution(pricePerResultMicroUsd: number, job: JobModel): Contribution {
  const cost = costOfJob(job);
  return {
    revenueMicroUsd: pricePerResultMicroUsd,
    costMicroUsd: cost.totalMicroUsd,
    contributionMicroUsd: pricePerResultMicroUsd - cost.totalMicroUsd,
  };
}

export type ScenarioRow = {
  name: string;
  factor: number;
  totalMicroUsd: number;
  contributionMicroUsd: number;
};

/** Each assumption by half and by double, for the sensitivity table. */
export function scenarios(job: JobModel, pricePerResultMicroUsd: number): ScenarioRow[] {
  const levers: Array<{ name: string; change: (j: JobModel, factor: number) => JobModel }> = [
    {
      name: "review minutes",
      change: (j, f) => ({ ...j, reviewMinutesPerJob: { ...j.reviewMinutesPerJob, value: j.reviewMinutesPerJob.value * f } }),
    },
    {
      name: "reviewer hourly cost",
      change: (j, f) => ({ ...j, reviewerHourlyCostUsd: { ...j.reviewerHourlyCostUsd, value: j.reviewerHourlyCostUsd.value * f } }),
    },
    {
      name: "model tokens",
      change: (j, f) => ({
        ...j,
        work: j.work.map((w) => ({ ...w, inputTokensPerItem: w.inputTokensPerItem * f, outputTokensPerItem: w.outputTokensPerItem * f })),
      }),
    },
    {
      name: "runtime minutes",
      change: (j, f) => ({ ...j, runtimeMinutesPerJob: { ...j.runtimeMinutesPerJob, value: j.runtimeMinutesPerJob.value * f } }),
    },
  ];
  const rows: ScenarioRow[] = [];
  for (const lever of levers) {
    for (const factor of [0.5, 2]) {
      const changed = contribution(pricePerResultMicroUsd, lever.change(job, factor));
      rows.push({ name: lever.name, factor, totalMicroUsd: changed.costMicroUsd, contributionMicroUsd: changed.contributionMicroUsd });
    }
  }
  return rows;
}
