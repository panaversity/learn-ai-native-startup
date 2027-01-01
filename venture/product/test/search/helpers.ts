// Why: what the search tests share: made-up numbers for a text, and a document that was read.
import { env } from "cloudflare:workers";
import { SIZE } from "../../src/search/embed.ts";
import { startReading } from "../../src/search/read-document.ts";
import { fingerprint } from "../../src/receipts.ts";
import { database } from "../../src/db.ts";
import { eventually } from "../people.ts";
import { rows } from "../seed.ts";

/** Texts that share a subject stand together, and all others are far apart. */
const SUBJECTS = [/fuel|petrol|van/i, /lunch|sandwich|meal/i, /deposit/i, /zanele|private_person/i];
export const byTopic = async (_: Env, texts: string[]) => texts.map((t) => {
  const v = new Array<number>(SIZE).fill(0);
  SUBJECTS.forEach((s, i) => { if (s.test(t)) v[i] = 1; });
  if (!v.some(Boolean)) v[100 + (t.length % 900)] = 1;
  const long = Math.hypot(...v);
  return v.map((x) => x / long);
});

export async function add(companyId: string, name: string, body: string, wait = true): Promise<string> {
  const documentId = await fingerprint(new TextEncoder().encode(`${name}\n${body}`));
  await database(env.DATABASE_URL).tx(companyId, (q) => q("INSERT INTO documents (company_id, document_id, name, body, added_by) VALUES ($1, $2, $3, $4, 'olive') ON CONFLICT DO NOTHING", [companyId, documentId, name, body]));
  await startReading(env, { companyId, documentId });
  if (wait) await eventually(() => rows<{ status: string }>(companyId, `SELECT status FROM documents WHERE document_id = '${documentId}'`), ([r]) => r?.status !== "waiting");
  return documentId;
}
