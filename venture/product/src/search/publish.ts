// Step 32: publishing the expert's approved knowledge to search.
// Only what `ksor build` admitted is indexed. The build lock is the list; a file
// on disk that is not in it is a draft and is never embedded. The knowledge table
// is shared by every company and read-only to the worker: this job is the only writer.

import { join } from "node:path";
import type { Embedder } from "./embedder.js";
import type { SearchStore } from "./store.js";

export type KnowledgePublishDeps = {
  store: SearchStore;
  embedder: Embedder;
  /** The venture/ksor folder. */
  ksorDir: string;
  /** Injected in tests; the real job reads the folder. */
  readFile?: (path: string) => Promise<string>;
  listRuleFiles?: () => Promise<string[]>;
};

export type KnowledgePublishResult = { published: Array<{ ruleId: string; version: string; passages: number }>; skippedDrafts: string[] };

type LockDocument = { path: string; sha256: string; status?: string };
type Lock = { documents?: LockDocument[] };

/** The rule id the rest of the product uses: the file's name without .md. */
export function ruleIdOf(path: string): string {
  return path.split("/").pop()!.replace(/\.md$/, "");
}

export async function publishAdmittedKnowledge(deps: KnowledgePublishDeps): Promise<KnowledgePublishResult> {
  const read = deps.readFile ?? (async (path: string) => (await import("node:fs/promises")).readFile(path, "utf8"));
  const list = deps.listRuleFiles ?? (async () => (await import("node:fs/promises")).readdir(join(deps.ksorDir, "knowledge", "rules")));

  const lock = JSON.parse(await read(join(deps.ksorDir, "build.lock.json"))) as Lock;
  const admitted = (lock.documents ?? []).filter((doc) => doc.path.startsWith("rules/"));
  const admittedPaths = new Set(admitted.map((doc) => doc.path));

  const onDisk = await list();
  const skippedDrafts = onDisk.filter((name) => !admittedPaths.has(`rules/${name}`));

  const published: KnowledgePublishResult["published"] = [];
  for (const doc of admitted) {
    const source = await read(join(deps.ksorDir, "knowledge", doc.path));
    const lines = source.split(/\r?\n/);
    const rows = lines
      .map((line, index) => ({ line: index + 1, text: line.trim() }))
      .filter((row) => row.text.length > 0 && !row.text.startsWith("---"));
    const embeddings = await deps.embedder.embed(rows.map((row) => row.text));
    const title = source.match(/^title:\s*"?(.*?)"?\s*$/m)?.[1] ?? ruleIdOf(doc.path);
    await deps.store.saveKnowledge(
      rows.map((row, index) => ({
        ruleId: ruleIdOf(doc.path),
        version: doc.sha256,
        title,
        line: row.line,
        text: row.text,
        embedding: embeddings[index]!,
      })),
    );
    published.push({ ruleId: ruleIdOf(doc.path), version: doc.sha256, passages: rows.length });
  }
  return { published, skippedDrafts };
}
