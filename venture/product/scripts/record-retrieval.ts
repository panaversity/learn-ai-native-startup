// Why: records the numbers of the real embedder for the question set, so that CI can search with them and needs no key.
//   With CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN: Workers AI, as the product uses it.
//   With LOCAL_MODELS, a folder that holds Xenova/bge-m3: the same model in a smaller copy, on our own computer.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { split } from "../src/search/split.ts";
import { workersAi } from "./workers-ai.ts";

const root = "evals/retrieval";
const texts = new Set<string>();
for (const shop of readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory())) for (const f of readdirSync(`${root}/${shop.name}`))
  for (const p of split(readFileSync(`${root}/${shop.name}/${f}`, "utf8"))) texts.add(`${p.heading}\n${p.body}`);
for (const l of readFileSync(`${root}/questions.jsonl`, "utf8").trim().split("\n")) texts.add((JSON.parse(l) as { ask: string }).ask);

const all = [...texts];
let from = "Workers AI";
let numbers = await workersAi(all);
if (!numbers) {
  if (!process.env.LOCAL_MODELS) throw new Error("Set the Cloudflare token, or LOCAL_MODELS");
  from = "Xenova/bge-m3, 8-bit, on our own computer";
  const { env, pipeline } = (await import(new URL("../privacy-filter/node_modules/@huggingface/transformers/dist/transformers.node.mjs", import.meta.url).href)) as { env: Record<string, unknown>; pipeline: (...a: unknown[]) => Promise<(t: string[], o: object) => Promise<{ tolist(): number[][] }>> };
  Object.assign(env, { localModelPath: process.env.LOCAL_MODELS, allowRemoteModels: false });
  const embed = await pipeline("feature-extraction", "Xenova/bge-m3", { dtype: "q8", device: "cpu" });
  numbers = [];
  for (const t of all) numbers.push(...(await embed([t], { pooling: "cls", normalize: true })).tolist());
}
// One byte for a number is enough to compare, and keeps the file small.
const pack = (v: number[]) => { const top = Math.max(...v.map(Math.abs)); return Buffer.from(Int8Array.from(v, (x) => Math.round((x / top) * 127)).buffer).toString("base64"); };
writeFileSync(`${root}/recorded.json`, `${JSON.stringify({ from, recorded: new Date().toISOString().slice(0, 10), numbers: Object.fromEntries(all.map((t, i) => [t, pack(numbers[i]!)])) }, null, 1)}\n`);
console.log(`${all.length} texts, from ${from}`);
