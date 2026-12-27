// The /close/* demo endpoints: the company comes from a signed session, the
// approval from a signed one-time token, and nothing runs outside staging.

import { describe, expect, it } from "vitest";
import { signDemoSession } from "../src/channels/demo-session.js";
import { handleClose, platformId, type CloseWorkflowBinding } from "../src/workflow/close-api.js";
import { memoryMemberships } from "../src/tenant/memberships.js";
import { ApprovalService, memoryApprovalStore } from "../src/worker/approvals.js";

const SESSION_SECRET = "test-session-secret-at-least-32-chars";
const APPROVAL_SECRET = "test-approval-secret-at-least-32-chars";
const now = () => new Date("2026-12-19T10:00:00Z");

function setup(options: { demoMode?: string } = {}) {
  const memberships = memoryMemberships([
    { userId: "owner-a", companyId: "company-a", role: "owner" },
    { userId: "viewer-a", companyId: "company-a", role: "viewer" },
    { userId: "owner-b", companyId: "company-b", role: "owner" },
  ]);
  const rows = new Map<string, { id: string; events: unknown[]; terminated: boolean }>();
  const binding: CloseWorkflowBinding = {
    async create({ id }) {
      if (rows.has(id!)) throw new Error("instance.already_exists: it is already there");
      const row = { id: id!, events: [], terminated: false };
      rows.set(row.id, row);
      return instance(row);
    },
    async get(id) {
      const row = rows.get(id);
      if (!row) throw new Error(`no instance ${id}`);
      return instance(row);
    },
  };
  const approvals = new ApprovalService({ secret: APPROVAL_SECRET, store: memoryApprovalStore(), memberships, now });
  const deps = {
    binding,
    demoMode: options.demoMode ?? "staging",
    sessionSecret: SESSION_SECRET,
    memberships,
    approvals,
    now,
  };
  const session = (userId: string, companyId: string, at = now()) =>
    signDemoSession(SESSION_SECRET, { userId, companyId, expiresAt: at.getTime() + 3600_000 });
  return { deps, rows, approvals, session, binding };
}

function instance(row: { id: string; events: unknown[]; terminated: boolean }) {
  return {
    id: row.id,
    async status() {
      return { status: row.terminated ? "terminated" : "running", steps: [{ name: "reconcile", status: "complete", attempts: 1 }] };
    },
    async sendEvent(event: { type: string; payload?: unknown }) {
      row.events.push(event);
    },
    async terminate() {
      row.terminated = true;
    },
  };
}

function request(path: string, init: { method?: string; token?: string; body?: unknown; headers?: Record<string, string> } = {}) {
  return new Request(`https://demo.example${path}`, {
    method: init.method ?? "GET",
    headers: { ...(init.token ? { authorization: `Bearer ${init.token}` } : {}), ...(init.headers ?? {}) },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}

describe("the demo close endpoints", () => {
  it("refuses everything outside the staging demo", async () => {
    const { deps, session } = setup({ demoMode: "production" });
    const response = await handleClose(new URL("https://demo.example/close/start"), request("/close/start", { method: "POST", token: session("owner-a", "company-a"), body: { period: "2026-11" } }), deps);
    expect(response.status).toBe(403);
  });

  it("refuses no token, a tampered token and an expired token", async () => {
    const { deps, session } = setup();
    const start = (token?: string) => handleClose(new URL("https://demo.example/close/start"), request("/close/start", { method: "POST", token, body: { period: "2026-11" } }), deps);
    expect((await start()).status).toBe(401);
    expect((await start(`${session("owner-a", "company-a")}x`)).status).toBe(401);
    expect((await start(session("owner-a", "company-a", new Date("2026-12-19T08:00:00Z")))).status).toBe(401);
  });

  it("takes the company from the session, not the body", async () => {
    const { deps, rows, session } = setup();
    const response = await handleClose(
      new URL("https://demo.example/close/start"),
      request("/close/start", { method: "POST", token: session("owner-a", "company-a"), body: { period: "2026-11", companyId: "company-b" } }),
      deps,
    );
    expect(response.status).toBe(200);
    expect([...rows.keys()]).toEqual([platformId("company-a", "2026-11")]);
  });

  it("starts one instance per company and period", async () => {
    const { deps, session } = setup();
    const start = () => handleClose(new URL("https://demo.example/close/start"), request("/close/start", { method: "POST", token: session("owner-a", "company-a"), body: { period: "2026-11" } }), deps);
    expect(await (await start()).json()).toMatchObject({ created: true });
    expect(await (await start()).json()).toMatchObject({ created: false });
  });

  it("does not show another company's close", async () => {
    const { deps, session } = setup();
    const response = await handleClose(
      new URL(`https://demo.example/close/status?id=${platformId("company-b", "2026-11")}`),
      request(`/close/status?id=${platformId("company-b", "2026-11")}`, { token: session("owner-a", "company-a") }),
      deps,
    );
    expect(response.status).toBe(403);
  });

  it("approves once with the signed token, and a replay sends no second event", async () => {
    const { deps, rows, approvals, session } = setup();
    const id = platformId("company-a", "2026-11");
    await deps.binding.create({ id });
    const token = approvals.create("company-a", id, "owner-a");
    const approve = () =>
      handleClose(new URL("https://demo.example/close/approve"), request("/close/approve", { method: "POST", token: session("owner-a", "company-a"), headers: { "x-approval-token": token } }), deps);
    expect((await approve()).status).toBe(200);
    expect(rows.get(id)?.events).toHaveLength(1);
    expect((await approve()).status).toBe(409);
    expect(rows.get(id)?.events).toHaveLength(1);
  });

  it("refuses an approval token for another company", async () => {
    const { deps, approvals, session } = setup();
    const idForB = platformId("company-b", "2026-11");
    await deps.binding.create({ id: idForB });
    const token = approvals.create("company-b", idForB, "owner-a"); // owner-a is not a member of B
    const response = await handleClose(
      new URL("https://demo.example/close/approve"),
      request("/close/approve", { method: "POST", token: session("owner-a", "company-a"), headers: { "x-approval-token": token } }),
      deps,
    );
    expect(response.status).toBe(403);
  });

  it("lets only an owner terminate, and only their own close", async () => {
    const { deps, rows, session } = setup();
    const id = platformId("company-a", "2026-11");
    await deps.binding.create({ id });
    const terminate = (userId: string, target: string) =>
      handleClose(new URL(`https://demo.example/close/terminate?id=${target}`), request(`/close/terminate?id=${target}`, { method: "POST", token: session(userId, "company-a") }), deps);
    expect((await terminate("viewer-a", id)).status).toBe(403);
    expect((await terminate("owner-a", platformId("company-b", "2026-11"))).status).toBe(403);
    expect((await terminate("owner-a", id)).status).toBe(200);
    expect(rows.get(id)?.terminated).toBe(true);
  });
});
