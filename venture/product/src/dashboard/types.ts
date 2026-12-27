// Step 38: generative UI from approved parts. The model chooses a LAYOUT only:
// which approved part, with which data query, in which order. It never supplies a
// value, a company or a permission: the server fetches every value as the
// signed-in person through the dashboard data port.

import { z } from "zod";

/**
 * The approved parts, confirmed by the founder on 21 Dec 2026 (docs/parts.md):
 * the five their ten customer questions need, plus the status board the step 22
 * status screen is rebuilt from.
 */
export const PART_NAMES = ["status_board", "comparison", "breakdown", "trend", "list", "total"] as const;
export type PartName = (typeof PART_NAMES)[number];

/**
 * The fixed list of data queries a part may show. The founder owns it and logs
 * it in the decision log; the model may only name one of these.
 */
export const DATA_QUERIES = ["close_status", "open_questions", "monthly_cost", "spend_by_supplier"] as const;
export type DataQuery = (typeof DATA_QUERIES)[number];

/**
 * Which queries each approved part may show. The server enforces this, so a
 * model asking for a comparison of open questions is refused, not rendered.
 */
export const PART_QUERIES: Record<PartName, readonly DataQuery[]> = {
  status_board: ["close_status"],
  comparison: ["monthly_cost"],
  breakdown: ["spend_by_supplier"],
  trend: ["monthly_cost"],
  list: ["open_questions"],
  total: ["close_status", "monthly_cost"],
};

export const layoutEntrySchema = z.object({ part: z.enum(PART_NAMES), query: z.enum(DATA_QUERIES) }).strict();
export type LayoutEntry = z.infer<typeof layoutEntrySchema>;

/** At most six cards: more is a wall, not a screen. */
export const layoutSchema = z.array(layoutEntrySchema).min(1).max(6);

/** The one period a layout may refer to. It names no company. */
export const periodSchema = z.string().regex(/^\d{4}-\d{2}$/, "Use YYYY-MM, for example 2026-11");

// ---- The server-fetched values, one shape per part. Every string is customer data
// ---- and is rendered as text, never as code.

export type CloseStatus = { open: boolean; pendingQuestion: string | null; records: number };
export type OpenQuestion = { matterId: string; period: string; question: string };
export type MonthlyCost = {
  currency: "PKR" | "USD";
  thisMonth: string;
  lastMonth: string;
  /** Computed by the port with exact money, never from display text. */
  delta: string;
  jobs: number;
  series: Array<{ label: string; value: number }>;
};
/** Supplier totals are summed by the port with exact money, from the caller's own books. */
export type SupplierSpend = { currency: string; rows: Array<{ supplier: string; amount: string }> };

export type StatusBoardValue = {
  heading: string;
  rows: Array<{ label: string; value: string; state: "open" | "waiting" | "done" }>;
};
export type ComparisonValue = {
  heading: string;
  left: { label: string; value: string };
  right: { label: string; value: string };
  delta: string;
};
export type BreakdownValue = {
  heading: string;
  unit: string;
  entries: Array<{ label: string; value: string; share: string }>;
};
export type TrendValue = { heading: string; unit: string; points: Array<{ label: string; value: number }> };
export type ListValue = {
  heading: string;
  items: Array<{ id: string; label: string; detail: string; tool: "review_open_questions"; period: string }>;
};
export type TotalValue = { heading: string; value: string; source: string };

/** A part whose data source does not exist yet: it says so, and shows no number. */
export type UnavailableValue = { heading: string; unavailable: string };

export type PartValue = StatusBoardValue | ComparisonValue | BreakdownValue | TrendValue | ListValue | TotalValue | UnavailableValue;

export type DashboardPart = { part: PartName; query: DataQuery; value: PartValue };

export type DashboardPayload = {
  company: string;
  period: string;
  asOf: string;
  parts: DashboardPart[];
  moreParts: number;
};
