// Why: the worker's one real job, as a prompt in and a checkable answer out. The
// eval needs a category that code can compare, not a paragraph.

export type Job = { business: string; line: string; note?: string };

export function taskFor(job: Job): string {
  return [
    `Suggest a category for one bank line of the business '${job.business}'.`,
    `Bank line: ${job.line} (DR is money out, CR is money in)`,
    ...(job.note ? [`What we know: ${job.note}`] : []),
    "Look up the chart of accounts first and use one of its names exactly.",
    "If the line doesn't show what it was for, choose 'Ask a person'. Don't guess.",
    "Reply with two lines and nothing else:",
    "CATEGORY: <the exact name>",
    "REASON: <one sentence>",
  ].join("\n");
}

/** Why: an answer in the wrong shape must count as wrong, so it returns nulls. */
export function readAnswer(text: string): { category: string | null; reason: string | null } {
  const pick = (label: string) =>
    new RegExp(`^\\s*${label}:\\s*(.+?)\\s*$`, "im").exec(text)?.[1] ?? null;
  return { category: pick("CATEGORY"), reason: pick("REASON") };
}
