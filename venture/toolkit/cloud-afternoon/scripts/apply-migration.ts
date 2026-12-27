// Apply a migration to the Neon branch named by DATABASE_URL, in one transaction.
// Usage: npx tsx scripts/apply-migration.ts migrations/0001_notes.sql
// It never prints the connection string, and it redacts one from any error.

import { readFileSync } from "node:fs";
import { Client } from "@neondatabase/serverless";

function redact(message: string): string {
  return message
    .replace(/postgres(ql)?:\/\/\S+/g, "[redacted connection string]")
    .replace(/npg_[A-Za-z0-9]+/g, "[redacted password]");
}

const path = process.argv[2];
if (!path) {
  console.error("Usage: npx tsx scripts/apply-migration.ts <file.sql>");
  process.exit(1);
}
const dsn = process.env.DATABASE_URL;
if (!dsn) {
  console.error("Missing DATABASE_URL in the environment (load it from .env without printing it).");
  process.exit(1);
}

const sql = readFileSync(path, "utf8");
const client = new Client({ connectionString: dsn });
await client.connect();
try {
  await client.query("begin");
  await client.query(sql);
  await client.query("commit");
  console.log(`Applied ${path} in one transaction.`);
} catch (error) {
  await client.query("rollback");
  console.error(`Migration failed and was rolled back: ${redact((error as Error).message)}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
