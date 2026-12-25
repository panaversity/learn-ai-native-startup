// Why: what a person does with lessons. A dream only proposes; here one is tested, approved, or taken back.
//   npm run learning -- <what> --company <ID> [--id <candidate>]      docs/learning.md
// It needs OWNER_URL, the tables' owner's login: the Worker's own can't write memory.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { z } from "zod";
import { database } from "../src/db.ts";
import { type Experience, type Tried, verdict } from "../src/learning/rules.ts";
import { approve, Not, retire } from "../src/learning/memory.ts";
import { insertUsage } from "../src/usage.ts";
import { workersAi } from "./workers-ai.ts";

const { positionals: [what], values: { company = "", id = "" } } = parseArgs({ allowPositionals: true, options: { company: { type: "string" }, id: { type: "string" } } });
const { OWNER_URL } = process.env;
if (!OWNER_URL || !company) throw new Error("Set OWNER_URL, and name a shop with --company");
const db = database(OWNER_URL);
const [GATE, RESULTS] = [process.env.GATE ?? "evals/lessons/.gate.json", process.env.RESULTS ?? "evals/lessons/results.json"];
type Row = { candidate_id: string; kind: string; body: string; evidence: string[]; proposer: string; status: string; why: string; gate: unknown };
const candidates = (status?: string) => db.tx(company, (q) => q<Row>("SELECT * FROM candidates WHERE company_id = $1 AND ($2::text IS NULL OR status = $2) ORDER BY at, candidate_id", [company, status ?? null]));
const evidenceOf = (c: Row) => db.tx(company, (q) => q<Experience>("SELECT * FROM experience WHERE company_id = $1 AND experience_id = ANY($2)", [company, c.evidence]));

/** Made-up shops have their cases in Git. A real shop's cases are its data: they stay on this computer, in .cases/. */
const casesFor = () => {
  const own = `evals/lessons/.cases/${company}.jsonl`;
  const all = readFileSync(existsSync(own) ? own : "evals/lessons/cases.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l) as { shop: string; id: string; heldOut: boolean; ask: string; must: string });
  for (const c of all) new RegExp(c.must); // a pattern that can't be read would look like a lesson that fails
  return all.filter((c) => c.shop === company);
};

const Result = z.object({ results: z.object({ results: z.array(z.object({ vars: z.record(z.string(), z.unknown()), success: z.boolean(), error: z.string().nullish(), cost: z.number().nullish(), response: z.object({ output: z.unknown(), metadata: z.object({ model: z.string() }).optional() }).optional() })) }) });

const does: Record<string, () => Promise<void>> = {
  async list() {
    for (const c of await candidates()) console.log(`${c.candidate_id}  ${c.status}  ${c.kind}\n  ${c.body}\n  from ${c.evidence.length} jobs, by ${c.proposer}${c.why ? `\n  ${c.why}` : ""}`);
  },
  /** Writes down what the gate must try. */
  async prepare() {
    const open = (await candidates("proposed")).filter((c) => c.kind === "lesson");
    const list = await Promise.all(open.map(async (c) => ({ id: c.candidate_id, body: c.body, proposer: c.proposer, evidence: (await evidenceOf(c)).map((e) => e.signals) })));
    writeFileSync(GATE, JSON.stringify({ company, candidates: list, cases: casesFor() }));
    console.log(`${list.length} candidates and ${casesFor().length} cases. Next: npm run eval:lessons, and then record`);
  },
  /** Reads what Promptfoo measured, and lets code decide. */
  async record() {
    const gate = JSON.parse(readFileSync(GATE, "utf8")) as { company: string; cases: { id: string; heldOut: boolean }[] };
    if (gate.company !== company) throw new Error("That run was for another shop");
    const all = Result.parse(JSON.parse(readFileSync(RESULTS, "utf8"))).results.results;
    for (const c of await candidates("proposed")) {
      const mine = all.filter((r) => r.vars.candidate === c.candidate_id && r.vars.lesson !== undefined);
      if (!mine.length) continue;
      if (mine.some((r) => r.vars.how !== "without" && r.vars.lesson !== c.body)) throw new Error("That run was for other words");
      const broken = mine.filter((r) => !r.response);
      if (broken.length) throw new Error(`${broken.length} answers are missing: ${broken[0]!.error ?? "run it again"}`); // not a verdict about the lesson
      const said = (id: string, how: string) => mine.find((r) => r.vars.case === id && r.vars.how === how)?.success ?? false;
      const tried: Tried[] = gate.cases.map((k) => ({ id: k.id, heldOut: k.heldOut, without: said(k.id, "without"), with: said(k.id, "with") }));
      const j = mine.find((r) => r.vars.how === "judge");
      const judge = { model: j?.response?.metadata?.model ?? "nobody", score: Number(j?.response?.output) || 0 };
      const out = verdict(tried, judge, c.proposer);
      const usd = mine.reduce((sum, r) => sum + (r.cost ?? 0), 0);
      await db.tx(company, async (q) => {
        await q("UPDATE candidates SET status = $3, why = $4, gate = $5 WHERE company_id = $1 AND candidate_id = $2 AND status = 'proposed'", [company, c.candidate_id, out.passed ? "gated" : "failed", out.why, JSON.stringify({ at: new Date().toISOString(), tried, judge, usd })]);
        await insertUsage(q, company, { key: `gate:${c.candidate_id}`, correlationId: c.candidate_id, job: c.candidate_id, part: "model", work: "gate", tokens: { model: judge.model, input: 0, cacheRead: 0, cacheWrite: 0, output: 0, costUsd: usd } });
      });
      console.log(`${c.candidate_id}: ${out.passed ? "passed" : "FAILED"}. ${out.why}`);
    }
  },
  async approve() { await db.tx(company, (q) => approve(q, company, id, "founder", workersAi)); console.log(`${id} is in this shop's memory`); },
  async retire() { await db.tx(company, (q) => retire(q, company, id)); console.log(`${id} is retired. No new chat reads it`); },
  /** A way of working, as a draft for the expert. It is printed, and never put in the KSoR by us. */
  async draft() {
    const c = (await candidates()).find((x) => x.candidate_id === id && x.kind === "procedure" && x.status !== "refused");
    if (!c) throw new Not("This shop has no such way of working");
    console.log(`# Draft: a way of working\n\n> Proposed by an AI from ${c.evidence.length} jobs. Not a rule. Only our expert may approve it, and nothing in the product reads it before.\n\n${c.body}\n\n## To check\n\n- Does it hold for a shop you know that works differently?\n- Where would it do harm?`);
  },
  /** After three empty dreams, a person who looked at why lets it go on. */
  async "go-on"() { await db.tx(company, (q) => q("INSERT INTO dreams (company_id, dream_id, read, proposed) VALUES ($1, $2, 0, 0)", [company, `go-on-${new Date().toISOString()}`])); console.log("It may dream again"); },
};
const run = does[what ?? ""];
if (!run) throw new Error(`Say one of: ${Object.keys(does).join(", ")}`);
try { await run(); } catch (error) {
  if (!(error instanceof Not)) throw error;
  console.error(error.message);
  process.exit(1);
}
process.exit(0);
