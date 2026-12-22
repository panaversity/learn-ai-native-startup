// Why: takes into the product only the rules `ksor build` admitted, each with its version.
// Usage: node scripts/load-rules.ts [record folder] [output file]
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const record = process.argv[2] ?? "../ksor";
const output = process.argv[3] ?? "src/rules/admitted.json";

const lock = join(record, "build.lock.json");
type Document = { path: string; sha256: string; admitted: string[] };
const documents: Document[] = existsSync(lock) ? JSON.parse(readFileSync(lock, "utf8")).documents : [];

const rules = documents
  .filter((d) => d.admitted.length > 0)
  .flatMap((d) => {
    const text = readFileSync(join(record, "knowledge", d.path), "utf8");
    const now = createHash("sha256").update(text).digest("hex");
    if (now !== d.sha256) throw new Error(`${d.path} changed after ksor build. Run ksor build again.`);
    return [...text.matchAll(/^```json control\n([\s\S]*?)\n```$/gm)].map(([, json]) => ({
      document: d.path,
      version: d.sha256.slice(0, 12),
      control: JSON.parse(json!),
    }));
  });

writeFileSync(output, `${JSON.stringify(rules, null, 2)}\n`);
console.log(`${rules.length} admitted rules, from ${documents.filter((d) => d.admitted.length > 0).length} of ${documents.length} documents.`);
