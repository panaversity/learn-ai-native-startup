import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

const vars = Object.fromEntries(
	readFileSync(".dev.vars", "utf8")
		.split(/\r?\n/)
		.filter((line) => line.includes("="))
		.map((line) => {
			const i = line.indexOf("=");
			return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
		}),
);

const sql = neon(vars.DATABASE_URL);
await sql`CREATE TABLE IF NOT EXISTS notes (id serial primary key, body text not null)`;
await sql`TRUNCATE notes RESTART IDENTITY`;
await sql`INSERT INTO notes (body) VALUES ('first note'), ('second note')`;
const rows = await sql`SELECT COUNT(*)::int AS count FROM notes`;
console.log(`notes table ready, rows: ${rows[0].count}`);
