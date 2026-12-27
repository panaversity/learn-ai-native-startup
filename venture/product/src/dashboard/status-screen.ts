// Step 38: the status screen, rebuilt from the same approved parts.
// The close's state, what is open, and its record count - no new markup, no new data.

import type { Caller } from "../core/context.js";
import { buildDashboard, dashboardTextAnswer, type DashboardDeps } from "./service.js";
import type { DashboardPayload } from "./types.js";

/** The layout the status screen uses: all approved parts and queries. */
export const STATUS_SCREEN_LAYOUT = [
  { part: "status_board", query: "close_status" },
  { part: "list", query: "open_questions" },
  { part: "total", query: "close_status" },
] as const;

/**
 * Builds the status screen for the signed-in person: the same parts the generated
 * dashboard uses, the same server-fetched data, and a complete text answer.
 */
export async function buildStatusScreen(
  caller: Caller,
  period: string,
  deps: DashboardDeps,
): Promise<{ text: string; payload: DashboardPayload }> {
  const payload = await buildDashboard(caller, STATUS_SCREEN_LAYOUT, period, deps);
  return { text: dashboardTextAnswer(payload), payload };
}
