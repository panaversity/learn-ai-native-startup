// Runs migrations/*.sql in order against OWNER_DATABASE_URL (the owner role, from .dev.vars or env).
// Usage: OWNER_DATABASE_URL=... npm run migrate
import { readFileSync, readdirSync } from "node:fs";
import pg from "pg";

const url = process.env.OWNER_DATABASE_URL;
if (!url) {
  console.error("Set OWNER_DATABASE_URL to the owner role's connection string (never commit it).");
  process.exit(1);
}
const client = new pg.Client({ connectionString: url });
await client.connect();
for (const file of readdirSync("migrations").filter((f) => f.endsWith(".sql")).sort()) {
  console.log(`running ${file}`);
  await client.query(readFileSync(`migrations/${file}`, "utf8"));
}
await client.end();
console.log("done");
