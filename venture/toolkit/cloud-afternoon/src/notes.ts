// Why: the one place that reads notes. It sets the company for one transaction
// only, so a reused connection can't carry one company's access to the next.

import type { Client } from "pg";

export type Note = { company_id: string; body: string };

/** Why: a role that can skip row-level security makes the wall useless, silently. */
export class UnsafeRoleError extends Error {}

export async function readNotes(
  db: Pick<Client, "query">,
  companyId: string | null,
  askFor?: string,
): Promise<Note[]> {
  await db.query("BEGIN READ ONLY");
  try {
    const role = await db.query(
      "SELECT rolsuper OR rolbypassrls AS unsafe FROM pg_roles WHERE rolname = current_user",
    );
    // Anything but a clear "false" stops here, before a row is read.
    if (role.rows[0]?.unsafe !== false) throw new UnsafeRoleError("role can skip row-level security");

    if (companyId) {
      // The last "true" means: forget this at the end of the transaction.
      await db.query("SELECT set_config('app.company_id', $1, true)", [companyId]);
    }
    // There is no company filter here on purpose: the database adds it. "askFor"
    // lets a test (or an attacker) ask for another company by name.
    const { rows } = askFor
      ? await db.query("SELECT company_id, body FROM notes WHERE company_id = $1", [askFor])
      : await db.query("SELECT company_id, body FROM notes ORDER BY body");
    await db.query("COMMIT");
    return rows as Note[];
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  }
}
