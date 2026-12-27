// Turn Promptfoo's results JSON into eval-report.md.
// Usage: npx promptfoo eval --output results.json
//        npx tsx scripts/report.ts results.json [eval-report.md]

import { readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";
import { formatUsd } from "../golden/check.js";
import { costMicroUsd, PRICES_READ_ON, PRICES_USD_PER_MTOK } from "../src/prices.js";

const AssertionSchema = z
  .object({ pass: z.boolean().optional(), score: z.number().optional(), reason: z.string().optional(), metric: z.string().optional() })
  .passthrough();
const ResultSchema = z
  .object({
    provider: z.object({ id: z.string().optional(), label: z.string().optional() }).passthrough().optional(),
    vars: z.record(z.string(), z.unknown()).default({}),
    response: z
      .object({
        output: z.unknown().optional(),
        error: z.unknown().optional(),
        tokenUsage: z
          .object({ prompt: z.number().optional(), completion: z.number().optional(), total: z.number().optional() })
          .passthrough()
          .optional(),
      })
      .passthrough()
      .optional(),
    success: z.boolean().optional(),
    score: z.number().optional(),
    error: z.unknown().optional(),
    gradingResult: z
      .object({
        reason: z.string().optional(),
        // Older/mocked files carry assertions; a real Promptfoo run puts the
        // per-assertion verdicts in componentResults (no metric field on them).
        assertions: z.array(AssertionSchema).optional(),
        componentResults: z.array(AssertionSchema).optional(),
        // The judge's own tokens: billed separately from the worker's.
        tokensUsed: z
          .object({ total: z.number().optional(), prompt: z.number().optional(), completion: z.number().optional() })
          .passthrough()
          .optional(),
      })
      .passthrough()
      .nullish(),
  })
  .passthrough();

const ResultsSchema = z.object({ results: z.object({ results: z.array(ResultSchema) }).passthrough() });

export type ParsedResults = z.infer<typeof ResultsSchema>;

export function parseResults(raw: unknown): ParsedResults {
  const parsed = ResultsSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(
      `This does not look like Promptfoo's results JSON: ${parsed.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ")}`,
    );
  }
  return parsed.data;
}

function modelOf(provider: { id?: string; label?: string } | undefined): string {
  const id = provider?.id ?? "";
  const prefix = "ledger-desk:";
  if (id.startsWith(prefix)) return id.slice(prefix.length);
  return provider?.label ?? (id || "unknown");
}

function outputText(value: unknown): string {
  if (typeof value === "string") return value;
  if (value === undefined || value === null) return "";
  return JSON.stringify(value);
}

function errorText(value: unknown): string | null {
  if (typeof value === "string" && value.trim().length > 0) {
    // Promptfoo prefixes thrown errors with "Error:" and appends a stack; keep the message only.
    return value.split(/\r?\n/)[0].replace(/^Error:\s*/, "").trim();
  }
  if (value !== undefined && value !== null) return String(value);
  return null;
}

// An infrastructure error (no reply) or a run the worker stopped before answering
// (for example "Stopped: length") is not a wrong answer: leave it out of the score.
export type ErrorKind = "none" | "provider" | "incomplete";

type CaseResult = {
  model: string;
  role: string;
  caseId: string;
  heldOut: boolean;
  bankLine: string;
  expected: string;
  output: string;
  pass: boolean;
  errorKind: ErrorKind;
  errorMessage: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  costMicroUsd: number | null;
  checkReason: string | null;
  judgeReason: string | null;
  categoryPass: boolean | null;
  judgePass: boolean | null;
  gradingTokens: { prompt: number; completion: number } | null;
};

function toCase(result: z.infer<typeof ResultSchema>): CaseResult {
  const model = modelOf(result.provider);
  const usage = result.response?.tokenUsage;
  const inputTokens = usage?.prompt ?? null;
  const outputTokens = usage?.completion ?? null;
  let cost: number | null = null;
  if (inputTokens !== null && outputTokens !== null) {
    try {
      cost = costMicroUsd(model, { input_tokens: inputTokens, output_tokens: outputTokens });
    } catch {
      // Unpriced model: the report names it instead of guessing a price.
      cost = null;
    }
  }
  // Real results: code check first, then the judge (the order load-cases.ts asserts them).
  // Component results carry no metric, so the code check is the one whose reason names
  // the category; the judge is the other verdict.
  const components = [
    ...(result.gradingResult?.assertions ?? []),
    ...(result.gradingResult?.componentResults ?? []),
  ];
  const check =
    components.find((a) => a.metric === "javascript" || (a.reason ?? "").startsWith("Category")) ?? components[0];
  const judge = components.find(
    (a) => a !== check && ((a.metric ?? "").includes("llm-rubric") || !(a.reason ?? "").startsWith("Category")),
  );
  const providerFailed = result.response === undefined;
  const responseError = errorText(result.response?.error);
  const topError = errorText(result.error);
  // Promptfoo also fills `error` with an assertion's failure reason, so a
  // top-level error only counts as infrastructure when nothing was graded.
  const graded = components.length > 0;
  // Precedence: no response at all is a provider error; a response that carries
  // its own error is a run that stopped before answering; a top-level error with
  // no graded assertions is an infrastructure error, never a wrong answer.
  const errorKind: ErrorKind = providerFailed
    ? "provider"
    : responseError
      ? "incomplete"
      : topError !== null && !graded
        ? "provider"
        : "none";
  const errorMessage =
    errorKind === "incomplete" ? responseError : errorKind === "provider" ? (topError ?? "provider call failed") : null;
  const pass =
    errorKind === "none" && (result.success ?? (result.score !== undefined ? result.score >= 1 : false));
  return {
    model,
    role: result.provider?.label ?? "",
    caseId: String(result.vars.id ?? "?"),
    heldOut: String(result.vars.held_out ?? "") === "true",
    bankLine: String(result.vars.bank_line ?? ""),
    expected: String(result.vars.expected ?? ""),
    output: outputText(result.response?.output),
    pass,
    errorKind,
    errorMessage,
    inputTokens,
    outputTokens,
    costMicroUsd: cost,
    checkReason: check?.reason ?? result.gradingResult?.reason ?? null,
    judgeReason: judge?.reason ?? null,
    categoryPass: check?.pass ?? null,
    judgePass: judge?.pass ?? null,
    gradingTokens:
      result.gradingResult?.tokensUsed?.prompt !== undefined && result.gradingResult?.tokensUsed?.completion !== undefined
        ? { prompt: result.gradingResult.tokensUsed.prompt, completion: result.gradingResult.tokensUsed.completion }
        : null,
  };
}

function scoreTable(cases: CaseResult[]): string[] {
  const lines = [
    "| Model | Cases | Passed | Score | Errors | Cost | Cost per case |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
  ];
  for (const model of [...new Set(cases.map((c) => c.model))]) {
    const own = cases.filter((c) => c.model === model);
    const errors = own.filter((c) => c.errorKind !== "none").length;
    const answered = own.length - errors;
    const passed = own.filter((c) => c.pass).length;
    const priced = own.filter((c) => c.costMicroUsd !== null);
    const total = priced.reduce((sum, c) => sum + (c.costMicroUsd ?? 0), 0);
    const score = answered === 0 ? 0 : Math.round((passed / answered) * 100);
    const costCell = priced.length === 0 ? "unpriced" : formatUsd(total);
    const perCase = priced.length === 0 ? "unpriced" : formatUsd(total / priced.length);
    lines.push(`| ${model} | ${own.length} | ${passed} | ${score}% | ${errors} | ${costCell} | ${perCase} |`);
  }
  return lines;
}

function categoryOf(output: string): string {
  const match = output.match(/"category"\s*:\s*"([^"]+)"/);
  return match ? match[1] : "(no category shown)";
}

function modelCost(cases: CaseResult[]): { costCell: string; perCaseCell: string; perCaseMicroUsd: number | null } {
  const priced = cases.filter((c) => c.costMicroUsd !== null);
  if (priced.length === 0) return { costCell: "unpriced", perCaseCell: "unpriced", perCaseMicroUsd: null };
  const total = priced.reduce((sum, c) => sum + (c.costMicroUsd ?? 0), 0);
  const perCase = total / priced.length;
  return { costCell: formatUsd(total), perCaseCell: formatUsd(perCase), perCaseMicroUsd: perCase };
}

export function buildReport(results: ParsedResults, generatedOn: string, judgeModel?: string): string {
  const cases: CaseResult[] = results.results.results.map(toCase);

  const heldOut = cases.filter((c) => c.heldOut);
  const failures = cases.filter((c) => !c.pass);
  const unpriced = [...new Set(cases.filter((c) => c.costMicroUsd === null).map((c) => c.model))];

  const lines: string[] = [];
  lines.push("# Eval report", "");
  lines.push(`Generated: ${generatedOn}`, "");
  lines.push(
    `Prices: read on ${PRICES_READ_ON}, one dated entry per model in src/prices.ts, each with its source (Claude from platform.claude.com, Gemini from ai.google.dev, OpenRouter free models at $0): ${Object.keys(PRICES_USD_PER_MTOK).join(", ")}.`,
    "",
  );

  lines.push("## Score", "", ...scoreTable(cases.filter((c) => !c.heldOut)), "");

  // The combined score above hides which check failed. This splits it out.
  // Non-held-out cases only, like the Score table: held-out stays separate.
  const answered = cases.filter((c) => !c.heldOut && c.errorKind === "none");
  const byModel = [...new Set(answered.map((c) => c.model))];
  const withVerdicts = answered.filter((c) => c.categoryPass !== null || c.judgePass !== null);
  if (withVerdicts.length > 0) {
    lines.push("## Category vs reason", "");
    lines.push("Counted over answered cases only. The category is checked in code; the reason is graded by the judge.", "");
    lines.push("| Model | Answered | Category right | Reason right (judge) |", "| --- | ---: | ---: | ---: |");
    for (const model of byModel) {
      const own = answered.filter((c) => c.model === model);
      const category = own.filter((c) => c.categoryPass !== null);
      const judged = own.filter((c) => c.judgePass !== null);
      const categoryCell = category.length === 0 ? "-" : `${category.filter((c) => c.categoryPass).length}/${category.length}`;
      const judgeCell = judged.length === 0 ? "- (no judge in this run)" : `${judged.filter((c) => c.judgePass).length}/${judged.length}`;
      lines.push(`| ${model} | ${own.length} | ${categoryCell} | ${judgeCell} |`);
    }
    lines.push("");
  }

  if (heldOut.length > 0) {
    lines.push("## Held-out cases (reported separately)", "", ...scoreTable(heldOut), "");
  } else {
    lines.push("## Held-out cases", "", "None in this run. Run with INCLUDE_HELD_OUT=1 to measure them.", "");
  }

  const frontierModel = cases.find((c) => c.role === "frontier")?.model;
  const economyModel = cases.find((c) => c.role === "economy")?.model;
  if (frontierModel && economyModel && frontierModel !== economyModel) {
    const devCases = cases.filter((c) => !c.heldOut);
    const frontierCases = devCases.filter((c) => c.model === frontierModel);
    const economyCases = devCases.filter((c) => c.model === economyModel);
    const summary = (own: CaseResult[]) => {
      const errors = own.filter((c) => c.errorKind !== "none").length;
      const answered = own.length - errors;
      const passed = own.filter((c) => c.pass).length;
      const pct = answered === 0 ? 0 : Math.round((passed / answered) * 100);
      return { passed, total: own.length, answered, errors, pct, ...modelCost(own) };
    };
    const f = summary(frontierCases);
    const e = summary(economyCases);
    lines.push("## Comparison (frontier vs economy)", "");
    lines.push(
      "One case is one job, so cost per case is the cost per job. Non-held-out cases only; held-out cases are in the table above. The score is passed of answered: a case with an infrastructure error is not counted as wrong.",
      "",
    );
    lines.push("| Model | Score | Errors | Cost per job |", "| --- | ---: | ---: | ---: |");
    lines.push(`| Frontier (${frontierModel}) | ${f.passed}/${f.answered} (${f.pct}%) | ${f.errors} | ${f.perCaseCell} |`);
    lines.push(`| Economy (${economyModel}) | ${e.passed}/${e.answered} (${e.pct}%) | ${e.errors} | ${e.perCaseCell} |`);
    lines.push("");

    // Only cases both models actually answered can say which model is better.
    const frontierByCase = new Map(frontierCases.map((c) => [c.caseId, c]));
    const comparable = economyCases.filter((c) => c.errorKind === "none" && frontierByCase.get(c.caseId)?.errorKind === "none");
    const frontierPassed = new Set(comparable.filter((c) => frontierByCase.get(c.caseId)?.pass).map((c) => c.caseId));
    const frontierFailed = new Set(comparable.filter((c) => !frontierByCase.get(c.caseId)?.pass).map((c) => c.caseId));
    const extra = comparable.filter((c) => !c.pass && frontierPassed.has(c.caseId));
    const bothFailed = comparable.filter((c) => !c.pass && frontierFailed.has(c.caseId));
    const economyWon = comparable.filter((c) => c.pass && frontierFailed.has(c.caseId));

    lines.push(
      `**Failures the economy model added** (frontier right, economy wrong; ${comparable.length} cases both models answered): ${extra.length === 0 ? "none." : ""}`,
    );
    for (const c of extra) {
      lines.push(`- ${c.caseId}: expected ${c.expected}, economy answered ${categoryOf(c.output)}`);
    }
    if (extra.length > 0) lines.push("");
    lines.push(`**Cases both models got wrong**: ${bothFailed.length === 0 ? "none." : bothFailed.map((c) => c.caseId).join(", ")}`);
    lines.push("");
    if (economyWon.length > 0) {
      lines.push(`**Cases the economy model got right and the frontier model got wrong**: ${economyWon.map((c) => c.caseId).join(", ")}`);
      lines.push("");
    }
  }

  lines.push("## Failures (wrong answers)", "");
  const wrong = failures.filter((c) => c.errorKind === "none");
  if (wrong.length === 0) {
    lines.push("None.", "");
  } else {
    for (const f of wrong) {
      lines.push(`### ${f.caseId} - ${f.model}`, "");
      lines.push(`- Bank line: ${f.bankLine}`);
      lines.push(`- Expected: ${f.expected || "(empty: NEEDS HUMAN fills it)"}`);
      lines.push(`- Worker (first 300 characters; the full answer is in results.json): ${f.output.replace(/\n/g, " ").slice(0, 300)}`);
      if (f.checkReason) lines.push(`- Code check: ${f.checkReason}`);
      if (f.judgeReason) lines.push(`- Judge: ${f.judgeReason}`);
      if (f.costMicroUsd !== null) lines.push(`- Cost: ${formatUsd(f.costMicroUsd)}`);
      lines.push("");
    }
  }

  lines.push("## Errors (not wrong answers)", "");
  const errored = cases.filter((c) => c.errorKind !== "none");
  if (errored.length === 0) {
    lines.push("None.", "");
  } else {
    lines.push("A failed call or a run stopped before it answered is an infrastructure result, not a wrong answer: it is left out of the score above.");
    lines.push("");
    for (const c of errored) {
      lines.push(`- ${c.caseId} - ${c.model} (${c.errorKind}): ${(c.errorMessage ?? "unknown error").slice(0, 200)}`);
    }
    lines.push("");
  }

  lines.push("## Notes", "");
  lines.push("- Cost per case = the case's input and output tokens at its model's prices. A case without token usage is left out of the cost, not guessed.");
  if (unpriced.length > 0) lines.push(`- Unpriced models (add them to src/prices.ts): ${unpriced.join(", ")}`);
  lines.push("- The judge grades only the reason; the category is checked in code.");
  lines.push("- A 429 or 5xx from the provider, or a run stopped by the turn/length cap, is an error, not a wrong answer: the scores count only cases that answered.");
  // The judge is a second model with its own bill: show it, but never fold it into cost per job.
  const graded = cases.filter((c) => c.gradingTokens !== null);
  if (graded.length > 0) {
    const prompt = graded.reduce((sum, c) => sum + (c.gradingTokens?.prompt ?? 0), 0);
    const completion = graded.reduce((sum, c) => sum + (c.gradingTokens?.completion ?? 0), 0);
    const judgeId = judgeModel?.replace(/^(google|anthropic|openai|openrouter):/, "");
    let costText = "";
    try {
      if (judgeId) {
        costText = ` = ${formatUsd(costMicroUsd(judgeId, { input_tokens: prompt, output_tokens: completion }))} at ${judgeId}'s published price`;
      }
    } catch {
      costText = judgeId ? ` (${judgeId} is not priced in src/prices.ts)` : "";
    }
    lines.push(
      `- Grading (judge)${judgeModel ? ` by ${judgeModel}` : ""}: ${prompt} in + ${completion} out tokens${costText}. Billed separately; NOT part of cost per job.`,
    );
  }
  lines.push("");
  return lines.join("\n");
}

// Run as a script: read the results file, write the report.
if (process.argv[1]?.endsWith("report.ts")) {
  // So JUDGE_MODEL comes from .env when the report is built right after a run.
  try {
    process.loadEnvFile(".env");
  } catch {
    // No .env: the judge's model stays unknown and the report says tokens only.
  }
  const input = process.argv[2] ?? "results.json";
  const output = process.argv[3] ?? "eval-report.md";
  const report = buildReport(
    parseResults(JSON.parse(readFileSync(input, "utf8"))),
    new Date().toISOString().slice(0, 10),
    process.env.JUDGE_MODEL,
  );
  writeFileSync(output, report);
  console.log(`Wrote ${output} from ${input}`);
}
