// Why: puts the rules our expert approved where every shop's search can find them. It takes only what `ksor build`
// admitted: a draft never gets here. No tool and no part of the Worker can write there, only the tables' owner.
import type { Db } from "../db.ts";
import { vector } from "./embed.ts";
import { split } from "./split.ts";

export type Admitted = { path: string; sha256: string; text: string };

/** Puts the whole set in place of the old one, in one go. Numbers may be null where there is no embedder. */
export async function publish(owner: Db, documents: Admitted[], embed: (texts: string[]) => Promise<number[][] | null>): Promise<number> {
  const rows = documents.flatMap((d) => split(d.text.replace(/^---\n[\s\S]*?\n---\n/, (head) => "\n".repeat(head.split("\n").length - 1))).map((p) => ({ document: d.path, version: d.sha256.slice(0, 12), ...p })));
  const numbers = rows.length ? await embed(rows.map((r) => `${r.heading}\n${r.body}`)) : null;
  await owner.tx("", async (q) => {
    await q("SELECT set_config('app.publishing', 'yes', true)");
    await q("DELETE FROM knowledge_passages");
    for (const [i, r] of rows.entries()) await q(`INSERT INTO knowledge_passages (document, version, passage, line_from, line_to, heading, body${numbers ? ", embedding" : ""}) VALUES ($1, $2, $3, $4, $5, $6, $7${numbers ? ", $8::vector" : ""})`,
      [r.document, r.version, r.passage, r.lineFrom, r.lineTo, r.heading, r.body, ...(numbers ? [vector(numbers[i]!)] : [])]);
  });
  return rows.length;
}
