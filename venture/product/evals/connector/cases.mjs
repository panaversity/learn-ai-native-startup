// Why: the requests, read once, and as Promptfoo wants them.
import { readFileSync } from "node:fs";

export const CASES = readFileSync(new URL("../connector.jsonl", import.meta.url), "utf8").trim().split("\n").map((line) => JSON.parse(line));
export default () => CASES.map((c) => ({ description: c.id, vars: { id: c.id, request: c.request } }));
