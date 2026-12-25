// Why: a buyer's people try the product with made-up data, and each morning it is as it was. The database refuses to
// empty a shop that isn't marked as a sandbox, whatever this code or a setting says.
import { z } from "zod";
import { coordinator } from "./coordinator.ts";
import { database } from "./db.ts";
import { eraseParts, type Plan } from "./deletion/stores.ts";

/** A small bakery's last month, all made up. Three lines match, one is a bill nobody paid, and two need the owner. */
export function madeUpMonth(now: Date) {
  const last = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const period = last.toISOString().slice(0, 7);
  const next = now.toISOString().slice(0, 7);
  const line = (n: number, day: string, direction: "in" | "out", amount: string, reference: string) => ({ id: `made-up-${period}-${n}`, period, date: `${period}-${day}`, direction, amount, reference });
  return {
    period,
    accounts: [["bank", "Bank", "bank"], ["cash", "Cash", "cash"], ["owner", "Owner's money", "owner"], ["in-transit", "Paid, not yet on the bank statement", "other"], ["unsorted", "Not sorted yet", "other"],
      ["sales", "Sales", "income"], ["flour", "Flour and ingredients", "expense"], ["power", "Electricity", "expense"], ["fees", "Bank fees", "expense"]].map(([code, name, kind]) => ({ code, name, kind })),
    statements: [{ period, opening: "2000.00", closing: "5322.20" }],
    documents: [
      { number: "INV-104", kind: "invoice", amount: "300.00", expected: `${period}-08`, account: "sales" }, { number: "B-311", kind: "bill", amount: "412.50", expected: `${period}-06`, account: "flour" },
      { number: "E-77", kind: "bill", amount: "96.20", expected: `${period}-15`, account: "power" }, { number: "B-318", kind: "bill", amount: "75.00", expected: `${next}-10`, account: "flour" },
    ],
    lines: [
      line(1, "03", "in", "1840.00", "CARD SALES WEEK 1"), line(2, "05", "out", "412.50", "RIVER MILL B-311"), line(3, "10", "in", "300.00", "INV-104 CAFE ON THE HILL"), line(4, "14", "out", "96.20", "CITY ELECTRIC E-77"),
      line(5, "17", "in", "1715.40", "CARD SALES WEEK 3"), line(6, "20", "out", "18.50", "CARD 4411 HARDWARE"), line(7, "27", "out", "6.00", "BANK FEE"),
    ],
  };
}

const Id = z.string().regex(/^[a-z0-9-]{1,40}$/i);

/** Every night, for the shop named in SANDBOX_COMPANY. Safe to run again after it broke off. */
export async function resetSandbox(env: Env, now = new Date()): Promise<boolean> {
  const id = Id.safeParse(env.SANDBOX_COMPANY);
  if (!id.success) return false;
  const [companyId, db] = [id.data, database(env.DATABASE_URL)];
  const plan = await db.tx(companyId, async (q): Promise<Plan | null> => {
    if (!(await q("SELECT 1 FROM companies WHERE sandbox")).length) return null; // before anything is stopped or erased
    const ids = async (sql: string) => (await q<{ id: string }>(sql)).map((r) => r.id);
    return { conversations: await ids("SELECT DISTINCT conversation_id AS id FROM assignments"), members: await ids("SELECT member_id AS id FROM members"), jobs: await ids("SELECT job_id AS id FROM jobs"), files: [] };
  });
  if (!plan) throw new Error("SANDBOX_COMPANY names a shop that isn't marked as a sandbox. Nothing was touched");
  await coordinator(env).stop(companyId);
  try {
    await eraseParts(env, companyId, true, plan);
    await db.tx(companyId, (q) => q("SELECT reset_sandbox($1)", [JSON.stringify(madeUpMonth(now))]));
  } finally {
    await coordinator(env).resume(companyId);
  }
  return true;
}
