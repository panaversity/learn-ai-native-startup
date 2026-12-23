// Why: a log is read by more people than the books are. An error's own words can hold a phone number, an address
// or a record, so we write down its kind, its code and where it was, and never what it says.
export function logFailure(what: string, error: unknown): void {
  const e = error instanceof Error ? error : null;
  const at = e?.stack?.split("\n").filter((l) => /^\s+at /.test(l)).slice(0, 6).map((l) => l.trim());
  const cause = e?.cause instanceof Error ? { cause: { error: e.cause.name, code: (e.cause as { code?: unknown }).code } } : {};
  console.error(JSON.stringify({ event: "failed", what, error: e?.constructor.name ?? typeof error, code: (e as { code?: unknown } | null)?.code, at, ...cause }));
}
