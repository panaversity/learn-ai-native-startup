import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const cases = JSON.parse(readFileSync(join(here, "..", "cases.json"), "utf8"));
const rawBytes = readFileSync(join(here, "..", "run-raw.json"));
const rawText =
	rawBytes[0] === 0xff && rawBytes[1] === 0xfe
		? rawBytes.subarray(2).toString("utf16le")
		: rawBytes.toString("utf8").replace(/^\uFEFF/, "");
const arr = JSON.parse(rawText);

const out = [];
for (const x of arr) {
	const i = x.raw.indexOf("{");
	const j = x.raw.lastIndexOf("}");
	const resp = JSON.parse(x.raw.slice(i, j + 1));
	const c = cases.find((k) => k.id === x.id);
	out.push({
		id: x.id,
		bank_line: c.bank_line,
		expected_category: c.expected_category,
		model_answer: String(resp.choices?.[0]?.message?.content ?? "").trim(),
		prompt_tokens: resp.usage?.prompt_tokens ?? null,
		completion_tokens: resp.usage?.completion_tokens ?? null,
		total_tokens: resp.usage?.total_tokens ?? null,
	});
}
writeFileSync(join(here, "..", "run-results.json"), JSON.stringify(out, null, 2) + "\n");
console.table(out.map(({ id, expected_category, model_answer, prompt_tokens, completion_tokens }) => ({ id, expected_category, model_answer, prompt_tokens, completion_tokens })));
const totIn = out.reduce((s, r) => s + r.prompt_tokens, 0);
const totOut = out.reduce((s, r) => s + r.completion_tokens, 0);
console.log(`TOTAL prompt_tokens=${totIn} completion_tokens=${totOut} total_tokens=${totIn + totOut}`);
