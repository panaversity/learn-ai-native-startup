// Why: the documents `ksor build` admitted, and no others. One reader for the rules and for the search.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export function admitted(record: string): { all: number; documents: { path: string; sha256: string; text: string }[] } {
  const lock = join(record, "build.lock.json");
  const all: { path: string; sha256: string; admitted: string[] }[] = existsSync(lock) ? JSON.parse(readFileSync(lock, "utf8")).documents : [];
  return { all: all.length, documents: all.filter((d) => d.admitted.length > 0).map(({ path, sha256 }) => {
    const text = readFileSync(join(record, "knowledge", path), "utf8");
    if (createHash("sha256").update(text).digest("hex") !== sha256) throw new Error(`${path} changed after ksor build. Run ksor build again.`);
    return { path, sha256, text };
  }) };
}
