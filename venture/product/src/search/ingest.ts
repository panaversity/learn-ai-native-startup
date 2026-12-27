// Step 32: ingest - a document in, passages and embeddings stored, once.
// It runs in the background (the step 19 Workflow in deployment), so a retry must
// not duplicate anything; the document's content hash is the idempotency key.
// Every document passes the step 31 privacy module before it is split.

import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Caller } from "../core/context.js";
import { Refused } from "../core/errors.js";
import { applyFlowOrFailClosed, type FlowOutcome } from "../privacy/flows.js";
import type { FlowPolicy, PrivacyFilter } from "../privacy/types.js";
import type { PlaceholderStore } from "../privacy/store.js";
import type { Embedder } from "./embedder.js";
import type { Passage, SearchStore } from "./store.js";

export const ingestInputSchema = z
  .object({
    id: z.string().min(1).max(100),
    title: z.string().min(1).max(200),
    /** The document as lines; line numbers are 1-based and are what a citation names. */
    lines: z.array(z.string()).min(1).max(20_000),
    sha256: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict();
export type IngestInput = z.infer<typeof ingestInputSchema>;

export type IngestDeps = {
  store: SearchStore;
  embedder: Embedder;
  /** The step 31 policy for the search-index flow (the founder's action). */
  privacy: { policy: FlowPolicy; filter: PrivacyFilter; mapping?: { store: PlaceholderStore; mappingId: string } };
  now: () => Date;
  /** Lines per passage and the overlap between neighbours. */
  window?: { maxLines?: number; overlap?: number };
};

export type IngestResult = { created: boolean; passages: number; privacy: FlowOutcome["kind"] };

export function splitIntoPassages(lines: string[], maxLines = 8, overlap = 1): Array<{ startLine: number; endLine: number; text: string }> {
  if (maxLines < 2) throw new Error("a passage needs at least two lines");
  if (overlap < 0 || overlap >= maxLines) throw new Error("overlap must be smaller than the window");
  const out: Array<{ startLine: number; endLine: number; text: string }> = [];
  const step = maxLines - overlap;
  for (let start = 0; start < lines.length; start += step) {
    const end = Math.min(start + maxLines, lines.length);
    const text = lines.slice(start, end).join("\n").trim();
    if (text.length > 0) out.push({ startLine: start + 1, endLine: end, text });
    if (end === lines.length) break;
  }
  return out;
}

export async function ingestDocument(caller: Caller, raw: IngestInput, deps: IngestDeps): Promise<IngestResult> {
  const input = ingestInputSchema.parse(raw);
  const text = input.lines.join("\n");
  if (text.trim().length === 0) throw new Refused("empty-document", "The document is empty.");

  const outcome = await applyFlowOrFailClosed(
    deps.privacy.policy,
    {
      filter: deps.privacy.filter,
      // One mapping per document: a shared mapping id would make a second document's
      // placeholders collide with the first document's values in the store.
      ...(deps.privacy.mapping ? { store: deps.privacy.mapping.store, companyId: caller.companyId, mappingId: `${deps.privacy.mapping.mappingId}:${input.id}` } : {}),
      now: deps.now(),
    },
    text,
  );
  if (outcome.kind === "refused") throw new Refused("privacy-refused", outcome.reason);

  const created = await deps.store.saveDocument({
    companyId: caller.companyId,
    id: input.id,
    title: input.title,
    sha256: input.sha256,
    createdAt: deps.now().toISOString(),
  });
  if (!created) return { created: false, passages: 0, privacy: outcome.kind };

  const pieces = splitIntoPassages(outcome.text.split("\n"), deps.window?.maxLines ?? 8, deps.window?.overlap ?? 1);
  const embeddings = await deps.embedder.embed(pieces.map((piece) => piece.text));
  const rows: Passage[] = pieces.map((piece, index) => ({
    companyId: caller.companyId,
    id: `passage-${randomUUID()}`,
    documentId: input.id,
    startLine: piece.startLine,
    endLine: piece.endLine,
    text: piece.text,
    embedding: embeddings[index]!,
  }));
  await deps.store.savePassages(rows);
  return { created: true, passages: rows.length, privacy: outcome.kind };
}
