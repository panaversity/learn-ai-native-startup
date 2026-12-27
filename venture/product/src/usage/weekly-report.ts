// Step 25: the weekly report, a pure function over usage rows, so it is tested
// with made-up jobs and can't read a customer's data by accident.

import type { UsageRow } from "./usage.js";

const DAY_MS = 24 * 3600 * 1000;

export type WeeklyReport = {
  asOf: string;
  activeCompanies: number;
  /** Companies with at least one job: sign-ups are not activation. */
  activatedCompanies: number;
  jobs: number;
  costPerJobMicroUsd: number;
  /** Share of judged work accepted without correction, or null when nothing is judged. */
  acceptedShare: number | null;
  cohorts: Array<{ firstWeek: string; companies: number; day7: number; day30: number }>;
};

function weekKey(date: Date): string {
  const copy = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = copy.getUTCDay() || 7;
  copy.setUTCDate(copy.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(copy.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((copy.getTime() - yearStart.getTime()) / DAY_MS + 1) / 7);
  return `${copy.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export function weeklyReport(rows: UsageRow[], now: Date): WeeklyReport {
  const byCompany = new Map<string, UsageRow[]>();
  for (const row of rows) {
    const list = byCompany.get(row.companyId) ?? [];
    list.push(row);
    byCompany.set(row.companyId, list);
  }

  const cohorts = new Map<string, Array<{ first: number; days: Set<number> }>>();
  for (const [, companyRows] of byCompany) {
    const times = companyRows.map((row) => new Date(row.at).getTime()).sort((a, b) => a - b);
    const first = times[0]!;
    const days = new Set(times.map((time) => Math.floor((time - first) / DAY_MS)));
    const key = weekKey(new Date(first));
    const list = cohorts.get(key) ?? [];
    list.push({ first, days });
    cohorts.set(key, list);
  }

  const jobs = new Set(rows.map((row) => row.jobId)).size;
  const cost = rows.reduce((sum, row) => sum + row.costMicroUsd, 0);
  const accepted = rows.filter((row) => row.outcome === "accepted").length;
  const corrected = rows.filter((row) => row.outcome === "corrected").length;

  return {
    asOf: now.toISOString(),
    activeCompanies: byCompany.size,
    activatedCompanies: byCompany.size,
    jobs,
    costPerJobMicroUsd: jobs === 0 ? 0 : Math.round(cost / jobs),
    acceptedShare: accepted + corrected === 0 ? null : Math.round((accepted / (accepted + corrected)) * 1000) / 10,
    cohorts: [...cohorts.entries()]
      .sort(([left], [right]) => (left < right ? -1 : 1))
      .map(([firstWeek, companies]) => ({
        firstWeek,
        companies: companies.length,
        day7: companies.filter((company) => [...company.days].some((day) => day >= 7)).length,
        day30: companies.filter((company) => [...company.days].some((day) => day >= 30)).length,
      })),
  };
}

export function formatReport(report: WeeklyReport): string {
  const lines = [
    `Weekly report, as of ${report.asOf}`,
    `Active companies: ${report.activeCompanies} (activated: ${report.activatedCompanies})`,
    `Jobs: ${report.jobs}; cost per job: ${(report.costPerJobMicroUsd / 1_000_000).toFixed(4)} USD`,
    `Accepted without correction: ${report.acceptedShare === null ? "nothing judged yet" : `${report.acceptedShare}%`}`,
    "Weekly cohorts:",
  ];
  for (const cohort of report.cohorts) lines.push(`  ${cohort.firstWeek}: ${cohort.companies} companies; Day 7: ${cohort.day7}; Day 30: ${cohort.day30}`);
  return lines.join("\n");
}
