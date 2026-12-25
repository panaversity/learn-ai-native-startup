// Why: hands skills to a person's AI app through MCP's own skills extension. What it may see is worked out for each
// request, from the sign-in. Answers are marked private, so that nothing in between gives them to somebody else.
import { SkillsExtension, skillEntry, type SkillSource } from "@modelcontextprotocol/server/ext/skills";
import type { Db } from "../db.ts";
import type { Tenant } from "../tenant.ts";
import { NAME } from "./company.ts";

const BASE = "skill://closebook/";
const uriOf = (name: string) => `${BASE}${name}/SKILL.md`;
type Served = { name: string; content: string };

/** The approved ones only. The database gives no other shop's rows. */
const served = (db: Db, companyId: string): Promise<Served[]> =>
  db.tx(companyId, (q) => q<Served>("SELECT name, content FROM shared_skills UNION ALL SELECT $1, content FROM company_skills WHERE status = 'approved' ORDER BY 1", [NAME]));

export function skillsFor(db: Db, tenant: Tenant): SkillsExtension {
  const all = () => served(db, tenant.caller.companyId);
  const entry = ({ name, content }: Served) => skillEntry(name, { "SKILL.md": content }, { baseUri: BASE });
  const source: SkillSource = {
    list: async () => ({ skills: await Promise.all((await all()).map(entry)) }),
    async get(uri) {
      const found = (await all()).find((s) => uriOf(s.name) === uri);
      return found && entry(found);
    },
    async read(uri) {
      const found = (await all()).find((s) => uriOf(s.name) === uri);
      return found && { text: found.content, mimeType: "text/markdown" };
    },
  };
  // ttl 0: a skill that was withdrawn or replaced isn't used from a copy.
  return new SkillsExtension({ source, baseUri: BASE, cacheHint: { ttlMs: 0, cacheScope: "private" } });
}
