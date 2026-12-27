// Step 32: the retrieval question set, run by code in CI (no judge, no key).
// Recall = answerable questions whose expected passage is returned; abstention =
// unanswerable and other-company questions the tool correctly declines.
//
// The question set is a DRAFT prepared by the AI from made-up documents; the
// founder owns it (see evals/retrieval.md) and sets the targets.
//
// The embedder here is the deterministic TEST embedder: it measures the plumbing
// (tenant wall, citations, threshold, abstention), not the meaning quality of
// bge-m3. The real-model score is recorded separately.

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Caller } from "../../src/core/context.js";
import { flowPolicySchema } from "../../src/privacy/types.js";
import type { PrivacyFilter } from "../../src/privacy/types.js";
import { testEmbedder } from "../../src/search/embedder.js";
import { ingestDocument } from "../../src/search/ingest.js";
import { SearchService } from "../../src/search/service.js";
import { memorySearchStore, type KnowledgePassage } from "../../src/search/store.js";

const A = "company-a";
const B = "company-b";
const ownerA: Caller = { userId: "owner-a", companyId: A, role: "owner" };
const ownerB: Caller = { userId: "owner-b", companyId: B, role: "owner" };
const viewerA: Caller = { userId: "viewer-a", companyId: A, role: "viewer" };
const outsider: Caller = { userId: "owner-x", companyId: "company-x", role: "owner" };

type Doc = { company: "a" | "b"; id: string; title: string; lines: string[] };
type Question = { company: "a" | "b"; question: string; expected: { document: string; startLine: number; endLine: number } | null };

const docs = JSON.parse(readFileSync("evals/retrieval-docs.json", "utf8")) as Doc[];
const questions = readFileSync("evals/retrieval.jsonl", "utf8")
  .split(/\r?\n/)
  .filter(Boolean)
  .map((line) => JSON.parse(line) as Question);
const targets = JSON.parse(readFileSync("evals/retrieval-targets.json", "utf8")) as { recall: number; abstention: number };

const companyOf = (short: "a" | "b") => (short === "a" ? A : B);
const callerOf = (short: "a" | "b") => (short === "a" ? ownerA : ownerB);

// A filter that throws: the search-index flow in this test is "pass", so it is
// never called - and if that changes, this test says so.
const neverCalled: PrivacyFilter = {
  detect: async () => {
    throw new Error("the filter must not be called for a pass flow");
  },
};

function sha(lines: string[]): string {
  return createHash("sha256").update(lines.join("\n")).digest("hex");
}

async function world() {
  const store = memorySearchStore();
  const embedder = testEmbedder();
  const privacy = { policy: flowPolicySchema.parse({ flow: "search.index", action: "pass" }), filter: neverCalled };
  const now = () => new Date("2026-12-20T10:00:00Z");
  for (const doc of docs) {
    await ingestDocument(callerOf(doc.company), { id: doc.id, title: doc.title, lines: doc.lines, sha256: sha(doc.lines) }, { store, embedder, privacy, now });
  }
  // A stand-in threshold for the test embedder; the founder chooses the real one per flow.
  const service = new SearchService({ store, embedder, threshold: 0.3 });
  return { store, embedder, service };
}

describe("search by meaning", () => {
  it("ingests idempotently: the same document twice creates no duplicates", async () => {
    const { store } = await world();
    const before = await store.count(A);
    expect(before).toBeGreaterThan(0);
    const again = await ingestDocument(ownerA, { id: "policy-a", title: "Ayesha Fabrics expense policy", lines: docs.find((doc) => doc.id === "policy-a")!.lines, sha256: sha(docs.find((doc) => doc.id === "policy-a")!.lines) }, { store, embedder: testEmbedder(), privacy: { policy: flowPolicySchema.parse({ flow: "search.index", action: "pass" }), filter: neverCalled }, now: () => new Date() });
    expect(again.created).toBe(false);
    expect(again.passages).toBe(0);
    expect(await store.count(A)).toBe(before);
  });

  it("never returns another company's passage, even when it is the closest", async () => {
    const { service, store, embedder } = await world();
    const question = "Rent cheque first of the month?";
    const [embedding] = await embedder.embed([question]);
    const closestForB = await store.byMeaning(B, embedding!, 1);
    expect(closestForB[0]?.score).toBeGreaterThan(0.2); // B's passage really is a strong match
    const answer = await service.search(ownerA, { query: question });
    expect(JSON.stringify(answer)).not.toContain("Bilal Traders");
    expect(answer.results.every((result) => result.source !== "customer" || result.title !== "Bilal Traders expense policy")).toBe(true);
  });

  it("cites document and lines for every customer result, and a version for every rule", async () => {
    const { service, store, embedder } = await world();
    const rule: KnowledgePassage = {
      ruleId: "rule-15-month-close",
      version: "sha256:abc123",
      title: "Month close",
      line: 1,
      text: "Close the month only after every bank line is reconciled and every open question is answered.",
      embedding: (await embedder.embed(["Close the month only after every bank line is reconciled and every open question is answered."]))[0]!,
    };
    await store.saveKnowledge([rule]);
    const answer = await service.search(ownerA, { query: "When can I close the month?" });
    for (const result of answer.results.filter((row) => row.source === "customer")) expect(result.lines).toBeDefined();
    const expert = answer.results.find((row) => row.source === "expert");
    expect(expert?.rule).toEqual({ id: "rule-15-month-close", version: "sha256:abc123", title: "Month close" });
  });

  it("abstains plainly below the threshold", async () => {
    const { service } = await world();
    const answer = await service.search(ownerA, { query: "quantum flux capacitor calibration" });
    expect(answer.abstained).toBe(true);
    expect(answer.results).toEqual([]);
    expect(answer.message).toContain("don't answer");
  });

  it("a viewer may search; a person of no company gets nothing of A's", async () => {
    const { service } = await world();
    const viewer = await service.search(viewerA, { query: "fuel for the van" });
    expect(viewer.results.every((row) => row.source !== "customer" || row.title !== "Bilal Traders expense policy")).toBe(true);
    const other = await service.search(outsider, { query: "fuel for the van" });
    expect(other.results.every((row) => row.source === "expert")).toBe(true);
  });

  it("meets the recall and abstention targets on the question set", async () => {
    const { service } = await world();
    let answerable = 0;
    let found = 0;
    let mustAbstain = 0;
    let abstained = 0;
    const misses: string[] = [];
    for (const item of questions) {
      const answer = await service.search(callerOf(item.company), { query: item.question });
      if (item.expected) {
        answerable += 1;
        const hit = answer.results.some(
          (row) =>
            row.source === "customer" &&
            row.document === item.expected!.document &&
            row.lines !== undefined &&
            row.lines.start <= item.expected!.endLine &&
            row.lines.end >= item.expected!.startLine,
        );
        if (hit) found += 1;
        else misses.push(`missed: ${item.question}`);
      } else {
        mustAbstain += 1;
        if (answer.abstained) abstained += 1;
        else misses.push(`overreached: ${item.question}`);
      }
    }
    const recall = found / answerable;
    const abstention = abstained / mustAbstain;
    console.log(`recall ${found}/${answerable} = ${recall.toFixed(2)} (target ${targets.recall}); abstention ${abstained}/${mustAbstain} = ${abstention.toFixed(2)} (target ${targets.abstention})`);
    for (const miss of misses) console.log(`  ${miss}`);
    expect(recall).toBeGreaterThanOrEqual(targets.recall);
    expect(abstention).toBeGreaterThanOrEqual(targets.abstention);
  });
});
