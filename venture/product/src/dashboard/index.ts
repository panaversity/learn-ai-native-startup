// Step 38: the dashboard from approved parts only. The model chooses the layout;
// the server fetches every value as the signed-in person; customer data is text.

export { PART_NAMES, DATA_QUERIES, PART_QUERIES, layoutSchema, layoutEntrySchema, periodSchema } from "./types.js";
export type {
  PartName,
  DataQuery,
  LayoutEntry,
  PartValue,
  DashboardPart,
  DashboardPayload,
  CloseStatus,
  OpenQuestion,
  MonthlyCost,
  SupplierSpend,
} from "./types.js";
export { buildDashboard, dashboardTextAnswer, dashboardPayloadBytes, memoryDashboardData } from "./service.js";
export type { DashboardData, DashboardDeps } from "./service.js";
export { ledgerDashboardData, costFromUsage, spendFromTransactions, usdFromMicro } from "./ledger-data.js";
export type { LedgerDashboardDeps } from "./ledger-data.js";
export { buildStatusScreen, STATUS_SCREEN_LAYOUT } from "./status-screen.js";
export { renderDashboardScreen, DASHBOARD_SCREEN_URI, DASHBOARD_SCREEN_MIME } from "./render.js";
