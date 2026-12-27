// The connector eval set: rows of realistic requests with the expected tool,
// arguments, screen and confirmation. This module only validates the set - it
// never calls a model. The runner is evals/connector/promptfooconfig.yaml.
//
// The set is a DRAFT the founder owns (see evals/connector.md). The checks here
// are the ones a machine can make: counts, unique requests, known tools, a
// screen only for a tool that has one, and arguments that belong to the tool.

import { readFileSync } from "node:fs";
import { z } from "zod";
import { TOOLS, type ToolDefinition } from "../tools/registry.js";

export const CONNECTOR_MINIMUM_ROWS = 40;
export const CONNECTOR_MINIMUM_NO_TOOL = 5;
export const CONNECTOR_MINIMUM_APPROVAL = 3;

/** One eval row. `tool: null` means no tool should be used. */
export const connectorCaseSchema = z
  .object({
    request: z.string().min(1),
    tool: z.string().min(1).nullable(),
    /** Only the arguments worth asserting; the runner matches them as a subset. */
    args: z.record(z.string(), z.unknown()).optional(),
    /** Whether an MCP App screen should open for this request. */
    screen: z.boolean(),
    /** Whether the tool must ask for the sealed confirmation before acting. */
    confirmation: z.boolean(),
    /** Why this row exists, for the founder reading it. */
    note: z.string(),
  })
  .strict();

export type ConnectorCase = z.infer<typeof connectorCaseSchema>;

export class ConnectorSetError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(`The connector eval set is invalid:\n- ${issues.join("\n- ")}`);
    this.name = "ConnectorSetError";
    this.issues = issues;
  }
}

/** Parse JSONL. Every non-blank line must be one row; a failure names its line. */
export function parseConnectorJsonl(text: string): ConnectorCase[] {
  const rows: ConnectorCase[] = [];
  const issues: string[] = [];
  text.split(/\r?\n/).forEach((line, index) => {
    if (line.trim() === "") return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      issues.push(`line ${index + 1}: not JSON`);
      return;
    }
    const row = connectorCaseSchema.safeParse(parsed);
    if (!row.success) {
      for (const issue of row.error.issues) issues.push(`line ${index + 1}: ${issue.path.join(".") || "row"}: ${issue.message}`);
      return;
    }
    rows.push(row.data);
  });
  if (rows.length === 0 && issues.length === 0) issues.push("the set is empty");
  if (issues.length > 0) throw new ConnectorSetError(issues);
  return rows;
}

function argumentNames(tool: ToolDefinition): string[] {
  const schema = z.toJSONSchema(tool.input) as { properties?: Record<string, unknown> };
  return Object.keys(schema.properties ?? {});
}

/**
 * Every rule of the set. Returns one line per problem, empty when the set is good.
 * Pass `tools` to test the checker itself; the product always uses TOOLS.
 */
export function checkConnectorSet(rows: ConnectorCase[], tools: readonly ToolDefinition[] = TOOLS): string[] {
  const issues: string[] = [];
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  const firstRequest = new Map<string, number>();

  rows.forEach((row, index) => {
    const n = index + 1;
    const earlier = firstRequest.get(row.request);
    if (earlier !== undefined) issues.push(`row ${n}: duplicate request (first at row ${earlier})`);
    else firstRequest.set(row.request, n);

    if (row.tool === null) {
      if (row.args) issues.push(`row ${n}: no tool is expected, so no arguments either`);
      if (row.screen) issues.push(`row ${n}: no tool is expected, so no screen either`);
      if (row.confirmation) issues.push(`row ${n}: no tool is expected, so no confirmation either`);
      return;
    }

    const tool = byName.get(row.tool);
    if (!tool) {
      issues.push(`row ${n}: unknown tool "${row.tool}" (not in src/tools/registry.ts)`);
      return;
    }
    if (tool.hiddenFromModel) issues.push(`row ${n}: "${tool.name}" is screen-only and hidden from the model; the model cannot choose it`);
    if (row.screen && !tool.screen) issues.push(`row ${n}: "${tool.name}" has no screen`);
    if (row.confirmation && !tool.annotations.destructiveHint) issues.push(`row ${n}: "${tool.name}" is not destructive, so it cannot ask for a confirmation`);
    if (row.args) {
      const known = argumentNames(tool);
      for (const key of Object.keys(row.args)) {
        if (!known.includes(key)) issues.push(`row ${n}: "${key}" is not an argument of ${tool.name} (its arguments: ${known.join(", ") || "none"})`);
      }
    }
  });

  if (rows.length < CONNECTOR_MINIMUM_ROWS) issues.push(`the set has ${rows.length} rows; at least ${CONNECTOR_MINIMUM_ROWS} are required`);
  const noTool = rows.filter((row) => row.tool === null).length;
  if (noTool < CONNECTOR_MINIMUM_NO_TOOL) issues.push(`the set has ${noTool} no-tool rows; at least ${CONNECTOR_MINIMUM_NO_TOOL} are required`);
  const approval = rows.filter((row) => row.confirmation).length;
  if (approval < CONNECTOR_MINIMUM_APPROVAL) issues.push(`the set has ${approval} approval rows; at least ${CONNECTOR_MINIMUM_APPROVAL} are required`);

  return issues;
}

/** Parse and check in one call; throws ConnectorSetError with every issue. */
export function validateConnectorSet(text: string, tools: readonly ToolDefinition[] = TOOLS): ConnectorCase[] {
  const rows = parseConnectorJsonl(text);
  const issues = checkConnectorSet(rows, tools);
  if (issues.length > 0) throw new ConnectorSetError(issues);
  return rows;
}

export const CONNECTOR_SET_PATH = new URL("../../evals/connector.jsonl", import.meta.url);

export function loadConnectorSet(path: URL | string = CONNECTOR_SET_PATH, tools: readonly ToolDefinition[] = TOOLS): ConnectorCase[] {
  return validateConnectorSet(readFileSync(path, "utf8"), tools);
}

/** For a report or a doc: the counts the founder cares about. */
export function summarizeConnectorSet(rows: ConnectorCase[]): { rows: number; noTool: number; approval: number; screen: number; tools: string[] } {
  return {
    rows: rows.length,
    noTool: rows.filter((row) => row.tool === null).length,
    approval: rows.filter((row) => row.confirmation).length,
    screen: rows.filter((row) => row.screen).length,
    tools: [...new Set(rows.flatMap((row) => (row.tool ? [row.tool] : [])))].sort(),
  };
}
