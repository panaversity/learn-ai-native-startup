// Why: takes into the product only the rules `ksor build` admitted, each with its version.
// Usage: node scripts/load-rules.ts [record folder] [output file]
import { writeFileSync } from "node:fs";
import { admitted } from "./admitted.ts";

const { all, documents } = admitted(process.argv[2] ?? "../ksor");
const rules = documents.flatMap((d) => [...d.text.matchAll(/^```json control\n([\s\S]*?)\n```$/gm)].map(([, json]) => ({ document: d.path, version: d.sha256.slice(0, 12), control: JSON.parse(json!) })));

writeFileSync(process.argv[3] ?? "src/rules/admitted.json", `${JSON.stringify(rules, null, 2)}\n`);
console.log(`${rules.length} admitted rules, from ${documents.length} of ${all} documents.`);
