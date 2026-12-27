// Step 45: the moat edge-case suite. A case is a real situation that generic
// software gets wrong and the expert gets right, stored as one JSONL row. This
// module loads and checks the set and runs it against an answerer; it never
// calls a model itself.
//
// The set belongs to the founder and their expert: every real case comes from
// them. The rows in evals/edge-cases.jsonl are SYNTHETIC examples that show the
// format, never a customer's data (see venture/docs/edge-cases.md).

import { readFileSync } from "node:fs";
import { z } from "zod";

/** Where a case came from: the expert's judgment, or a case observed in real work. */
export const EDGE_CASE_SOURCES = ["expert", "observed"] as const;

/** The README's target for the real suite: at least twenty cases. */
export const EDGE_CASE_MINIMUM = 20;

export const edgeCaseSchema = z
  .object({
    id: z.string().min(1),
    /** The situation in one line, in the expert's words. */
    description: z.string().min(1),
    /** The bank line or input the worker sees. */
    input: z.string().min(1),
    /** The answer the expert gives. */
    expected: z.string().min(1),
    /** The expert's judgment, or a real case observed in a close. */
    source: z.enum(EDGE_CASE_SOURCES),
    /** The version of the domain rules the case was written against. */
    domain_version: z.string().min(1),
    /** The founder-approved area the case belongs to. */
    category: z.string().min(1),
    /** A case the expert has not confirmed yet; the loader refuses it by default. */
    draft: z.boolean().optional(),
  })
  .strict();

export type EdgeCase = z.infer<typeof edgeCaseSchema>;

export class EdgeCaseSetError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(`The edge-case set is invalid:\n- ${issues.join("\n- ")}`);
    this.name = "EdgeCaseSetError";
    this.issues = issues;
  }
}

export type LoadEdgeCasesOptions = {
  /** The categories the founder has approved. A case in any other one is refused. */
  approvedCategories: readonly string[];
  /** Load drafts too (default false: a case the expert has not confirmed is refused). */
  allowDrafts?: boolean;
};

/**
 * Parse JSONL and check every row. The set is refused, naming each line, when a
 * line is not JSON, a field is missing or wrong, an id repeats, a category is
 * not approved, or a case is still a draft.
 */
export function parseEdgeCases(text: string, options: LoadEdgeCasesOptions): EdgeCase[] {
  const rows: EdgeCase[] = [];
  const issues: string[] = [];
  const approved = new Set(options.approvedCategories);
  const firstLineById = new Map<string, number>();

  text.split(/\r?\n/).forEach((line, index) => {
    if (line.trim() === "") return;
    const n = index + 1;

    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      issues.push(`line ${n}: not JSON`);
      return;
    }

    const row = edgeCaseSchema.safeParse(parsed);
    if (!row.success) {
      for (const issue of row.error.issues) {
        issues.push(`line ${n}: ${issue.path.join(".") || "row"}: ${issue.message}`);
      }
      return;
    }

    const edge = row.data;
    const earlier = firstLineById.get(edge.id);
    if (earlier !== undefined) {
      issues.push(`line ${n} (${edge.id}): duplicate id (first at line ${earlier})`);
      return;
    }
    firstLineById.set(edge.id, n);

    if (!approved.has(edge.category)) {
      issues.push(
        `line ${n} (${edge.id}): category "${edge.category}" is not approved (approved: ${[...approved].join(", ") || "none"})`,
      );
      return;
    }

    if (edge.draft && !options.allowDrafts) {
      issues.push(`line ${n} (${edge.id}): draft case refused; the expert has not confirmed it yet`);
      return;
    }

    rows.push(edge);
  });

  if (rows.length === 0 && issues.length === 0) issues.push("the set is empty");
  if (issues.length > 0) throw new EdgeCaseSetError(issues);
  return rows;
}

export const EDGE_CASES_PATH = new URL("../../evals/edge-cases.jsonl", import.meta.url);

/** Read and check the set from a file (the examples by default). */
export function loadEdgeCases(options: LoadEdgeCasesOptions, path: URL | string = EDGE_CASES_PATH): EdgeCase[] {
  return parseEdgeCases(readFileSync(path, "utf8"), options);
}

/** The count check the founder's real set uses; empty when it has enough cases. */
export function checkEdgeCaseCount(cases: readonly EdgeCase[], minimum = EDGE_CASE_MINIMUM): string[] {
  return cases.length < minimum ? [`the set has ${cases.length} cases; at least ${minimum} real cases are required`] : [];
}

/** Answers one case: the worker's or a model's answer, as text. */
export type EdgeCaseAnswerer = (edgeCase: EdgeCase) => string | Promise<string>;

export type EdgeCaseResult = {
  id: string;
  description: string;
  passed: boolean;
  expected: string;
  got: string;
  /** Set when the answerer threw instead of answering. */
  error?: string;
};

export type EdgeCaseReport = {
  total: number;
  passed: number;
  failed: number;
  results: EdgeCaseResult[];
};

const normalize = (answer: string): string => answer.trim().replace(/\s+/g, " ");

/**
 * Run every case and report pass or fail by id. Spaces at the ends and runs of
 * spaces do not matter; the words and the numbers do. An answerer that throws
 * fails its case and the error is kept, never swallowed.
 */
export async function runEdgeCases(cases: readonly EdgeCase[], answer: EdgeCaseAnswerer): Promise<EdgeCaseReport> {
  const results: EdgeCaseResult[] = [];

  for (const edge of cases) {
    try {
      const got = await answer(edge);
      results.push({
        id: edge.id,
        description: edge.description,
        expected: edge.expected,
        got,
        passed: normalize(got) === normalize(edge.expected),
      });
    } catch (error) {
      results.push({
        id: edge.id,
        description: edge.description,
        expected: edge.expected,
        got: "",
        passed: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  const passed = results.filter((result) => result.passed).length;
  return { total: results.length, passed, failed: results.length - passed, results };
}

/** The report in a few lines, with every failure named and explained. */
export function formatEdgeCaseReport(report: EdgeCaseReport): string {
  const lines = [`Edge cases: ${report.passed} of ${report.total} passed.`];
  for (const result of report.results.filter((row) => !row.passed)) {
    const got = result.error ? `error: ${result.error}` : `got "${result.got}"`;
    lines.push(`- ${result.id} "${result.description}": expected "${result.expected}", ${got}`);
  }
  return lines.join("\n");
}
