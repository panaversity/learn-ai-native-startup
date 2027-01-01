// Why: on a bad day the alarm must ring, ring once, and name the right trouble. And a job must be followable by its ID.
import { env, exports } from "cloudflare:workers";
import { Client, Pool } from "pg";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ALARMS, findAlarms, lookAt, tell } from "../../src/alerts.ts";
import { answerQuestion, startClose } from "../../src/closing/start.ts";
import { coordinator } from "../../src/coordinator.ts";
import { database, PatientPool, StoreUnavailable } from "../../src/db.ts";
import { type Letter, mail } from "../../src/email.ts";
import { consume, onSchedule, type Work } from "../../src/events.ts";
import { countShop, inWords } from "../../src/service-levels.ts";
import { linesOf, toOtlp } from "../../src/trace.ts";
import { openLink, signLink } from "../../src/links.ts";
import { eventually } from "../people.ts";
import { appDb, demoShop, rows, seed } from "../seed.ts";

const owner = (id: string, ...sql: string[]) => database(env.OWNER_URL).tx(id, async (q) => { for (const s of sql) await q(s.replaceAll("$S", `'${id}'`)); });
const shop = async () => (await seed(demoShop())).companyId;
const alarms = (id: string) => appDb().tx(id, findAlarms);
const phone = () => ({ ...env, ALERT_EMAIL: "founder@example.com" }) as unknown as Env;
const sent: Letter[] = [];
const lines: Record<string, unknown>[] = [];
beforeEach(async () => {
  sent.length = lines.length = 0;
  vi.spyOn(mail, "send").mockImplementation(async (_, letter) => void sent.push(letter));
  for (const to of ["log", "error"] as const) vi.spyOn(console, to).mockImplementation((l) => { try { lines.push(JSON.parse(String(l))); } catch {} });
  for (const a of Object.keys(ALARMS)) await coordinator(env).unring(a);
});
afterEach(() => vi.restoreAllMocks());

const JOB = (status: string, ago: string) => [`INSERT INTO matters (company_id, matter_id, member_id, status) VALUES ($S, '2026-11', 'olive', '${status}')`, `INSERT INTO jobs (company_id, job_id, matter_id, run, member_id, status, changed_at) VALUES ($S, 'j', '2026-11', 1, 'olive', '${status}', now() - interval '${ago}')`];
const SPENT = (at: string, usd: number) => Array.from({ length: 5 }, (_, i) => `INSERT INTO usage (company_id, usage_key, correlation_id, job, part, work, model, cost_usd, at) VALUES ($S, '${at}${i}', 'c', '${at}${i}', 'model', 'message', 'm', ${usd}, now() - interval '${at}')`);

describe("what a customer would feel", () => {
  it.each<[string, string[], string[]]>([
    ["nothing", [], []],
    ["a month stuck in our hands", JOB("posting", "61 minutes"), ["stuck_close"]],
    ["a month that has just started", JOB("matching", "50 minutes"), []],
    ["a month that waits for a person for a week", JOB("waiting_owner", "7 days"), []],
    ["a month that failed", JOB("failed", "1 minute"), ["failed_close"]],
    ["a message nobody got", ["INSERT INTO outbox (company_id, message_id, to_member, kind, ref, body, created_at) VALUES ($S, 'm', 'olive', 'reply', '', 'x', now() - interval '31 minutes')"], ["late_message"]],
    ["a message WhatsApp holds until they write", ["INSERT INTO outbox (company_id, message_id, to_member, kind, ref, body, created_at, nudged_at) VALUES ($S, 'm', 'olive', 'reply', '', 'x', now() - interval '3 days', now())"], []],
    ["an accountant refused three times", Array(3).fill("INSERT INTO audit (company_id, kind, operation, outcome, member_id, via) VALUES ($S, 'decision', 'decide', 'DENY', 'rae', 'direct')"), ["no_approvals"]],
    ["refused twice", Array(2).fill("INSERT INTO audit (company_id, kind, operation, outcome, member_id, via) VALUES ($S, 'decision', 'decide', 'DENY', 'rae', 'direct')"), []],
    ["jobs at four times the price", [...SPENT("3 days", 0.01), ...SPENT("1 hour", 0.04)], ["dear_jobs"]],
    ["a shop that left, a day after its books should be gone", ["INSERT INTO left_shops (company_id, asked_by, books_until) VALUES ($S, 'owner', now() - interval '1 day')"], ["late_deletion"]],
    ["a shop that left, a day before", ["INSERT INTO left_shops (company_id, asked_by, books_until) VALUES ($S, 'owner', now() + interval '1 day')"], []],
    ["jobs at twice the price", [...SPENT("3 days", 0.01), ...SPENT("1 hour", 0.02)], []],
  ])("%s", async (_, sql, expected) => {
    const id = await shop();
    await owner(id, ...sql);
    expect(await alarms(id)).toEqual(expected);
  });
  it("a posting whose end nobody knows", async () => {
    const id = await shop();
    await owner(id, "INSERT INTO proposals (company_id, proposal_id, idempotency_key, operation, period, payload, payload_hash, requested_by, reason, status, reviewer_id, expires_at, conversation_id) VALUES ($S, 'p', 'k', 'close_month', '2026-11', '{}', 'h', 'olive', '', 'OUTCOME_UNKNOWN', 'rae', now(), 'c')");
    expect(await alarms(id)).toEqual(["unknown_result"]);
  });
});

describe("the alarm", () => {
  it("rings once for many shops, says no name and no record, and is quiet until it happens again", async () => {
    const [a, b] = [await shop(), await shop()];
    for (const id of [a, b]) await owner(id, ...JOB("failed", "1 minute"));
    for (let i = 0; i < 3; i += 1) for (const id of [a, b]) await lookAt(phone(), id);
    expect(sent.map((l) => [l.to, l.subject])).toEqual([["founder@example.com", `CloseBook: ${ALARMS.failed_close.says}`]]);
    expect(sent[0]!.text).toContain("chapter 3");
    expect(sent[0]!.text).not.toContain("Made-up shop");
    await owner(a, "UPDATE jobs SET status = 'closed'");
    await lookAt(phone(), a);
    expect(await coordinator(env).ring(a, [], [])).toEqual([]);
  });
  it("tries again when the email itself fails", async () => {
    const id = await shop();
    vi.mocked(mail.send).mockRejectedValueOnce(new Error("no mail"));
    await tell(phone(), id, ["stuck_close"]);
    expect(sent).toEqual([]);
    await tell(phone(), id, ["stuck_close"]);
    expect(sent).toHaveLength(1);
  });
  it("rings when the database is away, and the health page says so to a watcher", async () => {
    const away = { ...phone(), DATABASE_URL: "postgresql://nobody@127.0.0.1:1/x" } as Env;
    vi.stubGlobal("scheduler", { ...scheduler, wait: async () => {} });
    await expect(onSchedule(away, "*/10 * * * *", new Date())).rejects.toThrow("can't be reached");
    vi.unstubAllGlobals();
    expect(sent.map((l) => l.subject)).toEqual([`CloseBook: ${ALARMS.database.says}`]);
    await onSchedule(phone(), "*/10 * * * *", new Date());
    const well = await exports.default.fetch("https://closebook.test/health");
    expect([well.status, await well.json()]).toEqual([200, { ok: true }]);
  });
  it("work that failed six times rings, stays, and is done once it can be", async () => {
    const id = await shop();
    const row = { key: "u1", correlationId: "c1", job: "j", part: "call" as const, work: "x" };
    const message = (over: object) => ({ body: { kind: "usage", companyId: id, row, ...over } as unknown as Work, ack: vi.fn(), retry: vi.fn() });
    const [bad, good] = [message({ row: { ...row, part: "nonsense" } }), message({})];
    await consume({ queue: "closebook-staging-events-failed", messages: [bad, good] } as unknown as MessageBatch<Work>, phone());
    expect(bad.retry).toHaveBeenCalledWith({ delaySeconds: 10_800 });
    expect(bad.ack).not.toHaveBeenCalled();
    expect(good.ack).toHaveBeenCalled();
    expect(sent.map((l) => l.subject)).toEqual([`CloseBook: ${ALARMS.lost_work.says}`]);
  });
});

describe("many at once", () => {
  it("answers given at the same moment still wake the close", async () => {
    const id = await shop();
    const olive = { companyId: id, memberId: "olive", via: "agent" as const };
    await startClose(env, olive, "2026-11", { again: false, byPerson: true });
    const waiting = await eventually(() => rows<{ question_id: string }>(id, "SELECT question_id FROM questions WHERE status = 'waiting'"), (r) => r.length === 2);
    await eventually(() => rows<{ status: string }>(id, "SELECT status FROM matters"), (r) => r[0]?.status === "waiting_owner");
    // Both have written their answer before either may finish.
    const hold = database(env.OWNER_URL).tx(id, async (q) => { await q("LOCK TABLE jobs IN ACCESS EXCLUSIVE MODE"); await scheduler.wait(700); });
    await scheduler.wait(100);
    await Promise.all([hold, ...waiting.map((w) => answerQuestion(env, olive, w.question_id, "supplies"))]);
    expect(await eventually(() => rows(id, "SELECT 1 FROM proposals"), (r) => r.length === 1)).toHaveLength(1);
  });
});

describe("a full database", () => {
  const full = () => Object.assign(new Error("sorry, too many clients already"), { code: "53300" });
  it("is asked again, for our own work and for sign-in, and work is done once", async () => {
    const id = await shop();
    const connect = vi.spyOn(Client.prototype, "connect") as unknown as { mockRejectedValueOnce(e: Error): void };
    connect.mockRejectedValueOnce(full());
    let done = 0;
    await appDb().tx(id, async () => { done += 1; });
    expect(done).toBe(1);
    const pool = new PatientPool({ connectionString: env.AUTH_DATABASE_URL, max: 1 });
    (vi.spyOn(Pool.prototype, "connect") as unknown as typeof connect).mockRejectedValueOnce(full());
    expect((await pool.query("SELECT 1 AS one")).rows).toEqual([{ one: 1 }]);
    await pool.end();
  });
  it("a caller hears to try again, and nothing about our database", async () => {
    vi.spyOn(Client.prototype, "connect").mockRejectedValue(Object.assign(new Error("host db.internal refused"), { code: "ECONNREFUSED" }) as never);
    const res = await exports.default.fetch("http://localhost/api/v1/tools/get_close_status", { method: "POST", headers: { authorization: `Bearer cbk_${"a".repeat(43)}` }, body: "{}" });
    expect([res.status, res.headers.get("retry-after")]).toEqual([503, "60"]);
    expect(await res.text()).not.toContain("db.internal");
  });
  it("any other trouble is told at once", async () => {
    const connect = vi.spyOn(Client.prototype, "connect") as unknown as { mockRejectedValueOnce(e: Error): void; mock: { calls: unknown[] } };
    connect.mockRejectedValueOnce(Object.assign(new Error("wrong password"), { code: "28P01" }));
    await expect(appDb().tx("x", async () => 1)).rejects.toThrow(StoreUnavailable);
    expect(connect.mock.calls).toHaveLength(1);
  });
});

describe("following one job", () => {
  it("each part of a close writes lines under one ID, with times and none of the shop's words", async () => {
    const id = await shop();
    const olive = { companyId: id, memberId: "olive", via: "agent" as const };
    await startClose(env, olive, "2026-11", { again: false, byPerson: true });
    const waiting = await eventually(() => rows<{ question_id: string }>(id, "SELECT question_id FROM questions WHERE status = 'waiting'"), (r) => r.length === 2);
    for (const q of waiting) await answerQuestion(env, olive, q.question_id, "QUILLWORT shelves");
    await eventually(() => rows(id, "SELECT 1 FROM proposals"), (r) => r.length === 1);
    const [job] = await rows<{ correlation_id: string }>(id, "SELECT correlation_id FROM jobs");
    // The queue delivers in its own time, sometimes while another test file listens, so this one hands over the work itself.
    const body = { kind: "event", type: "close.changed", companyId: id, eventId: "e1", payload: { period: "2026-11", correlationId: job!.correlation_id } } as unknown as Work;
    await consume({ queue: "closebook-staging-events", messages: [{ id: "m", timestamp: new Date(), body, ack() {}, retry() {} }] } as unknown as MessageBatch<Work>, env);
    const mine = await eventually(() => lines.filter((l) => l.correlationId === job!.correlation_id), (l) => l.some((x) => x.event === "door"));
    expect(new Set(mine.map((l) => l.event))).toEqual(new Set(["close.step", "close.status", "door", "work"]));
    expect(mine.filter((l) => l.event === "close.step").every((l) => typeof l.ms === "number" && l.ok === true)).toBe(true);
    expect(JSON.stringify(lines)).not.toMatch(/QUILLWORT|CITY ELECTRIC|INV-104/);
  });
});

describe("a new link key", () => {
  const claims = { companyId: "c", proposalId: "p", memberId: "m", expiresAt: 1 };
  const [old, fresh] = ["o".repeat(32), "n".repeat(32)];
  it("opens the links people hold, signs with the new one, and a key we dropped opens nothing", async () => {
    const held = await signLink(old, claims);
    expect(await openLink(`${fresh},${old}`, held)).toEqual(claims);
    expect(await openLink(fresh, await signLink(`${fresh},${old}`, claims))).toEqual(claims);
    expect(await openLink(fresh, held)).toBeNull();
    await expect(signLink(`${fresh},short`, claims).then((l) => openLink(`${fresh},short`, `${l}x`))).rejects.toThrow("at least 32");
  });
});

describe("the promises", () => {
  const MESSAGE = (id: string, kind: string, age: string, sent: string) => `INSERT INTO outbox (company_id, message_id, to_member, kind, ref, body, created_at, sent_at) VALUES ($S, '${id}', 'olive', '${kind}', '', 'x', now() - interval '${age}', ${sent})`;
  it("late, and not sent at all, both count against us. A message written just now doesn't count yet", async () => {
    const id = await shop();
    await owner(id, MESSAGE("a", "question", "2 hours", "now() - interval '119 minutes'"), MESSAGE("b", "approval", "2 hours", "now()"), MESSAGE("c", "reminder", "2 hours", "NULL"), MESSAGE("d", "question", "1 minute", "NULL"));
    const t = await appDb().tx(id, (q) => countShop(q, 28));
    expect(t.messages).toEqual({ good: 1, all: 3 });
    expect(inWords([t], 28)).toContain("| 1 of 3 | **not kept** |");
    expect(inWords([], 28)).toContain("nothing to count");
  });
  it("the days a month waits for people aren't ours, and an hour in our hands is", async () => {
    const steps = (gap: string) => [["matching", "5 days"], ["waiting_review", `5 days' - interval '${gap}`], ["posting", "1 hour"], ["closed", "59 minutes"]].map(([status, ago]) =>
      `INSERT INTO case_records (company_id, matter_id, record_key, kind, topic, body, origin, source, happened_at, recorded_at) VALUES ($S, '2026-11', 'j:${status}', 'episode', 'status', '${status}: x', 'observed', 'system', now(), now() - (interval '${ago}'))`);
    for (const [gap, good] of [["1 minute", 1], ["70 minutes", 0]] as const) {
      const id = await shop();
      await owner(id, JOB("closed", "5 days")[0]!, ...steps(gap), "INSERT INTO usage (company_id, usage_key, correlation_id, job, part, work, cost_usd) VALUES ($S, 'p', 'c', 'j', 'process', 'close', 0)");
      expect((await appDb().tx(id, (q) => countShop(q, 28))).our_part).toEqual({ good, all: 1 });
    }
  });
});

describe("a trace", () => {
  const ID = "5da12ded-3f3d-48ef-a8e5-e599b859bbea";
  it("holds this job's lines only, in the order things began, from a local log or Cloudflare's", () => {
    const line = (event: string, at: number, more = {}) => JSON.stringify({ event, at, correlationId: ID, ...more });
    const log = ["Ready on http://localhost", line("work", 5_000, { ms: 100, ok: false }), JSON.stringify({ outcome: "ok", logs: [{ message: [line("close.step", 4_000, { ms: 3_000, name: "post" })] }] }), line("door", 1, {}).replace(ID, "another-job"), `half a line {"event":"x","correlationId":"${ID}"`].join("\n");
    const found = linesOf(log, ID);
    expect(found.map((l) => l.event)).toEqual(["close.step", "work"]);
    expect(linesOf(JSON.stringify({ source: JSON.parse(line("close.step", 4_000)) }), ID)).toHaveLength(1); // as an object, too
    const [root, first, second] = toOtlp(found, ID).resourceSpans[0]!.scopeSpans[0]!.spans;
    expect(root).toMatchObject({ traceId: "5da12ded3f3d48efa8e5e599b859bbea", startTimeUnixNano: "1000000000", endTimeUnixNano: "5000000000" });
    expect(first).toMatchObject({ name: "close.step: post", parentSpanId: root!.spanId, startTimeUnixNano: "1000000000" });
    expect(second!.status).toEqual({ code: 2 });
  });
});
