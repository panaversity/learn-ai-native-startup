// Why: a rule that is only a draft must reach neither the rules nor the search. This reads files, so it runs in Node.
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { admitted } from "../scripts/admitted.ts";

function record(documents: { path: string; text: string; admitted: string[] }[]) {
  const root = mkdtempSync(join(tmpdir(), "ksor-"));
  mkdirSync(join(root, "knowledge"));
  for (const d of documents) writeFileSync(join(root, "knowledge", d.path), d.text);
  writeFileSync(join(root, "build.lock.json"), JSON.stringify({ documents: documents.map(({ path, text, admitted }) => ({ path, admitted, sha256: createHash("sha256").update(text).digest("hex") })) }));
  return root;
}

it("only a document that ksor build admitted is published, and never a draft", () => {
  const root = record([{ path: "yes.md", text: "approved", admitted: ["core"] }, { path: "draft.md", text: "draft", admitted: [] }]);
  expect(admitted(root).documents.map((d) => d.path)).toEqual(["yes.md"]);
  writeFileSync(join(root, "knowledge", "never-built.md"), "new");
  expect(admitted(root).documents.map((d) => d.path)).toEqual(["yes.md"]);
});
it("a document changed after the build stops everything", () => {
  const root = record([{ path: "yes.md", text: "approved", admitted: ["core"] }]);
  writeFileSync(join(root, "knowledge", "yes.md"), "changed since");
  expect(() => admitted(root)).toThrow(/changed after ksor build/);
});
it("no build means nothing", () => expect(admitted(mkdtempSync(join(tmpdir(), "ksor-")))).toEqual({ all: 0, documents: [] }));
