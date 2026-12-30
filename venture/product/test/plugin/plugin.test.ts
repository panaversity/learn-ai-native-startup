// Why: a plugin is free, and anyone can read and copy it. So it must hold no paid work, no secret and no draft, and must do nothing for a shop without a plan.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import approvals from "../../../skills/approvals.json";
import { NEW_WORK } from "../../src/billing/plans.ts";
import { connectorTools } from "../../src/tools/index.ts";
import { ensureCustomer } from "../../src/billing/billing.ts";
import { env } from "cloudflare:workers";
import { database } from "../../src/db.ts";
import { fakeStripe } from "../billing/fake-stripe.ts";
import { authorize } from "../mcp/connect.ts";
import { callTool, rpc } from "../long-work/rpc.ts";
import { demoShop, rows, seed } from "../seed.ts";

const files = import.meta.glob(["../../../plugin/**/*", "../../../plugin/.claude-plugin/*.json", "../../../plugin/.mcp.json"], { query: "?raw", import: "default", eager: true });
const file = (end: string) => { const found = Object.entries(files).find(([path]) => path.endsWith(end)); if (!found) throw new Error(`No ${end}`); return found[1]; };
const commands = Object.entries(files).filter(([p]) => p.includes("/commands/"));
/** Names in backticks that look like a tool of ours. */
const toolsIn = (text: string) => [...text.matchAll(/`([a-z]+(?:_[a-z]+)+)`/g)].map((m) => m[1]!);

let stripe: ReturnType<typeof fakeStripe>;
beforeEach(() => { stripe = fakeStripe(); });
afterEach(() => vi.restoreAllMocks());

/** Something right to send for every tool that an app gets. A new tool fails here until somebody has thought about it. */
const period = "2026-11";
const none = "prop-00000000-0000-4000-8000-000000000000";
const INPUT: Record<string, object> = {
  get_close_status: { period }, list_open_questions: {}, list_exceptions: { period }, find_double_payments: { period }, list_transactions: { period }, search_documents: { question: "What did we buy?" },
  ask_books: { ask: "spend", period },
  show_dashboard: { parts: [{ part: "status_board", show: "closes", to: period, months: 3 }] },
  record_expense: { receiptId: null, supplier: "Corner Shop", date: "2026-11-25", amount: "10.00", currency: "USD", tax: null, what: "Cleaning cloths", paidFrom: "bank" },
  start_close: { period }, get_job_status: { jobId: "none" }, answer_question: { questionId: "none", answer: "x" }, send_bill: { questionId: "none" }, review_close: { period },
  approve_close: { period, proposalId: none }, save_review_draft: { questionId: "none", choice: "unknown", text: null }, decide_close: { proposalId: none, decision: "reject", note: "x" },
};

describe("a shop without a plan", () => {
  it("gets no paid work through any tool the plugin can reach, and the payment link where it would start some. With a plan the same calls work", async () => {
    const { companyId } = await seed(demoShop());
    const { access } = await authorize(companyId, "olive");
    const asOwner = (sql: string) => database(env.OWNER_URL).tx(companyId, (q) => q(sql));
    await asOwner("UPDATE companies SET opened_at = now() - interval '61 days'");
    const { result } = await rpc(access, "tools/list");
    const names = (result.tools as { name: string }[]).map((t) => t.name);
    expect([...names].sort()).toEqual(Object.keys(INPUT).sort());
    const before = await rows(companyId, "SELECT count(*) FROM entries");

    const paidOnes = names.filter((n) => NEW_WORK.has(n));
    expect(paidOnes.sort()).toEqual(["record_expense", "start_close"]);
    for (const name of names) {
      const { result: out } = await callTool(access, name, INPUT[name]!);
      const said = JSON.stringify(out ?? {});
      expect([name, said]).not.toEqual([name, expect.stringContaining("INVALID_INPUT")]);
      if (paidOnes.includes(name)) expect([name, out.isError, said.includes("https://closebook.test/plans")]).toEqual([name, true, true]);
      else expect([name, said.includes("PAYMENT_NEEDED")]).toEqual([name, false]);
    }
    expect(await rows(companyId, "SELECT 1 FROM jobs")).toEqual([]);
    expect(await rows(companyId, "SELECT 1 FROM proposals")).toEqual([]);
    expect(await rows(companyId, "SELECT count(*) FROM entries")).toEqual(before);

    await stripe.subscribe(await ensureCustomer(env, companyId));
    for (const name of paidOnes) expect(JSON.stringify((await callTool(access, name, INPUT[name]!)).result)).not.toContain("PAYMENT_NEEDED");
    expect(await rows(companyId, "SELECT 1 FROM jobs")).toHaveLength(1);
  });
});

describe("the plugin's own files", () => {
  it("name only tools that an app really gets", () => {
    const known = new Set(connectorTools.filter((t) => !t.hidden).map((t) => t.name));
    expect(commands).toHaveLength(3);
    for (const [path, text] of [...commands, ["the skill", file("working-with-closebook/SKILL.md")]] as [string, string][]) for (const name of toolsIn(text)) expect([path, name, known.has(name)]).toEqual([path, name, true]);
  });

  it("run nothing, hold no secret, and have one address, which the person gives", () => {
    expect(Object.keys(files).filter((p) => !/\.(md|json)$|LICENSE$|icon\.png$/.test(p))).toEqual([]); // no program and no hook
    const all = Object.values(files).join("\n");
    expect(all).not.toMatch(/sk_(test|live)_|Bearer |cbk?_[A-Za-z0-9]{12}|BEGIN [A-Z ]*KEY|trycloudflare|@[a-z]+\.(com|org)/);
    expect(JSON.parse(file("/.mcp.json"))).toEqual({ mcpServers: { closebook: { type: "http", url: "${user_config.address}" } } });
    expect(Object.keys(JSON.parse(file("plugin.json")).userConfig)).toEqual(["address"]);
  });

  it("carry no other skill than our own, unless the expert approved it", () => {
    const skills = Object.keys(files).filter((p) => p.endsWith("/SKILL.md")).map((p) => p.split("/").at(-2)!);
    const allowed = ["working-with-closebook", ...(approvals as { skill: string }[]).map((a) => a.skill)];
    expect(skills.filter((s) => !allowed.includes(s))).toEqual([]);
    expect(Object.values(files).join("\n")).not.toMatch(/\bDRAFT\b/);
  });

  it("have one version, and the changelog tells what is new in it", () => {
    const { version } = JSON.parse(file("plugin.json"));
    expect(/^## (\d+\.\d+\.\d+), \d{4}-\d{2}-\d{2}$/m.exec(file("CHANGELOG.md"))?.[1]).toBe(version);
  });
});
