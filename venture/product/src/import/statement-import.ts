// Step 26: a pilot company's existing records arrive as an export from its
// current system, are validated as a whole, and are written through the governed
// door with their evidence - never by a hand edit in the database.

import { z } from "zod";
import type { Caller } from "../core/context.js";
import { money } from "../core/money.js";
import type { Door, DoorOutcome } from "../dsor/door.js";

const currency = z.enum(["PKR", "USD"]);

export const statementRowSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
    description: z.string().min(1).max(200),
    /** A decimal string, at most two places; a credit is negative. */
    amount: z.string().regex(/^-?\d{1,12}(\.\d{1,2})?$/, "A decimal amount, for example 4250.00"),
    currency,
    category: z.string().min(1).max(20),
  })
  .strict();

export const statementFileSchema = z
  .object({
    fileSha256: z.string().regex(/^[a-f0-9]{64}$/, "The SHA-256 of the exported file"),
    rows: z.array(statementRowSchema).min(1).max(5000),
  })
  .strict();

export type StatementFile = z.infer<typeof statementFileSchema>;

export type ImportResult =
  | { status: "imported"; rows: number; evidenceId: string }
  | { status: "refused"; row: number | null; reason: string };

function validDate(value: string): boolean {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/**
 * All-or-nothing: one malformed row refuses the whole file, naming the row.
 * A valid file is one door command with one key from the file hash, so importing
 * the same export twice posts once.
 */
export async function importStatement(caller: Caller, rawFile: unknown, door: Door): Promise<ImportResult> {
  const file = statementFileSchema.safeParse(rawFile);
  if (!file.success) {
    const issue = file.error.issues[0];
    const row = typeof issue?.path[1] === "number" ? issue.path[1] + 1 : null;
    return { status: "refused", row, reason: issue?.message ?? "The file is not a statement export." };
  }
  const rows = file.data.rows;
  for (const [index, row] of rows.entries()) {
    if (!validDate(row.date)) return { status: "refused", row: index + 1, reason: `Not a real date: ${row.date}` };
  }

  const entries = rows.map((row) => ({
    date: row.date,
    description: row.description,
    amountMinor: money(row.amount, row.currency).amountMinor,
    currency: row.currency,
    category: row.category,
  }));
  const outcome: DoorOutcome = await door.execute(caller, { kind: "post_entries", entries }, `import:${file.data.fileSha256}`);
  if (outcome.status === "committed") {
    // The key is the file hash: a second import of the same export replays, it never posts twice.
    return { status: "imported", rows: entries.length, evidenceId: outcome.evidenceId };
  }
  if (outcome.status === "refused") return { status: "refused", row: null, reason: `${outcome.code}: ${outcome.reason}` };
  return { status: "refused", row: null, reason: "OUTCOME_UNKNOWN: reconcile before importing again." };
}
