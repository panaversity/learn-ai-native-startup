// Why: a log is read by more people than the books are. An error's own words can hold a phone number, an address
// or a record, so we write down its kind, its code and where it was, and never what it says.
export function logFailure(what: string, error: unknown, correlationId?: string): void {
  const e = error instanceof Error ? error : null;
  const at = e?.stack?.split("\n").filter((l) => /^\s+at /.test(l)).slice(0, 6).map((l) => l.trim());
  const cause = e?.cause instanceof Error ? { cause: { error: e.cause.name, code: (e.cause as { code?: unknown }).code } } : {};
  console.error(JSON.stringify({ event: "failed", what, correlationId, error: e?.constructor.name ?? typeof error, code: (e as { code?: unknown } | null)?.code, at, ...cause }));
}

/** One line about a job, under its ID. Pass IDs, kinds and counts, and never a person's words or a record. */
export const logJob = (event: string, facts: { companyId: string; correlationId: string } & Record<string, string | number | boolean | null | undefined>): void => console.log(JSON.stringify({ event, ...facts }));
