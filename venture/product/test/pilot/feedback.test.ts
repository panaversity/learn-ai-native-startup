// Why: what people tell us is kept as items we can count, with the job it is about, and without who they are.
import { describe, expect, it } from "vitest";
import { startClose } from "../../src/closing/start.ts";
import { env } from "cloudflare:workers";
import { database } from "../../src/db.ts";
import { withoutContacts } from "../../src/feedback.ts";
import { as, browser } from "../people.ts";
import { demoShop, rows, seed } from "../seed.ts";

const items = (companyId: string) => rows<Record<string, unknown>>(companyId, "SELECT kind, role, correlation_id, body FROM feedback ORDER BY at");

describe("feedback", () => {
  it("is kept with its kind, the person's role and the job's ID", async () => {
    const { companyId } = await seed(demoShop());
    const { correlationId } = await startClose(env, { companyId, memberId: "olive", via: "agent" }, "2026-11");
    const rae = await as(companyId, "rae");
    const page = await (await rae.get("/feedback")).text();
    expect(page).toContain(correlationId);
    expect((await rae.form("/feedback", { kind: "confusion", job: correlationId!, text: "What does in transit mean?" })).status).toBe(200);
    expect(await items(companyId)).toEqual([{ kind: "confusion", role: "reviewer", correlation_id: correlationId, body: "What does in transit mean?" }]);
    expect(JSON.stringify(await database(env.OWNER_URL).tx(companyId, (q) => q("SELECT * FROM feedback")))).not.toContain("rae");
  });

  it("takes out ways to reach a person, and leaves dates and amounts", () => {
    expect(withoutContacts("Mail ann@shop.example or +44 20 7946 0958, see https://x.example/a?b=1")).toBe("Mail [email] or [number], see [link]");
    expect(withoutContacts("80.00 on 2026-11-05 was asked twice, 1200.00 USD")).toBe("80.00 on 2026-11-05 was asked twice, 1200.00 USD");
    expect(withoutContacts("call 02079460958")).toBe("call [number]");
  });

  it("refuses a kind we don't have, an empty text, and a job of another shop", async () => {
    const [mine, theirs] = [await seed(demoShop()), await seed(demoShop())];
    const { correlationId } = await startClose(env, { companyId: theirs.companyId, memberId: "olive", via: "agent" }, "2026-11");
    const olive = await as(mine.companyId, "olive");
    for (const fields of [{ kind: "rant", text: "x" }, { kind: "bug", text: " " }, { kind: "bug", text: "x", job: correlationId! }] as Record<string, string>[]) expect((await olive.form("/feedback", { job: "", ...fields })).status).toBe(400);
    expect(await items(mine.companyId)).toEqual([]);
    expect(await (await olive.get("/feedback")).text()).not.toContain(correlationId);
  });

  it("one shop can't read, change or remove another's, and nobody can flood it", async () => {
    const [mine, theirs] = [await seed(demoShop()), await seed(demoShop())];
    expect((await browser().form("/feedback", { kind: "bug", text: "x" })).status).toBe(303);
    const vic = await as(theirs.companyId, "vic");
    for (let i = 0; i < 30; i += 1) expect((await vic.form("/feedback", { kind: "praise", job: "", text: `n${i}` })).status).toBe(200);
    expect((await vic.form("/feedback", { kind: "praise", job: "", text: "one more" })).status).toBe(429);
    expect(await items(mine.companyId)).toEqual([]);
    await expect(rows(theirs.companyId, "UPDATE feedback SET body = 'x'")).rejects.toThrow(/permission denied/);
    await expect(rows(theirs.companyId, "DELETE FROM feedback")).rejects.toThrow(/permission denied/);
  });
});
