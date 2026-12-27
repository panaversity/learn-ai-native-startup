// Step 32: a draft in the knowledge record is never published to search.
import { describe, expect, it } from "vitest";
import { testEmbedder } from "../../src/search/embedder.js";
import { publishAdmittedKnowledge, ruleIdOf } from "../../src/search/publish.js";
import { memorySearchStore } from "../../src/search/store.js";

const lock = {
  documents: [
    { path: "rules/rule-15-month-close.md", sha256: "a".repeat(64), status: "stable" },
    { path: "rules/index.md", sha256: "b".repeat(64), status: "stable" },
  ],
};
const files: Record<string, string> = {
  "build.lock.json": JSON.stringify(lock),
  "knowledge/rules/rule-15-month-close.md": '---\ntitle: "Month close"\nstatus: stable\n---\n\n# Month close\n\nClose after reconciliation.',
  "knowledge/rules/rule-16-draft.md": '---\ntitle: "A draft nobody approved"\nstatus: draft\n---\n\nA draft rule about unicorn deductions.',
  "knowledge/rules/index.md": "index",
};

describe("publishing admitted knowledge", () => {
  it("indexes only what the lock admitted, and reports the drafts it skipped", async () => {
    const store = memorySearchStore();
    const result = await publishAdmittedKnowledge({
      store,
      embedder: testEmbedder(),
      ksorDir: "venture/ksor",
      readFile: async (path) => {
        const key = path.replace(/\\/g, "/").replace(/^venture\/ksor\//, "");
        if (!(key in files)) throw new Error(`no such file ${key}`);
        return files[key]!;
      },
      listRuleFiles: async () => ["rule-15-month-close.md", "rule-16-draft.md", "index.md"],
    });
    expect(result.published.map((row) => row.ruleId).sort()).toEqual(["index", "rule-15-month-close"]);
    expect(result.skippedDrafts).toEqual(["rule-16-draft.md"]);
    // The draft's text is not in the knowledge table at all.
    const [embedding] = await testEmbedder().embed(["unicorn deductions"]);
    const found = await store.knowledgeByMeaning(embedding!, 10);
    expect(found.some((row) => row.item.text.includes("unicorn"))).toBe(false);
  });

  it("names a rule by its file, the id the rest of the product cites", () => {
    expect(ruleIdOf("rules/rule-01-entity-perspective.md")).toBe("rule-01-entity-perspective");
  });
});
