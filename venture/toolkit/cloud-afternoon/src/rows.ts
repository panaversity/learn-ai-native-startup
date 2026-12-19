// Reads notes as one company. The company is set INSIDE the transaction with
// set_config(..., true) so it disappears at COMMIT and can never leak into the
// next request that reuses the same connection.

/** The small part of a Postgres client we need. Both `pg` and `@neondatabase/serverless` fit it. */
export interface Queryable {
  query(text: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
}

export interface Note {
  company_id: string;
  body: string;
}

/**
 * @param company  the company this request acts as (toolkit: a test header; from step 20: the sign-in)
 * @param askFor   optional filter the caller asks for, e.g. another company's id. RLS still decides.
 */
export async function readRowsAs(db: Queryable, company: string | null, askFor?: string): Promise<Note[]> {
  await db.query("BEGIN");
  try {
    if (company !== null) {
      await db.query("SELECT set_config('app.company_id', $1, true)", [company]);
    }
    const result = askFor
      ? await db.query("SELECT company_id, body FROM notes WHERE company_id = $1 ORDER BY body", [askFor])
      : await db.query("SELECT company_id, body FROM notes ORDER BY company_id, body");
    await db.query("COMMIT");
    return result.rows as Note[];
  } catch (err) {
    await db.query("ROLLBACK");
    throw err;
  }
}

/** A company id from the URL or a header: short, lowercase letters, digits and dashes only. */
export function cleanCompanyId(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const id = raw.trim().toLowerCase();
  return /^[a-z0-9-]{1,64}$/.test(id) ? id : null;
}
