// Why: every worker is held to its contract, gets its work from code, and is written down. No model sees data it may not.
import { createModels } from "@earendil-works/pi-ai/models";
import { anthropicProvider } from "@earendil-works/pi-ai/providers/anthropic";
import { fauxAssistantMessage, fauxProvider } from "@earendil-works/pi-ai/providers/faux";
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { conversationName } from "../../src/conversations.ts";
import { coordinator, DOLLARS } from "../../src/coordinator.ts";
import { startClose } from "../../src/closing/start.ts";
import { openDoor } from "../../src/doors.ts";
import { ALLOWED } from "../../src/roles.ts";
import { planContext, tokensIn } from "../../src/platform/context.ts";
import { ACTIVITIES, type Activity, fallbackOf, gateway, MODELS, type RegisteredModel, ROUTER, routed, routeFor } from "../../src/platform/models.ts";
import { actingAs, assign, definition, setStatus, type WorkerDef, WORKERS } from "../../src/platform/workers.ts";
import { tools } from "../../src/tools/index.ts";
import { as, eventually } from "../people.ts";
import { plan, resetPlan } from "../script.ts";
import { routing } from "../../src/platform/routing-report.ts";
import { insertUsage } from "../../src/usage.ts";
import { appDb, demoShop, goodClose, rows, seed } from "../seed.ts";

const NOV = "2026-11";
const open = async () => (await seed(demoShop())).companyId;
const talk = async (companyId: string, id: string, text = "Hello") => {
  const worker = env.CLOSEBOOK_WORKER.getByName(conversationName(companyId, "chat"));
  const taken = await worker.receive("olive", { id, text });
  return { taken, out: taken.taken ? await worker.result(id) : null };
};

describe("what a worker may do", () => {
  const door = openDoor(env);
  it.each(WORKERS.map((w) => [`${w.name} ${w.version}`, w] as const))("%s: everything outside its contract is refused, and written down", async (_, def) => {
    const companyId = await open();
    const caller = actingAs(def, { companyId, memberId: "olive" });
    const outside = Object.keys(ALLOWED).filter((a) => ALLOWED[a]!.includes("owner") && !def.may.includes(a));
    expect(outside).toContain("undo_expense");
    for (const action of outside) expect(await door.read(caller, action, async () => "in")).toMatchObject({ status: "DENIED", code: "NOT_IN_CONTRACT" });
    for (const action of def.may) expect(await door.read(caller, action, async () => "in")).toMatchObject({ status: "OK" });
    const written = await rows<{ contract: string; operation: string }>(companyId, "SELECT contract, operation FROM audit");
    expect(written).toHaveLength(outside.length);
    expect(new Set(written.map((w) => w.contract))).toEqual(new Set([`worker:${def.name}@${def.version}`]));
  });

  it("a contract gives a person nothing: a viewer's worker still can't record", async () => {
    const companyId = await open();
    expect(await door.read(actingAs(definition("bookkeeper"), { companyId, memberId: "vic" }), "record_expense", async () => "in")).toMatchObject({ code: "NOT_PERMITTED" });
  });

  it("no worker may approve, settle, or answer the questions it asks", () => {
    for (const w of WORKERS) for (const action of ["decide", "approve_close", "settle", "answer_question", "import_records", "invite", "manage_keys"]) expect(w.may).not.toContain(action);
  });

  it("every tool the bookkeeper is shown is in its contract", () => {
    expect(tools.map((t) => t.name).filter((n) => !definition("bookkeeper").may.includes(n))).toEqual([]);
  });

  it("holds on the way to the books too: the closer can't record an expense", async () => {
    const companyId = await open();
    const closer = actingAs(definition("closer"), { companyId, memberId: "olive" });
    expect(await door.propose(closer, "record_expense", {}, "k1", { conversationId: "c" })).toMatchObject({ code: "NOT_IN_CONTRACT" });
    expect(await door.propose(closer, "close_month", goodClose, "k2", { conversationId: "c" })).toMatchObject({ status: "PENDING" });
  });
});

describe("who gets the work", () => {
  const def = (version: number, life: WorkerDef["life"] = "live"): WorkerDef => ({ name: "bookkeeper", version, life, job: "x", takes: "message", activity: null, may: [] });

  it("a shop stays on its version while that lives, a new shop gets the newest, and a retired version is left", async () => {
    const [old, fresh] = [await open(), await open()];
    const who = (companyId: string, list: WorkerDef[]) => appDb().tx(companyId, (q) => assign(q, companyId, "message", list)).then((a) => a?.by.workerVersion);
    expect(await who(old, [def(1)])).toBe(1);
    expect(await who(old, [def(1), def(2)])).toBe(1);
    expect(await who(fresh, [def(1), def(2)])).toBe(2);
    expect(await who(old, [def(1, "retired"), def(2)])).toBe(2);
    expect(await rows(old, "SELECT version FROM workers")).toEqual([{ version: 2 }]);
  });

  it("a message and a close are each written down with their worker", async () => {
    const companyId = await open();
    resetPlan([{ text: "Hello." }]);
    await talk(companyId, "m1");
    await startClose(env, { companyId, memberId: "olive", via: "direct" }, NOV);
    expect(await rows(companyId, "SELECT worker, worker_version FROM assignments")).toEqual([{ worker: "bookkeeper", worker_version: 1 }]);
    expect(await rows(companyId, "SELECT worker, worker_version FROM jobs")).toEqual([{ worker: "closer", worker_version: 1 }]);
    const used = await eventually(() => rows(companyId, "SELECT worker, activity, data_classes, fallback_reason FROM usage"), (r) => r.length > 0);
    expect(used).toEqual([{ worker: "bookkeeper", activity: "converse", data_classes: "customer-financial+personal", fallback_reason: null }]);
  });

  it("a paused worker gets nothing new, in its own shop only", async () => {
    const [mine, theirs] = [await open(), await open()];
    resetPlan([{ text: "Hello." }]);
    for (const name of ["bookkeeper", "closer"]) expect(await appDb().tx(mine, (q) => setStatus(q, mine, "olive", name, "suspended"))).toBe(true);
    expect((await talk(mine, "m1")).taken).toEqual({ taken: false, reason: "This worker is paused for your shop" });
    expect(await startClose(env, { companyId: mine, memberId: "olive", via: "direct" }, NOV)).toMatchObject({ started: false, status: "stopped" });
    expect(await rows(mine, "SELECT 1 FROM matters")).toEqual([]);
    expect((await talk(theirs, "m1")).out).toMatchObject({ text: "Hello." });
    await appDb().tx(mine, (q) => setStatus(q, mine, "olive", "bookkeeper", "active"));
    expect((await talk(mine, "m2")).out).toMatchObject({ text: "Hello." });
  });

  it("one that was let go never comes back", async () => {
    const companyId = await open();
    await appDb().tx(companyId, (q) => setStatus(q, companyId, "olive", "closer", "retired"));
    expect(await appDb().tx(companyId, (q) => setStatus(q, companyId, "olive", "closer", "active"))).toBe(false);
  });

  it("a close that waits for the accountant isn't posted once its worker is paused", async () => {
    const companyId = await open();
    const olive = await as(companyId, "olive");
    await olive.post("/api/v1/closes", { period: NOV });
    for (const q of await eventually(() => rows<{ question_id: string }>(companyId, "SELECT question_id FROM questions WHERE status = 'waiting'"), (r) => r.length === 2)) await olive.post(`/api/v1/questions/${q.question_id}/answer`, { text: "cleaning" });
    const [p] = await eventually(() => rows<{ proposal_id: string; payload_hash: string }>(companyId, "SELECT * FROM proposals WHERE status = 'PENDING'"), (r) => r.length === 1);
    await appDb().tx(companyId, (q) => setStatus(q, companyId, "olive", "closer", "suspended"));
    await openDoor(env).decide({ companyId, memberId: "rae", via: "direct" }, p!.proposal_id, "approve", p!.payload_hash);
    const [job] = await rows<{ job_id: string }>(companyId, "SELECT job_id FROM jobs");
    await (await env.MONTHLY_CLOSE.get(job!.job_id)).sendEvent({ type: "review", payload: {} });
    expect(await eventually(() => rows<{ status: string }>(companyId, "SELECT status FROM matters"), (r) => r[0]?.status === "stopped")).toEqual([{ status: "stopped" }]);
    expect(await rows(companyId, "SELECT 1 FROM postings")).toEqual([]);
  });
});

describe("what a worker is told first", () => {
  it("only this shop's facts, by role, and never more than fits", async () => {
    const [mine, theirs] = [await open(), await open()];
    await startClose(env, { companyId: theirs, memberId: "olive", via: "direct" }, "2026-10");
    const told = (role: "owner" | "viewer", room?: number) => appDb().tx(mine, (q) => planContext(q, role, room));
    const all = await told("owner");
    expect(all).toMatchObject({ told: ["person", "shop", "months", "questions"], left: [] });
    expect(all.text).not.toContain("2026-10");
    expect((await told("viewer")).told).not.toContain("questions");
    const tight = await told("owner", 20);
    expect(tight.tokens).toBeLessThanOrEqual(20);
    expect(tight.left.length).toBeGreaterThan(0);
    expect(tokensIn("12345")).toBe(2);
  });

  it("reaches the model, and what was told is written down by name", async () => {
    const companyId = await open();
    resetPlan([{ text: "Hello." }]);
    await talk(companyId, "m1");
    expect(plan.prompt).toContain("Where things stood");
    const [a] = await rows<{ context: { told: string[] } }>(companyId, "SELECT context FROM assignments");
    expect(a!.context.told).toEqual(["person", "shop", "months", "questions"]);
    expect(JSON.stringify(a)).not.toContain("Made-up shop");
  });
});

describe("which model sees what", () => {
  it("no route, for any activity, first choice or not, holds a model its data is closed to", () => {
    for (const [activity, { data }] of Object.entries(ACTIVITIES)) for (const m of routeFor(activity as Activity, data)) for (const d of data) expect(m.sees).toContain(d);
  });
  it("the data can only narrow it: personal data takes the open-weight model out of its own trial", () => {
    expect(routeFor("open-weight-trial", ["public"]).map((m) => m.id)).toEqual(["@cf/zai-org/glm-4.7-flash", "claude-haiku-5-5"]);
    expect(routeFor("open-weight-trial", ["personal"]).map((m) => m.id)).toEqual(["claude-haiku-5-5"]);
  });
  it("stops when nothing is left, and never picks the least bad one", () => {
    const closed: RegisteredModel[] = MODELS.map((m) => ({ ...m, sees: ["public"] }));
    expect(() => routeFor("converse", ["personal"], undefined, closed)).toThrow("No model may");
  });
  it("a setting can change the order, and can't bring in a model we didn't register", () => {
    expect(routeFor("converse", ["personal"], "claude-haiku-5-5")[0]!.id).toBe("claude-haiku-5-5");
    expect(() => routeFor("converse", ["personal"], "@cf/zai-org/glm-4.7-flash")).toThrow("isn't registered");
    expect(routeFor("converse", ["personal"], env.PI_MODEL)[0]!.id).toBe(env.PI_MODEL);
  });
  it("our prices are those of the installed price list", () => {
    const catalogue = createModels();
    catalogue.setProvider(anthropicProvider());
    for (const m of MODELS.filter((m) => m.madeBy === "Anthropic")) expect(catalogue.getModel("anthropic", m.id)!.cost).toMatchObject(m.price);
  });
  it("a public address without AI Gateway is refused, and with it nothing else is reached", () => {
    expect(() => gateway({ ...env, BASE_URL: "https://closebook.test", CLOUDFLARE_GATEWAY_ID: "" } as unknown as Env)).toThrow("AI Gateway");
    const { models, provider } = gateway({ ...env, CLOUDFLARE_GATEWAY_ID: "g" } as unknown as Env);
    expect(provider).toBe("cloudflare-ai-gateway");
    for (const id of ACTIVITIES.converse.models) expect(models.getModel(provider, id)!.baseUrl).toMatch(/^https:\/\/gateway\.ai\.cloudflare\.com\//);
    expect(models.getModel("anthropic", env.PI_MODEL)).toBeUndefined();
  });
});

describe("when a model is down", () => {
  const two = (first: Parameters<typeof fauxAssistantMessage>[1], text = "") => {
    const asked: { model: string; headers: unknown }[] = [];
    const faux = fauxProvider({ provider: "faux", models: [{ id: "one" }, { id: "two" }] });
    faux.setResponses(Array.from({ length: 4 }, () => async (_: unknown, options: unknown, __: unknown, model: { id: string }) => {
      asked.push({ model: model.id, headers: (options as { headers?: unknown }).headers });
      return model.id === "one" ? fauxAssistantMessage(text, first) : fauxAssistantMessage("From the second");
    }) as never);
    const inner = createModels();
    inner.setProvider(faux.provider);
    const router = routed(inner, "converse", [{ provider: "faux", id: "one" }, { provider: "faux", id: "two" }], () => ({ worker: "bookkeeper" }));
    const ask = () => router.completeSimple(router.getModel(ROUTER, "converse")!, { messages: [{ role: "user", content: "Hi", timestamp: 0 }] });
    return { asked, ask };
  };
  it("the next allowed one answers, and we know why", async () => {
    const { ask, asked } = two({ stopReason: "error", errorMessage: "529 overloaded_error" });
    const message = await ask();
    expect(message.model).toBe("two");
    expect(fallbackOf(message)).toBe("one was down");
    expect(asked.map((a) => a.model)).toEqual(["one", "two"]);
    expect(asked[1]!.headers).toMatchObject({ "cf-aig-collect-log-payload": "false", "cf-aig-metadata": '{"worker":"bookkeeper","activity":"converse"}' });
  });
  it("a request that is wrong in itself isn't sent to another model, nor one that had begun to answer", async () => {
    const wrong = two({ stopReason: "error", errorMessage: "400 invalid_request_error" });
    expect(await wrong.ask()).toMatchObject({ stopReason: "error" });
    expect(wrong.asked).toHaveLength(1);
    const begun = two({ stopReason: "error", errorMessage: "529 overloaded_error" }, "Half an ans");
    expect(await begun.ask()).toMatchObject({ stopReason: "error", model: "one" });
    expect(begun.asked).toHaveLength(1);
  });
  it("in the worker: the owner gets an answer, and the usage row says why another model gave it", async () => {
    const companyId = await open();
    resetPlan([{ text: "Hello." }], { firstModelDown: true });
    expect((await talk(companyId, "m1")).out).toMatchObject({ text: "Hello." });
    expect(await rows(companyId, "SELECT model, fallback_reason FROM usage")).toEqual([{ model: "faux/spare", fallback_reason: "scripted was down" }]);
  });
});

describe("the budget in dollars", () => {
  it("once a shop's month is spent, its next message waits, and another shop's doesn't", async () => {
    const [mine, theirs] = [await open(), await open()];
    resetPlan([{ text: "Hello." }]);
    await coordinator(env).charge(mine, DOLLARS.shop);
    expect((await talk(mine, "m1")).taken).toMatchObject({ taken: false, reason: "This month's messages are used up" });
    expect((await talk(theirs, "m1")).taken).toEqual({ taken: true });
  });
  it("a model without a price still uses it up", async () => {
    const companyId = await open();
    resetPlan([{ text: "Hello." }]);
    await coordinator(env).charge(companyId, DOLLARS.shop - 0.01);
    await talk(companyId, "m1");
    expect((await talk(companyId, "m2")).taken.taken).toBe(false);
  });
});

describe("the routing report", () => {
  it("puts the cost of jobs that weren't accepted on those that were, by activity and model", async () => {
    const companyId = await open();
    const model = `faux/${companyId}`;
    await appDb().tx(companyId, async (q) => {
      for (const [job, cost, outcome] of [["a", 0.02, "accepted"], ["b", 0.04, "corrected"], ["c", 0.03, null]] as const) {
        await insertUsage(q, companyId, { key: `m-${job}`, correlationId: job, job, part: "model", work: "message", tokens: { model, input: 1, output: 1, cacheRead: 0, cacheWrite: 0, costUsd: cost }, by: { worker: "bookkeeper", workerVersion: 1, activity: "converse" } });
        if (outcome) await insertUsage(q, companyId, { key: `r-${job}`, correlationId: job, job, part: "review", work: "record_expense", review: { outcome, minutes: null } });
      }
    });
    const [from, until] = [new Date(Date.now() - 60_000), new Date(Date.now() + 60_000)];
    const mine = (await routing(appDb(), from, until, false)).find((l) => l.model === model)!;
    expect(mine).toMatchObject({ activity: "converse", calls: 3, jobs: 3, accepted: 1, corrected: 1 });
    expect(mine.costUsd / mine.accepted).toBeCloseTo(0.09);
    expect((await routing(appDb(), from, until, true)).some((l) => l.model === model)).toBe(false);
  });
});
