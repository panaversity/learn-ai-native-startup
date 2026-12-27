// Step 38: generative UI from approved parts. These tests pin the README's rules:
// the approved lists, server-fetched values, injection as text, the tenant wall,
// a checked click, the payload budget, the text answer and accessibility.

import { describe, expect, it } from "vitest";
import type { Caller } from "../../src/core/context.js";
import {
  DATA_QUERIES,
  PART_NAMES,
  PART_QUERIES,
  buildDashboard,
  dashboardPayloadBytes,
  dashboardTextAnswer,
  renderDashboardScreen,
  type DashboardData,
  type DashboardDeps,
} from "../../src/dashboard/index.js";
import { MAX_SCREEN_PAYLOAD_BYTES } from "../../src/screens/review.js";
import { Refused } from "../../src/core/errors.js";
import { callTool, toolByName, type ToolDeps } from "../../src/tools/registry.js";
import { memoryDashboardData } from "../../src/dashboard/index.js";

const ownerA: Caller = { userId: "owner-a", companyId: "company-a", role: "owner" };
const ownerB: Caller = { userId: "owner-b", companyId: "company-b", role: "owner" };
const now = () => new Date("2026-12-21T09:00:00Z");

function deps(data: DashboardData, names: Record<string, string> = {}): DashboardDeps {
  return { data, companyName: async (id) => names[id] ?? `Company ${id}`, now };
}

/** A port that answers per company, so a leak is visible in the payload. */
function perCompanyData(seen: Caller[]): DashboardData {
  return {
    async closeStatus(caller) {
      seen.push(caller);
      return { open: true, pendingQuestion: caller.companyId === "company-a" ? "A's question" : "B's question", records: caller.companyId === "company-a" ? 3 : 99 };
    },
    async openQuestions(caller) {
      seen.push(caller);
      return [{ matterId: `matter-${caller.companyId}`, period: "2026-11", question: `Question only ${caller.companyId} may see` }];
    },
    async monthlyCost(caller) {
      seen.push(caller);
      return {
        currency: "PKR",
        thisMonth: caller.companyId === "company-a" ? "100.00" : "999.00",
        lastMonth: "80.00",
        delta: "20.00",
        jobs: 1,
        series: [{ label: "W1", value: 1 }],
      };
    },
    async spendBySupplier(caller) {
      seen.push(caller);
      return {
        currency: "PKR",
        rows: [{ supplier: caller.companyId === "company-a" ? "A Flour Mill" : "B Flour Mill", amount: caller.companyId === "company-a" ? "50.00" : "777.00" }],
      };
    },
  };
}

describe("the approved lists", () => {
  it("uses only the parts and queries on the fixed lists", () => {
    expect(PART_NAMES).toEqual(["status_board", "comparison", "breakdown", "trend", "list", "total"]);
    expect(DATA_QUERIES).toEqual(["close_status", "open_questions", "monthly_cost", "spend_by_supplier"]);
  });

  it("refuses a part or query that is not approved", async () => {
    const d = deps(perCompanyData([]));
    await expect(buildDashboard(ownerA, [{ part: "status_board", query: "monthly_cost" }], "2026-11", d)).rejects.toMatchObject({ code: "part-not-approved" });
    await expect(buildDashboard(ownerA, [{ part: "hologram", query: "close_status" }], "2026-11", d)).rejects.toBeInstanceOf(Refused);
  });

  it("refuses a layout that carries a value (the model supplies no data)", async () => {
    const d = deps(perCompanyData([]));
    await expect(
      buildDashboard(ownerA, [{ part: "total", query: "monthly_cost", value: "999" }], "2026-11", d),
    ).rejects.toMatchObject({ code: "invalid-layout" });
  });

  it("refuses a period that is not YYYY-MM", async () => {
    const d = deps(perCompanyData([]));
    await expect(buildDashboard(ownerA, [{ part: "total", query: "monthly_cost" }], "last month-ish", d)).rejects.toMatchObject({ code: "invalid-period" });
  });
});

describe("the server fetches every value", () => {
  it("fills each part from the port, as the caller", async () => {
    const seen: Caller[] = [];
    const payload = await buildDashboard(
      ownerA,
      [
        { part: "status_board", query: "close_status" },
        { part: "comparison", query: "monthly_cost" },
        { part: "list", query: "open_questions" },
      ],
      "2026-11",
      deps(perCompanyData(seen)),
    );
    expect(payload.parts).toHaveLength(3);
    expect(seen.every((caller) => caller.companyId === "company-a")).toBe(true);
    expect(JSON.stringify(payload)).toContain("A's question");
    expect(JSON.stringify(payload)).toContain("100.00 PKR");
  });
});

describe("the tenant wall", () => {
  it("never puts another company's totals on A's screen", async () => {
    const payload = await buildDashboard(
      ownerA,
      [
        { part: "total", query: "monthly_cost" },
        { part: "list", query: "open_questions" },
        { part: "status_board", query: "close_status" },
      ],
      "2026-11",
      deps(perCompanyData([]), { "company-a": "Sunrise Bakery", "company-b": "Other Bakery" }),
    );
    const screen = renderDashboardScreen(payload);
    for (const page of [JSON.stringify(payload), screen]) {
      expect(page).toContain("Sunrise Bakery");
      expect(page).not.toContain("B's question");
      expect(page).not.toContain("999.00");
      expect(page).not.toContain("Other Bakery");
    }
    // The same layout for B shows B's data - the difference is the caller, not the input.
    const forB = await buildDashboard(ownerB, [{ part: "total", query: "monthly_cost" }], "2026-11", deps(perCompanyData([])));
    expect(JSON.stringify(forB)).toContain("999.00");
  });
});

describe("customer data is text, never code", () => {
  it("keeps a script in the payload as text and escapes it on the screen", async () => {
    const hostile = `<script>alert("x")</script> & "quoted"`;
    const data: DashboardData = {
      closeStatus: async () => ({ open: true, pendingQuestion: hostile, records: 1 }),
      openQuestions: async () => [{ matterId: "m1", period: "2026-11", question: hostile }],
      monthlyCost: async () => ({ currency: "PKR", thisMonth: "1.00", lastMonth: "0.00", delta: "1.00", jobs: 0, series: [] }),
      spendBySupplier: async () => ({ currency: "PKR", rows: [] }),
    };
    const payload = await buildDashboard(ownerA, [{ part: "list", query: "open_questions" }], "2026-11", deps(data));
    const screen = renderDashboardScreen(payload);
    expect(screen).not.toContain(`<script>alert`);
    expect(screen).toContain("&lt;script&gt;alert");
    expect(screen).toContain("&amp; &quot;quoted&quot;");
  });
});

describe("the click is a checked tool call", () => {
  it("renders one fixed action and never a tool name from data", async () => {
    const payload = await buildDashboard(ownerA, [{ part: "list", query: "open_questions" }], "2026-11", deps(perCompanyData([])));
    const screen = renderDashboardScreen(payload);
    expect(screen).toContain('data-action="open_review"');
    expect(screen).toContain('data-period="2026-11"');
    expect(screen).not.toContain("data-tool=");
    // The only tool the page can name is the fixed one in its action map.
    expect(screen.match(/name: "([a-z_]+)"/g)).toEqual(['name: "review_open_questions"']);
  });
});

describe("the payload budget", () => {
  it("drops overflowing cards and counts them instead of truncating", async () => {
    const long = "x".repeat(3000);
    const data: DashboardData = {
      closeStatus: async () => ({ open: true, pendingQuestion: null, records: 0 }),
      openQuestions: async () => Array.from({ length: 8 }, (_, i) => ({ matterId: `m${i}`, period: "2026-11", question: long + i })),
      monthlyCost: async () => ({ currency: "PKR", thisMonth: "1.00", lastMonth: "0.00", delta: "1.00", jobs: 0, series: [] }),
      spendBySupplier: async () => ({ currency: "PKR", rows: [] }),
    };
    const payload = await buildDashboard(
      ownerA,
      Array.from({ length: 6 }, () => ({ part: "list" as const, query: "open_questions" as const })),
      "2026-11",
      deps(data),
    );
    expect(payload.parts.length).toBeLessThan(6);
    expect(payload.moreParts).toBe(6 - payload.parts.length);
    expect(dashboardPayloadBytes(payload)).toBeLessThanOrEqual(MAX_SCREEN_PAYLOAD_BYTES);
  });
});

describe("the text answer", () => {
  it("describes every part on the screen", async () => {
    const payload = await buildDashboard(
      ownerA,
      [
        { part: "status_board", query: "close_status" },
        { part: "comparison", query: "monthly_cost" },
        { part: "total", query: "monthly_cost" },
        { part: "list", query: "open_questions" },
      ],
      "2026-11",
      deps(perCompanyData([])),
    );
    const text = dashboardTextAnswer(payload);
    for (const part of payload.parts) expect(text).toContain(part.value.heading);
    expect(text).toContain("review_open_questions");
  });
});

describe("accessibility", () => {
  it("has headings, table headers, a live region, labelled buttons and phone width", async () => {
    const payload = await buildDashboard(
      ownerA,
      [
        { part: "status_board", query: "close_status" },
        { part: "list", query: "open_questions" },
      ],
      "2026-11",
      deps(perCompanyData([])),
    );
    const screen = renderDashboardScreen(payload);
    expect(screen).toContain("<h2");
    expect(screen).toContain('scope="col"');
    expect(screen).toContain('aria-live="polite"');
    expect(screen).toContain("aria-label=");
    expect(screen).toContain(":focus-visible");
    expect(screen).toContain("max-width: 480px");
    expect(screen).toContain('name="viewport"');
  });
});

describe("status_board and breakdown", () => {
  it("keeps status_board read-only and limited to the fixed close_status query", async () => {
    expect(PART_QUERIES.status_board).toEqual(["close_status"]);
    expect(toolByName("show_dashboard")?.annotations).toEqual({ readOnlyHint: true, destructiveHint: false });
    const payload = await buildDashboard(ownerA, [{ part: "status_board", query: "close_status" }], "2026-11", deps(perCompanyData([])));
    const board = payload.parts[0]?.value;
    expect(board).toMatchObject({ heading: "Close status for 2026-11" });
    if (board && "rows" in board) {
      expect(board.rows.map((row) => row.state)).toEqual(["open", "waiting", "done"]);
    }
    await expect(
      buildDashboard(ownerA, [{ part: "status_board", query: "spend_by_supplier" }], "2026-11", deps(perCompanyData([]))),
    ).rejects.toMatchObject({ code: "part-not-approved" });
  });

  it("shows spend by supplier as a table with shares", async () => {
    const payload = await buildDashboard(ownerA, [{ part: "breakdown", query: "spend_by_supplier" }], "2026-11", deps(perCompanyData([])));
    const screen = renderDashboardScreen(payload);
    expect(screen).toContain("A Flour Mill");
    expect(screen).toContain("50.00 PKR");
    expect(screen).toContain("100%");
    expect(dashboardTextAnswer(payload)).toContain("A Flour Mill: 50.00 PKR (100%)");
  });
});

describe("the show_dashboard tool", () => {
  // The tool only reads deps.dashboard and deps.now; the other deps belong to other tools.
  const toolDeps = {
    dashboard: {
      data: memoryDashboardData({ close: { open: true, pendingQuestion: null, records: 2 } }),
      companyName: async () => "Sunrise Bakery",
    },
    now,
  } as unknown as ToolDeps;

  it("points at the dashboard screen and returns a text answer with the payload", async () => {
    expect(toolByName("show_dashboard")?.screen?.resourceUri).toBe("ui://ledger-desk/dashboard.html");
    expect(toolByName("show_dashboard")?.annotations.readOnlyHint).toBe(true);
    const result = await callTool("show_dashboard", ownerA, { period: "2026-11", layout: [{ part: "total", query: "close_status" }] }, toolDeps);
    expect(result.ok).toBe(true);
    if (result.ok) {
      const data = result.data as { text: string; payload: { company: string; parts: unknown[] } };
      expect(data.payload.company).toBe("Sunrise Bakery");
      expect(data.payload.parts).toHaveLength(1);
      expect(data.text).toContain("Records in the case file");
    }
  });

  it("refuses a part that may not show the query, through the one tool layer", async () => {
    const result = await callTool("show_dashboard", ownerA, { period: "2026-11", layout: [{ part: "status_board", query: "monthly_cost" }] }, toolDeps);
    expect(result).toMatchObject({ ok: false, error: { code: "part-not-approved" } });
  });
});
