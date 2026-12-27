// The /close/* endpoints as a pure function, so every rule is testable
// without a deploy: the company comes from a signed session, never the body,
// and the approval is a signed, expiring, one-time token.

import { verifyDemoSession } from "../channels/demo-session.js";
import { Refused } from "../core/errors.js";
import type { Role } from "../core/roles.js";
import type { MembershipStore } from "../tenant/memberships.js";

export interface CloseInstance {
  id: string;
  status(): Promise<{ status: string; output?: unknown; error?: unknown; steps?: Array<{ name: string; status: string; attempts?: number }> }>;
  sendEvent(event: { type: string; payload?: unknown }): Promise<void>;
  terminate(): Promise<void>;
}
export interface CloseWorkflowBinding {
  create(options: { id?: string; params?: unknown }): Promise<CloseInstance>;
  get(id: string): Promise<CloseInstance>;
}

export type CloseCaller = { userId: string; companyId: string; role: Role };

export type CloseApiDeps = {
  binding: CloseWorkflowBinding;
  // The demo runs only when this is exactly "staging"; anything else is refused.
  demoMode: string | undefined;
  sessionSecret: string;
  memberships: MembershipStore;
  approvals: {
    decide(token: string, decision: "approved" | "rejected", signedInUserId: string): Promise<{ companyId: string; intentId: string }>;
  };
  /** The paid check, set by the deployment: refuses an unpaid company before a Workflow starts. */
  paidCheck?: (caller: CloseCaller) => Promise<void>;
  now: () => Date;
};

const PERIOD = /^\d{4}-\d{2}$/;

// The platform id: the stable process id with ':' replaced (the Workflow platform
// refuses ':'). Company ids never contain ':', so the prefix is a real scope check.
export function platformId(companyId: string, period: string): string {
  return `company-${companyId}-close-${period}`;
}

function belongsTo(instanceId: string, companyId: string): boolean {
  return instanceId.startsWith(`company-${companyId}-close-`);
}

function statusOf(refusal: Refused): number {
  if (refusal.code === "bad-session" || refusal.code === "expired-session") return 401;
  if (refusal.code === "already-used") return 409;
  if (refusal.code === "not-a-member" || refusal.code === "forbidden" || refusal.code === "wrong-company" || refusal.code === "demo-only") return 403;
  return 400;
}

export async function handleClose(url: URL, request: Request, deps: CloseApiDeps): Promise<Response> {
  try {
    // Fail closed: these endpoints exist for the staging demo only.
    if (deps.demoMode !== "staging") {
      throw new Refused("demo-only", "These endpoints are for the staging demo only.");
    }

    const header = request.headers.get("authorization") ?? "";
    const token = header.replace(/^Bearer\s+/i, "");
    const session = verifyDemoSession(deps.sessionSecret, token, deps.now());
    const role = await deps.memberships.roleOf(session.userId, session.companyId);
    if (!role) throw new Refused("not-a-member", "You are not a member of this company.");
    const caller: CloseCaller = { userId: session.userId, companyId: session.companyId, role };

    if (url.pathname === "/close/start" && request.method === "POST") {
      const body = (await request.json().catch(() => ({}))) as { period?: string; companyId?: string };
      const period = String(body.period ?? "");
      if (!PERIOD.test(period)) throw new Refused("bad-period", "period (YYYY-MM) is required.");
      await deps.paidCheck?.(caller);
      const id = platformId(caller.companyId, period);
      try {
        const instance = await deps.binding.create({ id, params: { companyId: caller.companyId, period } });
        return Response.json({ id: instance.id, created: true });
      } catch (error) {
        if (String((error as Error).message).includes("instance.already_exists")) {
          const existing = await deps.binding.get(id);
          return Response.json({ id: existing.id, created: false, note: "already started: no second instance" });
        }
        throw error;
      }
    }

    if (url.pathname === "/close/status" && request.method === "GET") {
      const id = url.searchParams.get("id") ?? "";
      if (!belongsTo(id, caller.companyId)) throw new Refused("wrong-company", "That close belongs to another company.");
      const instance = await deps.binding.get(id);
      const status = await instance.status();
      return Response.json({
        id: instance.id,
        status: status.status,
        output: status.output ?? null,
        error: status.error ?? null,
        steps: (status.steps ?? []).map((s) => ({ name: s.name, status: s.status, attempts: s.attempts ?? null })),
      });
    }

    if (url.pathname === "/close/approve" && request.method === "POST") {
      // The token, not the request, names the reviewer, the company and the instance.
      const approvalToken = request.headers.get("x-approval-token") ?? "";
      const approval = await deps.approvals.decide(approvalToken, "approved", caller.userId);
      if (approval.companyId !== caller.companyId) throw new Refused("wrong-company", "That approval belongs to another company.");
      // The instance named by the token must be this company's too, not just the approval.
      if (!belongsTo(approval.intentId, caller.companyId)) throw new Refused("wrong-company", "That close belongs to another company.");
      const instance = await deps.binding.get(approval.intentId);
      await instance.sendEvent({ type: "approval", payload: { approved: true, by: caller.userId } });
      return Response.json({ sent: "approval", id: instance.id });
    }

    if (url.pathname === "/close/terminate" && request.method === "POST") {
      if (caller.role !== "owner") throw new Refused("forbidden", "Only an owner may terminate a close.");
      const id = url.searchParams.get("id") ?? "";
      if (!belongsTo(id, caller.companyId)) throw new Refused("wrong-company", "That close belongs to another company.");
      const instance = await deps.binding.get(id);
      await instance.terminate();
      return Response.json({ terminated: id });
    }

    return Response.json({ error: "not found" }, { status: 404 });
  } catch (error) {
    if (error instanceof Refused) {
      return Response.json({ error: error.code, message: error.message }, { status: statusOf(error) });
    }
    throw error;
  }
}
