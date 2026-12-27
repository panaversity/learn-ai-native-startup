// Diagnostics for role administration (no secrets): who am I, and who may alter ledger_worker?
// Usage: DATABASE_URL=<owner> npx tsx scripts/role-info.ts

import { Client } from "@neondatabase/serverless";

const dsn = process.env.DATABASE_URL;
if (!dsn) {
  console.error("Missing DATABASE_URL.");
  process.exit(1);
}
const client = new Client({ connectionString: dsn });
await client.connect();
try {
  const who = await client.query(
    "select current_user, session_user, (select rolsuper from pg_roles where rolname = current_user) as superuser",
  );
  console.log("who:", who.rows[0]);
  const members = await client.query(
    `select r.rolname as role, m.rolname as member, am.admin_option
       from pg_auth_members am
       join pg_roles r on r.oid = am.roleid
       join pg_roles m on m.oid = am.member
      where r.rolname = 'ledger_worker'`,
  );
  console.log("memberships of ledger_worker:", members.rows);
} finally {
  await client.end();
}
