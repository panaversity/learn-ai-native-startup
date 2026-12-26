// Why: puts our firm's method where every shop's app can get it. Only the tables' owner can write there, and only a
// text that the expert approved, to the letter. An AI never writes such an approval.
import { createHash } from "node:crypto";
import { z } from "zod";
import { noteAccess, EVERYONE, US } from "../access-log.ts";
import type { Db } from "../db.ts";

export const Approval = z.strictObject({ skill: z.string().regex(/^[a-z0-9-]{1,64}$/), version: z.string().regex(/^\d+\.\d+$/), sha256: z.string().regex(/^[0-9a-f]{64}$/), approvedBy: z.enum(["our accounting expert"]), approvedOn: z.iso.date() });
export type Approval = z.infer<typeof Approval>;

/** Replaces the whole set in one go, so that a skill whose approval was taken back is gone too. */
export async function publishSkills(owner: Db, approvals: Approval[], read: (skill: string) => string): Promise<number> {
  const rows = approvals.map((a) => {
    const content = read(a.skill);
    if (createHash("sha256").update(content).digest("hex") !== a.sha256) throw new Error(`${a.skill} isn't the text that was approved. The expert has to look at it again`);
    if (/\bDRAFT\b|Not approved/i.test(content)) throw new Error(`${a.skill} still says that it is a draft`);
    if (!content.startsWith(`---\nname: ${a.skill}\n`)) throw new Error(`${a.skill}: its name inside is another one`);
    return { ...a, content };
  });
  if (new Set(rows.map((r) => r.skill)).size !== rows.length) throw new Error("A skill is approved in two versions. Keep the one to be served");
  await owner.tx("", async (q) => {
    await q("SELECT set_config('app.publishing', 'yes', true)");
    await q("DELETE FROM shared_skills");
    for (const r of rows) await q("INSERT INTO shared_skills (name, version, content, sha256, approved_by, approved_on) VALUES ($1, $2, $3, $4, $5, $6)", [r.skill, r.version, r.content, r.sha256, r.approvedBy, r.approvedOn]);
  });
  // In the log that every owner can read: what every shop is served, in which version, and that the expert approved it.
  await owner.tx(EVERYONE, async (q) => { for (const r of rows) await noteAccess(q, EVERYONE, US, "skill_published", r.skill, `version ${r.version}, approved on ${r.approvedOn}, ${r.sha256.slice(0, 12)}`); });
  return rows.length;
}
