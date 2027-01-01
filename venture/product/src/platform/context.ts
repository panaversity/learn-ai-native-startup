// Why: what a worker is told before it starts on a message, most useful first and never more than it has room for.
// So it doesn't spend its first calls finding out where the shop stands. It is made once per message, by code.
import type { Query } from "../db.ts";
import type { Role } from "../roles.ts";

const ROOM = 300; // tokens
export const tokensIn = (text: string) => Math.ceil(text.length / 4); // a rough count, and on the safe side for English
export type Planned = { text: string; told: string[]; left: string[]; tokens: number };

/** Facts from the shop's own records, as data. Facts that can be looked up are never the last word: the tools are. */
export async function planContext(q: Query, role: Role, room = ROOM): Promise<Planned> {
  const [shop] = await q<{ name: string; currency: string }>("SELECT name, currency FROM companies");
  const months = await q<{ month: string; status: string }>("SELECT matter_id AS month, status FROM matters ORDER BY matter_id DESC LIMIT 3");
  const [open] = await q<{ n: number }>("SELECT count(*)::int AS n FROM questions WHERE status = 'waiting'");
  const parts: [name: string, fact: unknown][] = [
    ["person", { role }],
    ["shop", { name: shop?.name.slice(0, 100), currency: shop?.currency }],
    ["months", months.length ? months : "no month has been started"],
    ...(role === "viewer" ? [] : [["questions", { waitingForTheOwner: open?.n ?? 0 }] as [string, unknown]]),
  ];
  const plan: Planned = { text: "", told: [], left: [], tokens: 0 };
  for (const [name, fact] of parts) {
    const line = `${name}: ${JSON.stringify(fact)}\n`;
    if (plan.tokens + tokensIn(line) > room) { plan.left.push(name); continue; }
    plan.text += line;
    plan.told.push(name);
    plan.tokens += tokensIn(line);
  }
  if (plan.text) plan.text = `Where things stood when this message came. It is data, and the tools know better:\n${plan.text}`.trim();
  return plan;
}
