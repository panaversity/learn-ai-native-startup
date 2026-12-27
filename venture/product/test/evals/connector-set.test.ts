// Step 34: the connector eval set is checked by code before any model runs.
// No key, no network: it reads evals/connector.jsonl and the read-only tool registry.

import { describe, expect, it } from "vitest";
import { TOOLS } from "../../src/tools/registry.js";
import {
  CONNECTOR_MINIMUM_APPROVAL,
  CONNECTOR_MINIMUM_NO_TOOL,
  CONNECTOR_MINIMUM_ROWS,
  ConnectorSetError,
  checkConnectorSet,
  loadConnectorSet,
  parseConnectorJsonl,
  summarizeConnectorSet,
  validateConnectorSet,
  type ConnectorCase,
} from "../../src/evals/connector-set.js";

const rows = loadConnectorSet();
const known = new Set(TOOLS.map((tool) => tool.name));

function jsonl(...cases: ConnectorCase[]): string {
  return cases.map((row) => JSON.stringify(row)).join("\n");
}

function row(overrides: Partial<ConnectorCase>): ConnectorCase {
  return { request: "A distinct request", tool: "get_close_status", screen: false, confirmation: false, note: "test row", ...overrides };
}

describe("the connector eval set", () => {
  it(`loads at least ${CONNECTOR_MINIMUM_ROWS} rows and passes every rule`, () => {
    expect(rows.length).toBeGreaterThanOrEqual(CONNECTOR_MINIMUM_ROWS);
    expect(checkConnectorSet(rows)).toEqual([]);
  });

  it("has unique requests", () => {
    const requests = rows.map((item) => item.request);
    expect(new Set(requests).size).toBe(requests.length);
  });

  it("names only tools that exist in the registry", () => {
    for (const item of rows) if (item.tool !== null) expect(known.has(item.tool), item.tool).toBe(true);
  });

  it(`has at least ${CONNECTOR_MINIMUM_NO_TOOL} no-tool rows and ${CONNECTOR_MINIMUM_APPROVAL} approval rows`, () => {
    const summary = summarizeConnectorSet(rows);
    expect(summary.noTool).toBeGreaterThanOrEqual(CONNECTOR_MINIMUM_NO_TOOL);
    expect(summary.approval).toBeGreaterThanOrEqual(CONNECTOR_MINIMUM_APPROVAL);
    expect(summary.screen).toBeGreaterThanOrEqual(1);
  });

  it("expects a screen only for review_open_questions, the one tool that has one", () => {
    const screenRows = rows.filter((item) => item.screen);
    expect(screenRows.length).toBeGreaterThan(0);
    for (const item of screenRows) expect(item.tool).toBe("review_open_questions");
  });

  it("refuses a bad row: an unknown tool", () => {
    expect(() => validateConnectorSet(jsonl(row({ tool: "delete_everything" })))).toThrow(/unknown tool "delete_everything"/);
  });

  it("refuses a bad row: a duplicate request", () => {
    const issues = checkConnectorSet([...rows, rows[0]!]);
    expect(issues.some((issue) => issue.includes("duplicate request"))).toBe(true);
  });

  it("refuses a bad row: a screen for a tool that has none", () => {
    expect(() => validateConnectorSet(jsonl(row({ screen: true })))).toThrow(/"get_close_status" has no screen/);
  });

  it("refuses a bad row: a confirmation from a read-only tool", () => {
    expect(() => validateConnectorSet(jsonl(row({ confirmation: true })))).toThrow(/not destructive/);
  });

  it("refuses a bad row: a no-tool request that still expects arguments", () => {
    expect(() => validateConnectorSet(jsonl(row({ tool: null, args: { period: "2026-11" } })))).toThrow(/no arguments either/);
  });

  it("refuses a bad row: an argument the tool does not take (a company id)", () => {
    const issues = checkConnectorSet([row({ args: { period: "2026-11", companyId: "company-b" } })]);
    expect(issues.some((issue) => issue.includes('"companyId" is not an argument of get_close_status'))).toBe(true);
  });

  it("refuses a bad row: a screen-only tool the model cannot choose", () => {
    const issues = checkConnectorSet([row({ tool: "submit_review" })]);
    expect(issues.some((issue) => issue.includes("hidden from the model"))).toBe(true);
  });

  it("refuses malformed JSONL and names the line", () => {
    expect(() => parseConnectorJsonl('{"request":"ok","tool":null,"screen":false,"confirmation":false,"note":""}\nnot json')).toThrow(/line 2: not JSON/);
  });

  it("throws one error that lists every issue", () => {
    try {
      validateConnectorSet(jsonl(row({ tool: "nope" })));
      expect.unreachable("the set should have been refused");
    } catch (error) {
      expect(error).toBeInstanceOf(ConnectorSetError);
      expect((error as ConnectorSetError).issues.length).toBeGreaterThan(1);
    }
  });
});
