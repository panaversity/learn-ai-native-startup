// Why: reads a shop's document in the background: cuts it, hides personal data, and turns each passage into numbers.
// Each step may run twice and changes nothing the second time. The steps pass on counts, and never a document's words.
import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import { database } from "../db.ts";
import { logFailure } from "../log.ts";
import { mask } from "../privacy/privacy.ts";
import { AT_ONCE, seam, vector } from "./embed.ts";
import { split } from "./split.ts";

export type ReadParams = { companyId: string; documentId: string };
/** Long enough to outlast a filter or an embedder that is down for an hour. */
export const RETRY = { retries: { limit: 8, delay: "30 seconds" as const, backoff: "exponential" as const } };

export class ReadDocument extends WorkflowEntrypoint<Env, ReadParams> {
  protected retry(): typeof RETRY | { retries: { limit: number; delay: number } } { return RETRY; }

  override async run(event: Readonly<WorkflowEvent<ReadParams>>, step: WorkflowStep): Promise<{ passages: number }> {
    const { companyId, documentId } = event.payload;
    const db = database(this.env.DATABASE_URL);
    const read = () => db.tx(companyId, async (q) => (await q<{ body: string }>("SELECT body FROM documents WHERE document_id = $1", [documentId]))[0]?.body);
    try {
      const passages = await step.do("cut it", async () => split((await read()) ?? "").length);
      for (let from = 0; from < passages; from += AT_ONCE) await step.do(`read from ${from}`, this.retry(), async () => {
        const some = split((await read()) ?? "").slice(from, from + AT_ONCE); // deleted in the meantime: nothing to do
        if (!some.length) return;
        // The numbers are made from the text without names. The passage itself keeps them, in our own database.
        const hidden: string[] = [];
        for (const p of some) hidden.push(await mask(this.env, "search", companyId, `${p.heading}\n${p.body}`));
        const numbers = await seam.embed(this.env, hidden);
        await db.tx(companyId, async (q) => {
          if (!(await q("SELECT 1 FROM documents WHERE document_id = $1 FOR UPDATE", [documentId])).length) return;
          await q(`INSERT INTO passages (company_id, document_id, passage, line_from, line_to, heading, body${numbers ? ", embedding" : ""})
            SELECT $1, $2, x.passage, x."lineFrom", x."lineTo", x.heading, x.body${numbers ? ", x.numbers::vector" : ""} FROM json_to_recordset($3::json) AS x(passage int, "lineFrom" int, "lineTo" int, heading text, body text, numbers text) ON CONFLICT DO NOTHING`,
            [companyId, documentId, JSON.stringify(some.map((p, i) => ({ ...p, ...(numbers && { numbers: vector(numbers[i]!) }) })))]);
        });
      });
      // The newer text under a name takes the older one's place, only now that it can be searched.
      await step.do("make it the one that counts", () => db.tx(companyId, async (q) => {
        const [mine] = await q<{ name: string }>("UPDATE documents SET status = 'ready' WHERE document_id = $1 RETURNING name", [documentId]);
        if (mine) await q("DELETE FROM documents WHERE name = $1 AND document_id <> $2 AND added_at < (SELECT added_at FROM documents WHERE document_id = $2)", [mine.name, documentId]);
      }));
      return { passages };
    } catch (error) {
      logFailure(`document ${documentId} wasn't read`, error);
      await step.do("say that it failed", () => db.tx(companyId, async (q) => { await q("UPDATE documents SET status = 'failed' WHERE document_id = $1 AND status = 'waiting'", [documentId]); }));
      return { passages: 0 };
    }
  }
}

/** Every start has its own ID, so a document that failed can be tried again. */
export const startReading = (env: Env, p: ReadParams) => env.READ_DOCUMENT.create({ id: `${p.companyId}_doc_${crypto.randomUUID()}`, retention: { successRetention: "1 day", errorRetention: "7 days" }, params: p });
