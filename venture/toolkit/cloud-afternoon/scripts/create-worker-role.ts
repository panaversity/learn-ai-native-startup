// Create or update the Worker's LOGIN role: LOGIN, NOBYPASSRLS, NOSUPERUSER,
// NOCREATEDB, NOCREATEROLE. Grants only usage on the schema and DML on the
// product tables: no ownership, no DDL.
// Usage: DATABASE_URL=<owner> WORKER_PASSWORD=<48 hex chars> npx tsx scripts/create-worker-role.ts
// The password is read from the environment and is never printed.

import { Client } from "@neondatabase/serverless";

const dsn = process.env.DATABASE_URL;
const password = process.env.WORKER_PASSWORD;
if (!dsn) {
  console.error("Missing DATABASE_URL (the owner connection).");
  process.exit(1);
}
if (!password || !/^[a-f0-9]{48}$/.test(password)) {
  console.error("Missing WORKER_PASSWORD, or it is not 48 hex characters.");
  process.exit(1);
}

const client = new Client({ connectionString: dsn });
await client.connect();
try {
  await client.query(`
    do $$
    begin
      if exists (select 1 from pg_roles where rolname = 'ledger_worker') then
        alter role ledger_worker with login nobypassrls nosuperuser nocreatedb nocreaterole;
      else
        create role ledger_worker with login nobypassrls nosuperuser nocreatedb nocreaterole;
      end if;
    end
    $$;
  `);
  // The only place the password is written to the database; it never reaches the output.
  await client.query(`alter role ledger_worker password '${password}'`);
  await client.query("grant usage on schema public to ledger_worker");
  await client.query("grant select, insert, update, delete on notes to ledger_worker");
  console.log("ledger_worker: LOGIN, NOBYPASSRLS, NOSUPERUSER, NOCREATEDB, NOCREATEROLE.");
  console.log("Grants: usage on schema public; select/insert/update/delete on notes. No ownership, no DDL.");
} catch (error) {
  console.error(`Failed: ${(error as Error).message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
