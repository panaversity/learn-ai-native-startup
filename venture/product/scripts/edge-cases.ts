// Why: is our worker better on the hard cases than a plain model with no rules, no skills and no memory?
//   npm run eval:edge -- --ours     what our code does. No key
//   npm run eval:edge               also asks a plain model. One short call for each case
// "Right" is the AI's draft until an expert confirmed the case. So this says nothing yet about who is right.
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { CASES, type Do } from "../test/edge-cases/cases.ts";

const confirmed = CASES.filter((c) => c.confirmed).length;
const rows = CASES.map((c) => { const [id, right] = Object.entries(c.right)[0]!; return { case: c.id, right: right.do, ours: c.today[id]!.do }; });
if (process.argv.includes("--ours")) console.table(rows);
else {
  const model = process.env.EVAL_MODEL ?? "claude-opus-5-6";
  const client = new Anthropic();
  const Answer = z.object({ do: z.enum(["book", "ask", "person"]), account: z.string() });
  const { $schema: _, ...schema } = z.toJSONSchema(Answer);
  const plain = async (c: (typeof CASES)[number]): Promise<{ do: Do; account: string } | null> => {
    const reply = await client.messages.create({
      model, max_tokens: 4000, output_config: { format: { type: "json_schema", schema } },
      system: "You keep a small shop's books. For the bank line, say what to do: book it now and to which account, ask the owner, or give it to the accountant.",
      messages: [{ role: "user", content: JSON.stringify({ bankLine: c.lines[0], openDocuments: c.documents ?? [], alreadyBooked: c.entries ?? [], ownerSaid: Object.values(c.answers ?? {})[0] ?? null }) }],
    });
    if (reply.stop_reason !== "end_turn") return null;
    return Answer.parse(JSON.parse(reply.content.flatMap((b) => (b.type === "text" ? b.text : [])).join("")));
  };
  const answers: Awaited<ReturnType<typeof plain>>[] = [];
  for (let from = 0; from < CASES.length; from += 5) answers.push(...(await Promise.all(CASES.slice(from, from + 5).map(plain))));
  console.table(rows.map((r, i) => ({ ...r, plain: answers[i] ? `${answers[i].do} ${answers[i].account}`.slice(0, 50) : "no answer" })));
  console.log(`With ${model}: the plain model booked ${answers.filter((a, i) => a?.do === "book" && rows[i]!.right !== "book").length} lines at once that shouldn't be. Ours: ${rows.filter((r) => r.ours === "book" && r.right !== "book").length}`);
}
console.log(`${CASES.length} cases, ${confirmed} confirmed by an expert${confirmed < CASES.length ? ". The rest are an AI's drafts, and no evidence" : ""}`);
