// Print the weekly report from a JSON file of usage rows (anonymized output only).
// Usage: npx tsx scripts/weekly-report.ts usage.json
// The report function is pure and tested; this script only reads a file and prints.

import { readFileSync } from "node:fs";
import { usageRowSchema } from "../src/usage/usage.js";
import { formatReport, weeklyReport } from "../src/usage/weekly-report.js";

export function reportFromJson(text: string, now: Date): string {
  const rows = (JSON.parse(text) as unknown[]).map((row) => usageRowSchema.parse(row));
  return formatReport(weeklyReport(rows, now));
}

if (process.argv[1]?.endsWith("weekly-report.ts")) {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: npx tsx scripts/weekly-report.ts usage.json");
    process.exit(1);
  }
  console.log(reportFromJson(readFileSync(file, "utf8"), new Date()));
}
