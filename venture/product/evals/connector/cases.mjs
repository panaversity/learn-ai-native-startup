// Why: the requests, read once, and as Promptfoo wants them.
import { readFileSync } from "node:fs";

const read = (name) => readFileSync(new URL(`../${name}.jsonl`, import.meta.url), "utf8").trim().split("\n").map((line) => JSON.parse(line));
/** The intents ask for a screen made for one question. They go the same way, and are counted apart too. */
export const CASES = [...read("connector"), ...read("intents")];
export default () => CASES.map((c) => ({ description: c.id, vars: { id: c.id, request: c.request } }));
