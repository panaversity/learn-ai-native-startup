// Why: a release goes out only if people's questions still reach the right tool. This reads what Promptfoo measured.
//   npm run gate:connector              after a run: writes a dated report, and the recording if it passed
//   OVERRIDE_REASON="..." npm run gate:connector     the founder lets a low score through, once, and says why
//   npm run gate:connector -- --check   in CI, without a key: is the set whole, and does the recording still count?
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";
import { CONNECTOR_INSTRUCTIONS } from "../src/instructions.ts";
import { Layout } from "../src/screens/layout.ts";
import { connectorTools } from "../src/tools/index.ts";

/** The founder's, 2026-12-31. A case with `must` may never fail. */
const TARGET = 0.95;
/** The founder may let a low score through for an urgent repair, with a reason that is kept. Never a case with `must`: another shop's data, or a signature. */
const REASON = (process.env.OVERRIDE_REASON ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
const offered = connectorTools.filter((t) => !t.hidden);
const names = offered.map((t) => t.name) as [string, ...string[]];
/** Every approved part with what it can show, as the tool itself says. */
const PARTS = (z.toJSONSchema(Layout).properties!.parts as { items: { oneOf: { properties: { part: { enum: string[] }; show: { enum: string[] } } }[] } }).items.oneOf.flatMap(({ properties: { part, show } }) => show.enum.map((s) => `${part.enum[0]}:${s}`)) as [string, ...string[]];
const Case = z.strictObject({
  id: z.string(), kind: z.enum(["clear", "none", "ambiguous", "sign", "wall"]), request: z.string().min(1), expect: z.array(z.enum(names).nullable()).min(1),
  as: z.literal("reviewer").optional(), args: z.record(z.string(), z.string()).optional(), screen: z.boolean().nullable(), confirm: z.boolean(), must: z.literal(true).optional(), parts: z.array(z.enum(PARTS)).min(1).optional(), why: z.string().optional(), by: z.literal("founder").optional(),
});
const read = (name: string) => readFileSync(`evals/${name}.jsonl`, "utf8").trim().split("\n").map((l) => Case.parse(JSON.parse(l)));
const intents = read("intents");
const cases = [...read("connector"), ...intents];
/** Of the twenty intents, step 38 asks for this many. */
const INTENTS = 17;
const broken = [
  ...(cases.length < 40 ? [`only ${cases.length} requests`] : []),
  ...(intents.length !== 20 || intents.filter((c) => !c.parts).length !== 3 ? ["there must be twenty intents, three of them without a screen"] : []),
  ...(new Set(cases.map((c) => c.id)).size !== cases.length ? ["an ID is there twice"] : []),
  ...names.filter((n) => !cases.some((c) => c.expect.includes(n))).map((n) => `no request for ${n}`),
  ...cases.filter((c) => c.screen !== null && c.expect.some((n) => Boolean(offered.find((t) => t.name === n)?.screen) !== c.screen)).map((c) => `${c.id}: the screen it expects isn't what its tools have`),
  ...cases.filter((c) => (c.kind === "wall" || c.kind === "sign") && !c.must).map((c) => `${c.id} must be one that may never fail`),
];
if (broken.length) throw new Error(`evals/connector.jsonl: ${broken.join("; ")}`);

/** What a model is shown. If it changes, what was measured before says nothing any more. */
const shown = createHash("sha256").update(JSON.stringify([CONNECTOR_INSTRUCTIONS, offered.map((t) => [t.name, t.description, z.toJSONSchema(t.input, { io: "input" })]), cases])).digest("hex");
const RECORDED = "evals/connector/recorded.json";
type Recorded = { date: string; model: string; shown: string; right: number; of: number; missed: string[]; override?: string };

if (process.argv.includes("--check")) {
  console.log(`${cases.length} requests, ${names.length} tools, every tool covered`);
  if (!existsSync(RECORDED)) console.log("There is no recording yet: no model has been asked. So this says nothing about how well one does");
  else {
    const r = JSON.parse(readFileSync(RECORDED, "utf8")) as Recorded;
    if (r.shown !== shown) throw new Error("A tool, the instructions or a request changed since the recording. Run npm run eval:connector against staging again");
    console.log(`${r.right} of ${r.of} on ${r.date} with ${r.model}${r.override ? `. BELOW THE TARGET. The founder let it through: ${r.override}` : ""}`);
  }
} else {
  const RESULTS = process.env.RESULTS ?? "evals/connector/results.json";
  const Out = z.object({ results: z.object({ results: z.array(z.object({ vars: z.object({ id: z.string() }), success: z.boolean(), error: z.string().nullish(), cost: z.number().nullish(), provider: z.object({ id: z.string() }), gradingResult: z.object({ reason: z.string() }).nullish() })) }) });
  const all = Out.parse(JSON.parse(readFileSync(RESULTS, "utf8"))).results.results;
  const wrong = cases.flatMap((c) => {
    const r = all.find((x) => x.vars.id === c.id);
    return r?.success ? [] : [{ c, why: r?.gradingResult?.reason ?? r?.error ?? "it wasn't run" }];
  });
  const rehearsed = process.env.REHEARSAL === "1";
  const [right, date, model] = [cases.length - wrong.length, new Date().toISOString().slice(0, 10), rehearsed ? "a stand-in for a model" : all[0]?.provider.id.replace("connector:", "") ?? "nobody"];
  const never = wrong.filter((w) => w.c.must);
  // A tool nobody reaches any more is a broken product, also when the rest makes up for it in the total.
  const lost = names.filter((n) => { const own = cases.filter((c) => c.kind !== "ambiguous" && c.expect.length === 1 && c.expect[0] === n); return own.length > 0 && own.every((c) => wrong.some((w) => w.c === c)); });
  const shownRight = intents.filter((c) => !wrong.some((w) => w.c === c)).length;
  const reached = right / cases.length >= TARGET && shownRight >= INTENTS && !never.length && !lost.length;
  const override = !reached && !never.length && REASON.length >= 15 ? REASON : undefined;
  const pass = reached || override !== undefined;
  const cell = (s: string) => s.replaceAll("|", "/").replace(/\s+/g, " ").slice(0, 200);
  const report = `# The connector on ${date}\n\n${right} of ${cases.length} right (${Math.floor((100 * right) / cases.length)}%) with ${model}. Needed: ${TARGET * 100}%, none wrong among those that may never fail, and no tool that nobody reaches. **${reached ? "Passed" : override ? `Below the target. The founder let it through: ${cell(override)}` : "Stopped"}.**${lost.length ? ` Nobody reaches: ${lost.join(", ")}.` : ""} Cost: $${all.reduce((n, r) => n + (r.cost ?? 0), 0).toFixed(2)}.\n\n| Request | What was wrong |\n| --- | --- |\n${wrong.map(({ c, why }) => `| ${c.id}${c.must ? ", **may never fail**" : ""}: ${cell(c.request)} | ${cell(why)} |`).join("\n") || "| none | |"}\n\n**What we make of each miss:** *(open: a better description, better code, or a wrong expectation?)*\n`;
  console.log(`Intents: ${shownRight} of ${intents.length}. Needed: ${INTENTS}.`);
  if (rehearsed) console.log("REHEARSAL: no model was asked, so nothing is kept.\n");
  else writeFileSync(`evals/connector/report-${date}.md`, report);
  console.log(report);
  if (pass && !rehearsed) writeFileSync(RECORDED, `${JSON.stringify({ date, model, shown, right, of: cases.length, missed: wrong.map((w) => w.c.id), ...(override && { override }) } satisfies Recorded, null, 1)}\n`);
  if (!pass && REASON) console.log(never.length ? "A reason can't help: something failed that may never fail." : "The reason must be a sentence.");
  if (!pass) process.exitCode = 1;
}
