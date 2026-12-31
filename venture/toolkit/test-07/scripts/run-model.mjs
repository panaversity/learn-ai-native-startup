import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const cfBin = join(here, "..", "..", "test-04", "node_modules", "cf", "bin", "cf");
const model = "@cf/openai/gpt-oss-20b";

const system =
	"You categorize bank statement lines for a small business bookkeeping app. " +
	"Choose exactly one category from this list: Groceries, Utilities, Rent, Office Supplies, " +
	"Sales Income, Payroll, Bank Fees, Transfer, Refund, Other. " +
	"Reply with the category name only, nothing else.";

const cases = JSON.parse(readFileSync(join(here, "..", "cases.json"), "utf8"));
const oneOnly = process.argv.includes("--one");
const list = oneOnly ? cases.slice(0, 1) : cases;

const results = [];
for (const c of list) {
	const messages = [
		{ role: "system", content: system },
		{ role: "user", content: `Categorize this bank line: ${c.bank_line}` },
	];
	const r = spawnSync(
		process.execPath,
		[
			cfBin,
			"ai",
			"run",
			model,
			"--messages",
			JSON.stringify(messages),
			"--temperature",
			"0",
			"--max-tokens",
			"200",
		],
		{ encoding: "utf8", maxBuffer: 10 * 1024 * 1024 },
	);
	const raw = (r.stdout ?? "") + "\n" + (r.stderr ?? "");
	if (oneOnly) {
		console.log("STATUS", r.status);
		console.log(raw);
	}
	results.push({ id: c.id, raw, status: r.status });
}

if (!oneOnly) {
	console.log(JSON.stringify(results, null, 2));
}
