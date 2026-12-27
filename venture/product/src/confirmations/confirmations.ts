// Step 23: "are you sure?" before anything irreversible. The request state is sealed
// with an HMAC and bound to the company, the person, the tool, the arguments and an
// expiry, so it can't be replayed by someone else, for other arguments or later.
// Apps that can't show a form use the two-call fallback: a short code, sent back.

import { createHash, createHmac, randomInt, timingSafeEqual } from "node:crypto";
import type { Caller } from "../core/context.js";
import { Refused } from "../core/errors.js";
import type { MembershipStore } from "../tenant/memberships.js";

export type ConfirmationPayload = {
  companyId: string;
  userId: string;
  tool: string;
  argsHash: string;
  expiresAt: number;
  nonce: string;
};

/** A stable hash of the arguments: key order never changes it. */
export function argsHash(args: unknown): string {
  const canonical = JSON.stringify(sortValue(args));
  return createHash("sha256").update(canonical).digest("hex");
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
        .map(([key, inner]) => [key, sortValue(inner)]),
    );
  }
  return value;
}

export function sealConfirmation(secret: string, payload: ConfirmationPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${signature}`;
}

export function openConfirmation(secret: string, token: string, now: Date): ConfirmationPayload {
  const [body, signature] = token.split(".");
  if (!body || !signature) throw new Refused("bad-confirmation", "The confirmation is malformed.");
  const expected = createHmac("sha256", secret).update(body).digest("base64url");
  const given = Buffer.from(signature);
  const want = Buffer.from(expected);
  if (given.length !== want.length || !timingSafeEqual(given, want)) {
    throw new Refused("bad-confirmation", "The confirmation is not signed by us.");
  }
  const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as ConfirmationPayload;
  if (now.getTime() > payload.expiresAt) throw new Refused("expired", "The confirmation has expired; ask again.");
  return payload;
}

/** Short codes and sealed states are claimed exactly once. */
export interface ConfirmationStore {
  save(code: string, pending: { companyId: string; userId: string; tool: string; argsHash: string; expiresAt: number }): Promise<void>;
  get(code: string): Promise<{ companyId: string; userId: string; tool: string; argsHash: string; expiresAt: number } | undefined>;
  claim(key: string): Promise<boolean>;
}

export function memoryConfirmationStore(): ConfirmationStore {
  const codes = new Map<string, { companyId: string; userId: string; tool: string; argsHash: string; expiresAt: number }>();
  const claimed = new Set<string>();
  return {
    async save(code, pending) {
      codes.set(code, pending);
    },
    async get(code) {
      return codes.get(code);
    },
    async claim(key) {
      if (claimed.has(key)) return false;
      claimed.add(key);
      return true;
    },
  };
}

export type ConfirmationRequest = {
  requestState: string;
  /** The plain question the person must answer, naming the company and the effect. */
  question: string;
  /** The two-call fallback for apps without elicitation forms. */
  fallbackCode: string;
  expiresAt: string;
};

/**
 * The service: it asks, then it checks. A confirmation acts once, for the same person,
 * company, tool and arguments; anyone else, other arguments, a replay or a late call is refused.
 */
export class ConfirmationService {
  constructor(
    private readonly deps: {
      secret: string;
      store: ConfirmationStore;
      now: () => Date;
      memberships?: MembershipStore;
      ttlMs?: number;
    },
  ) {
    if (!deps.secret || deps.secret.trim().length === 0) {
      throw new Error("Confirmations need an explicit secret (CONFIRMATION_SECRET); refusing to seal without one.");
    }
  }

  async request(caller: Caller, tool: string, args: unknown, question: string): Promise<ConfirmationRequest> {
    const expiresAt = this.deps.now().getTime() + (this.deps.ttlMs ?? 10 * 60 * 1000);
    const payload: ConfirmationPayload = {
      companyId: caller.companyId,
      userId: caller.userId,
      tool,
      argsHash: argsHash(args),
      expiresAt,
      nonce: `${this.deps.now().getTime()}-${randomInt(0, 1_000_000_000)}`,
    };
    const requestState = sealConfirmation(this.deps.secret, payload);
    const fallbackCode = String(randomInt(100000, 1000000));
    await this.deps.store.save(fallbackCode, {
      companyId: caller.companyId,
      userId: caller.userId,
      tool,
      argsHash: payload.argsHash,
      expiresAt,
    });
    return { requestState, question, fallbackCode, expiresAt: new Date(expiresAt).toISOString() };
  }

  /** The elicitation path: the person's form comes back sealed and is checked here. */
  async confirm(caller: Caller, requestState: string, tool: string, args: unknown): Promise<void> {
    const payload = openConfirmation(this.deps.secret, requestState, this.deps.now());
    if (payload.companyId !== caller.companyId || payload.userId !== caller.userId) {
      throw new Refused("not-yours", "This confirmation was issued to another person or company.");
    }
    if (payload.tool !== tool || payload.argsHash !== argsHash(args)) {
      throw new Refused("changed", "The confirmation was for a different action or different arguments.");
    }
    if (!(await this.deps.store.claim(`seal:${payload.nonce}`))) {
      throw new Refused("replayed", "This confirmation was already used.");
    }
    await this.requireCurrentRole(caller);
  }

  /** The two-call fallback: the person sends the short code back with the same arguments. */
  async confirmByCode(caller: Caller, code: string, tool: string, args: unknown): Promise<void> {
    const pending = await this.deps.store.get(code);
    // One message whether the code is unknown or someone else's: no oracle to probe codes with.
    if (!pending || pending.companyId !== caller.companyId || pending.userId !== caller.userId) {
      throw new Refused("bad-code", "That confirmation code is not valid for you.");
    }
    if (this.deps.now().getTime() > pending.expiresAt) throw new Refused("expired", "That confirmation code has expired; ask again.");
    if (pending.tool !== tool || pending.argsHash !== argsHash(args)) {
      throw new Refused("changed", "The code was for a different action or different arguments.");
    }
    if (!(await this.deps.store.claim(`code:${code}`))) throw new Refused("replayed", "That confirmation code was already used.");
    await this.requireCurrentRole(caller);
  }

  /** The person's CURRENT role decides, not the role they had when the work started. */
  private async requireCurrentRole(caller: Caller): Promise<void> {
    if (!this.deps.memberships) return;
    const role = await this.deps.memberships.roleOf(caller.userId, caller.companyId);
    if (role !== "owner" && role !== "reviewer") {
      throw new Refused("forbidden", "The reviewer role is needed now, and it is re-checked at the moment of deciding.");
    }
  }
}
