// Why: a log is read by more people than the books are. An error's own words can hold a phone number, an address
// or a record, so we write down its kind, its code and where it was, and never what it says.
export function logFailure(what: string, error: unknown, correlationId?: string): void {
  const e = error instanceof Error ? error : null;
  const where = e?.stack?.split("\n").filter((l) => /^\s+at /.test(l)).slice(0, 6).map((l) => l.trim());
  const cause = e?.cause instanceof Error ? { cause: { error: e.cause.name, code: (e.cause as { code?: unknown }).code } } : {};
  console.error(JSON.stringify({ event: "failed", at: Date.now(), what, correlationId, error: e?.constructor.name ?? typeof error, code: (e as { code?: unknown } | null)?.code, where, ...cause }));
}

/** One line about a job, under its ID. With `ms`, it is a step that took so long: `npm run trace` turns these lines into an OpenTelemetry trace.
 *  Pass IDs, kinds and counts, and never a person's words or a record. */
export const logJob = (event: string, facts: { companyId: string; correlationId: string } & Record<string, string | number | boolean | null | undefined>): void => console.log(JSON.stringify({ event, at: Date.now(), ...facts }));

/** One line about a shop that belongs to no job, such as its plan. */
export const logShop = (event: string, facts: { companyId: string } & Record<string, string | number>): void => console.log(JSON.stringify({ event, at: Date.now(), ...facts }));

/** Runs one step of a job, and writes down how long it took and whether it worked. */
export async function timed<T>(event: string, facts: { companyId: string; correlationId: string } & Record<string, string>, work: () => Promise<T>): Promise<T> {
  const from = Date.now();
  let ok = false;
  try {
    const out = await work();
    ok = true;
    return out;
  } finally {
    logJob(event, { ...facts, ok, ms: Date.now() - from });
  }
}
