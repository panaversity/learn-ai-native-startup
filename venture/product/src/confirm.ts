// Why: an action nobody can undo asks the signed-in person first. Their AI app asks them, or we send them a code.
// We keep nothing in between: a seal says who was asked about exactly what, and comes back with the answer.
import { z } from "zod";
import { MAY_NOT_SIGN } from "./app-rights.ts";
import { afterDecision, tellSigner } from "./closing/decided.ts";
import { hmac } from "./crypto.ts";
import { openDoor } from "./doors.ts";
import { canonical, type Outcome } from "./dsor/door.ts";
import { type ConfirmClaims, openConfirmation, sealConfirmation } from "./links.ts";
import type { Tenant } from "./tenant.ts";

const TEN_MINUTES = 600_000;
export type Asked = { tool: string; args: Record<string, unknown>; payloadHash: string };
export type Answer = { kind: "none" } | { kind: "no" } | { kind: "yes"; via: "confirmed" | "code" } | { kind: "bad"; code: string; reason: string };
/** What came with this call from the app itself, not from the model. */
export type FromApp = { canAsk: boolean; /** The person let this app sign for them. */ maySign: boolean; state?: string | undefined; responses?: Record<string, unknown> | undefined };
export type Confirm = {
  company: string;
  canAsk: boolean;
  maySign: boolean;
  seal(a: Asked): Promise<{ state: string; code: string; until: number }>;
  answer(a: Asked, typed: { confirmation?: string | undefined; code?: string | undefined }): Promise<Answer>;
  approve(proposalId: string, payloadHash: string, via: "confirmed" | "code"): Promise<Outcome>;
};

const Yes = z.object({ action: z.literal("accept"), content: z.object({ decision: z.literal("approve") }) });
const LETTERS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // none that look alike
/** Made from the seal and our key, so we never store it with the seal, and the app can't work it out. */
async function codeFor(secret: string, claims: ConfirmClaims): Promise<string> {
  const bytes = new Uint8Array(await hmac(secret, `code:${canonical(claims)}`));
  const code = [...bytes.slice(0, 8)].map((b) => LETTERS[b % 32]).join("");
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}
const plain = (code: string) => code.toUpperCase().replace(/[^0-9A-Z]/g, "").replaceAll("O", "0").replace(/[IL]/g, "1");

export function confirmOf(env: Env, { caller, company }: Tenant, app: FromApp): Confirm {
  const { companyId, memberId } = caller;
  const bad = (code: string, reason: string): Answer => ({ kind: "bad", code, reason });
  return {
    company,
    canAsk: app.canAsk,
    maySign: app.maySign,

    async seal({ tool, args, payloadHash }) {
      // Rounded, so that asking again soon gives the same code and sends one message.
      const until = (Math.ceil(Date.now() / TEN_MINUTES) + 1) * TEN_MINUTES;
      const claims = { companyId, memberId, tool, args: canonical(args), payloadHash, confirmUntil: until };
      return { state: await sealConfirmation(env.LINK_SECRET, { ...claims, args }), code: await codeFor(env.LINK_SECRET, claims), until };
    },

    async answer({ tool, args, payloadHash }, typed) {
      const byCode = typed.code !== undefined || typed.confirmation !== undefined;
      const state = byCode ? typed.confirmation : app.state;
      if (!byCode && state === undefined) return { kind: "none" };
      const c = state === undefined ? null : await openConfirmation(env.LINK_SECRET, state);
      if (!c || c.companyId !== companyId || c.memberId !== memberId || c.tool !== tool || c.args !== canonical(args)) return bad("NOT_CONFIRMED", "This confirmation isn't for this person and this action");
      if (c.payloadHash !== payloadHash) return bad("APPROVAL_MISMATCH", "The month has changed since it was asked");
      if (Date.now() > c.confirmUntil) return bad("CONFIRMATION_TOO_OLD", "The question was open for too long");
      if (byCode) return typed.code !== undefined && plain(typed.code) === plain(await codeFor(env.LINK_SECRET, c)) ? { kind: "yes", via: "code" } : bad("NOT_CONFIRMED", "This isn't the code we sent");
      return Yes.safeParse(app.responses?.approve).success ? { kind: "yes", via: "confirmed" } : { kind: "no" };
    },

    // The only place that makes these two callers. The door checks the role, the person and the exact content again.
    async approve(proposalId, payloadHash, via) {
      if (!app.maySign) return openDoor(env).refuse(caller, "decide", ...MAY_NOT_SIGN);
      const out = await openDoor(env).decide({ ...caller, via }, proposalId, "approve", payloadHash);
      await tellSigner(env, caller, proposalId, out);
      await afterDecision(env, caller, proposalId, out);
      return out;
    },
  };
}
