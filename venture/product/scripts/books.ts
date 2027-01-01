// Why: moves a shop's books to another system, or back. A person does it, once, between two months.
//   npm run books -- --company <ID> --to quickbooks-online
// DATABASE_URL is the owner's login here, as for every script in this folder that changes a shop.
import { parseArgs } from "node:util";
import { database } from "../src/db.ts";
import { moveBooks } from "../src/dsor/move.ts";

const { values } = parseArgs({ options: { company: { type: "string" }, to: { type: "string" } } });
if (!values.company || !values.to || !process.env.DATABASE_URL) throw new Error("Say --company <ID> --to native-neon or quickbooks-online, and set DATABASE_URL");
await database(process.env.DATABASE_URL).tx(values.company, (q) => moveBooks(q, values.company!, values.to!));
console.log(`From now on ${values.company}'s books are in ${values.to}. Months closed before stay where they were: docs/quickbooks.md`);
