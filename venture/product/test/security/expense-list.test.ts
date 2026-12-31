// Why: somebody with the owner's phone can record small expenses. The founder chose that the owner reads them once a week.
import { createScheduledController } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { openDoor } from "../../src/doors.ts";
import { onSchedule } from "../../src/events.ts";
import { tellOwners } from "../../src/expense-list.ts";
import { keepReceipt } from "../../src/receipts.ts";
import { demoShop, rows, seed } from "../seed.ts";

const DAY = 86_400_000;
/** The first Monday after now: what is recorded in this test belongs to the week before it. */
const monday = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + (((8 - now.getUTCDay()) % 7) || 7) * DAY);
};
const day = (d: Date) => d.toISOString().slice(0, 10);

async function record(companyId: string, n: number, amount: string, paidFrom: "cash" | "bank") {
  const receiptId = await keepReceipt(env, companyId, "c1", { mimeType: "image/jpeg", bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, n, 2, 3, 4, 5, 6, 7, 8, 9]) });
  const caller = { companyId, memberId: "olive", via: "agent" as const };
  const out = await openDoor(env).propose(caller, "record_expense", { receiptId, supplier: `Metro ${n}`, date: "2026-11-25", money: { amount, currency: "USD" }, what: "cleaning cloths", paidFrom }, `k${n}`, { conversationId: "c1" });
  if (!("proposalId" in out)) throw new Error(JSON.stringify(out));
  if (out.status === "PENDING") {
    const [p] = await rows<{ payload_hash: string }>(companyId, `SELECT payload_hash FROM proposals WHERE proposal_id = '${out.proposalId}'`);
    await openDoor(env).decide({ companyId, memberId: "rae", via: "direct" }, out.proposalId, "approve", p!.payload_hash);
  }
  expect(await openDoor(env).execute(caller, out.proposalId)).toMatchObject({ status: "COMMITTED" });
}
const told = (companyId: string) => rows<{ to_member: string; body: string }>(companyId, "SELECT to_member, body FROM outbox WHERE kind = 'expenses'");

describe("the week's expenses, for the owner", () => {
  it("one message to each owner, with every expense, the cash total and how to cut off a phone. Sent twice, it is one", async () => {
    const { companyId } = await seed(demoShop("native-neon"));
    const other = (await seed(demoShop("native-neon"))).companyId;
    await record(companyId, 1, "12.50", "cash");
    await record(companyId, 2, "7.25", "cash");
    await record(companyId, 3, "5.00", "bank");
    await record(other, 4, "9.99", "cash");
    await tellOwners(env, companyId, day(monday()));
    await tellOwners(env, companyId, day(monday()));
    const letters = await told(companyId);
    expect(letters.map((l) => l.to_member)).toEqual(["olive"]);
    expect(letters[0]!.body).toMatch(/3 expenses/);
    expect(letters[0]!.body).toMatch(/From cash: 19\.75 USD/);
    for (const words of ["Metro 1", "Metro 2", "Metro 3", "unlink"]) expect(letters[0]!.body).toContain(words);
    expect(letters[0]!.body).not.toContain("Metro 4");
    expect(await told(other)).toEqual([]);
  });

  it("a week without any sends nothing, and neither does the week after", async () => {
    const { companyId } = await seed(demoShop("native-neon"));
    await tellOwners(env, companyId, day(monday()));
    await record(companyId, 5, "3.00", "cash");
    await tellOwners(env, companyId, day(new Date(monday().getTime() + 7 * DAY)));
    expect(await told(companyId)).toEqual([]);
  });

  it("goes out on Mondays only", async () => {
    const queued: { kind: string }[] = [];
    const watched = { ...env, EVENTS: { send: async (w: { kind: string }) => void queued.push(w), sendBatch: async (all: Iterable<{ body: { kind: string } }>) => void queued.push(...[...all].map((m) => m.body)) } } as unknown as Env;
    await seed(demoShop("native-neon"));
    const on = (at: string) => createScheduledController({ scheduledTime: Date.parse(at), cron: "0 6 * * *" });
    for (const [at, some] of [["2026-12-08T06:00:00Z", false], ["2026-12-07T06:00:00Z", true]] as const) {
      queued.length = 0;
      await onSchedule(watched, on(at).cron, new Date(on(at).scheduledTime));
      expect(queued.some((w) => w.kind === "expense_list")).toBe(some);
    }
  });
});
