// Why: a reset empties a whole shop, so it must be impossible to point it at a real one.
import { env } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vitest";
import { conversationName } from "../../src/conversations.ts";
import { database } from "../../src/db.ts";
import { TABLES } from "../../src/deletion/records.ts";
import { startClose } from "../../src/closing/start.ts";
import { coordinator } from "../../src/coordinator.ts";
import { madeUpMonth, resetSandbox } from "../../src/sandbox.ts";
import { eventually } from "../people.ts";
import { resetPlan } from "../script.ts";
import { appDb, demoShop, rows, seed } from "../seed.ts";

const BOX = env.SANDBOX_COMPANY;
const owner = (id: string, sql: string) => database(env.OWNER_URL).tx(id, (q) => q(sql));
const snapshot = async (id: string) => JSON.stringify(await Promise.all(TABLES.map((t) => owner(id, `SELECT x::text FROM ${t} x WHERE company_id = '${id}' ORDER BY 1`))));
afterEach(() => vi.restoreAllMocks());

describe("the sandbox", () => {
  it("is as new in the morning, and its month closes", async () => {
    await seed(demoShop("native-neon", { companyId: BOX }));
    await owner(BOX, "UPDATE companies SET sandbox = true");
    resetPlan([{ text: "Noted." }]);
    const chat = env.CLOSEBOOK_WORKER.getByName(conversationName(BOX, "chat"));
    await chat.receive("olive", { id: "m1", text: "canary-lemonade" });
    await chat.result("m1");
    await env.RECEIPTS.put(`company/${BOX}/receipts/x`, "x");
    await startClose(env, { companyId: BOX, memberId: "olive", via: "direct" }, "2026-11");
    await eventually(() => rows(BOX, "SELECT 1 FROM questions"), (r) => r.length === 2);

    const [neighbour, now] = [(await seed(demoShop())).companyId, new Date("2027-01-15T06:00:00Z")];
    const before = await snapshot(neighbour);
    expect(await resetSandbox(env, now)).toBe(true);
    expect(await resetSandbox(env, now)).toBe(true); // again does no harm
    expect(await snapshot(neighbour)).toBe(before);
    expect(await snapshot(BOX)).not.toContain("canary-lemonade");
    expect((await env.RECEIPTS.list({ prefix: `company/${BOX}/` })).objects).toEqual([]);
    expect(await env.CLOSEBOOK_WORKER.getByName(conversationName(BOX, "chat")).holdsAnything()).toBe(false);
    expect(await rows(BOX, "SELECT member_id FROM members WHERE active ORDER BY 1")).toHaveLength(3);
    expect(await coordinator(env).paused(BOX)).toBe(false);

    const { period } = madeUpMonth(now);
    expect(period).toBe("2026-12");
    expect(await startClose(env, { companyId: BOX, memberId: "olive", via: "direct" }, period)).toMatchObject({ started: true });
    const asked = await eventually(() => rows<{ question: string }>(BOX, "SELECT question FROM questions"), (r) => r.length > 1);
    expect(JSON.stringify(asked)).toContain("HARDWARE");
  });

  it("each table is emptied by the reset, or kept on purpose", async () => {
    const [f] = await owner("", "SELECT prosrc FROM pg_proc WHERE proname = 'reset_sandbox'");
    const left = TABLES.filter((t) => !new RegExp(`'${t}'`).test(String(f!.prosrc)));
    expect(left.toSorted()).toEqual(["access_log", "access_reviews", "api_keys", "app_rights", "charges", "close_schedule", "companies", "company_ids", "company_skills", "connect_rules", "connections", "known_names", "left_shops", "members", "subscriptions", "tickets", "webhooks", "whatsapp_links", "workers"]);
  });

  it("the made-up month adds up", () => {
    const m = madeUpMonth(new Date("2026-12-25T00:00:00Z"));
    const cents = (x: string) => Math.round(Number(x) * 100);
    expect(cents(m.statements[0]!.opening) + m.lines.reduce((n, l) => n + (l.direction === "in" ? 1 : -1) * cents(l.amount), 0)).toBe(cents(m.statements[0]!.closing));
    for (const d of [...m.lines.map((l) => l.date), ...m.documents.map((x) => x.expected)]) expect(Number.isNaN(Date.parse(d))).toBe(false);
  });

  it("refuses a real shop, in the code and in the database, and touches nothing", async () => {
    const { companyId } = await seed(demoShop());
    const before = await snapshot(companyId);
    const stop = vi.spyOn(coordinator(env), "stop");
    await expect(resetSandbox({ ...env, SANDBOX_COMPANY: companyId } as unknown as Env)).rejects.toThrow("isn't marked as a sandbox");
    await expect(appDb().tx(companyId, (q) => q("SELECT reset_sandbox('{}')"))).rejects.toThrow("This is no sandbox");
    await expect(appDb().tx("", (q) => q("SELECT reset_sandbox('{}')"))).rejects.toThrow("This is no sandbox");
    await expect(appDb().tx(companyId, (q) => q("UPDATE companies SET sandbox = true"))).rejects.toThrow(/permission denied/);
    await owner(companyId, "UPDATE companies SET counted = true");
    await expect(owner(companyId, "UPDATE companies SET sandbox = true")).rejects.toThrow(/never_both/);
    expect(stop).not.toHaveBeenCalled();
    await owner(companyId, "UPDATE companies SET counted = false");
    expect(await snapshot(companyId)).toBe(before);
    expect(await resetSandbox({ ...env, SANDBOX_COMPANY: "" } as unknown as Env)).toBe(false);
  });
});
