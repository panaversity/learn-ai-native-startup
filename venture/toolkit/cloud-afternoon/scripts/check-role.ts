// The BYPASSRLS check: does the Worker's role bypass row-level security?
// Usage: npx tsx scripts/check-role.ts [role]   (DATABASE_URL in the environment)
// Prints only role attributes; never the connection string.

import { Client } from "@neondatabase/serverless";

const dsn = process.env.DATABASE_URL;
if (!dsn) {
  console.error("Missing DATABASE_URL in the environment.");
  process.exit(1);
}
const role = process.argv[2];
const client = new Client({ connectionString: dsn });
await client.connect();
try {
  const { rows } = role
    ? await client.query(
        "select rolname, rolbypassrls, rolsuper, rolcanlogin, rolcreatedb, rolcreaterole from pg_roles where rolname = $1",
        [role],
      )
    : await client.query("select rolname, rolbypassrls from pg_roles where rolname = current_user");
  for (const row of rows) console.log(row);
} finally {
  await client.end();
}
