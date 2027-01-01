// Why: which system holds a shop's books is one setting. No tool changes with it.
import { ENDED } from "../closing/case-file.ts";
import type { Query } from "../db.ts";

export const SYSTEMS = ["native-neon", "quickbooks-online"] as const;
export async function moveBooks(q: Query, companyId: string, to: string): Promise<void> {
  if (!(SYSTEMS as readonly string[]).includes(to)) throw new Error(`Choose one of: ${SYSTEMS.join(", ")}`);
  const [shop] = await q<{ connected: boolean; busy: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM connections WHERE company_id = $1 AND kind = 'quickbooks') AS connected,
       EXISTS (SELECT 1 FROM proposals WHERE company_id = $1 AND status IN ('PENDING', 'APPROVED', 'EXECUTING', 'OUTCOME_UNKNOWN'))
       OR EXISTS (SELECT 1 FROM matters WHERE company_id = $1 AND status <> 'closed' AND NOT status = ANY($2)) AS busy FROM companies WHERE company_id = $1 FOR UPDATE`, [companyId, ENDED]);
  if (!shop) throw new Error("There is no such shop");
  if (to === "quickbooks-online" && !shop.connected) throw new Error("An owner must connect QuickBooks first, on the page for keys");
  // An approval was given for one set of books. It must never be posted into another.
  if (shop.busy) throw new Error("Something waits for an approval, or a close is under way. Finish it first");
  await q("UPDATE companies SET adapter = $2 WHERE company_id = $1", [companyId, to]);
}
