// Check the wall on the product's `notes` table, connected AS the Worker's role.
// Usage: APP_DATABASE_URL=<worker DSN> npx tsx scripts/check-wall.ts
// It prints counts only, never the connection string.

import { Client } from "@neondatabase/serverless";

const dsn = process.env.APP_DATABASE_URL;
if (!dsn) {
  console.error("Missing APP_DATABASE_URL (the Worker role's connection).");
  process.exit(1);
}
const client = new Client({ connectionString: dsn });
await client.connect();
try {
  const noTenant = await client.query("select count(*)::int as n from notes");
  await client.query("begin");
  await client.query("select set_config('app.company_id', 'acme', true)");
  const acme = await client.query("select count(*)::int as n from notes");
  const acmeAskingForBeta = await client.query("select count(*)::int as n from notes where company_id = 'beta'");
  await client.query("commit");
  console.log(`as the worker, no company set: ${noTenant.rows[0]?.n} rows (must be 0)`);
  console.log(`as acme: ${acme.rows[0]?.n} rows (2 made-up rows)`);
  console.log(`as acme, asking for beta's rows: ${acmeAskingForBeta.rows[0]?.n} rows (must be 0)`);
} finally {
  await client.end();
}
