import { createHmac, timingSafeEqual } from "node:crypto";
import { Refused } from "../core/errors.js";
import type { MembershipStore } from "../tenant/memberships.js";

export type ApprovalPayload = { companyId: string; intentId: string; reviewerUserId: string; expiresAt: number };
export type Approval = { companyId: string; intentId: string; reviewerUserId: string; decision: "approved" | "rejected"; at: string };

/** A signed, expiring link: the signature proves we issued it, the expiry limits it. */
export function signApprovalLink(secret: string, payload: ApprovalPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${signature}`;
}

export function verifyApprovalLink(secret: string, token: string, now: Date): ApprovalPayload {
  const [body, signature] = token.split(".");
  if (!body || !signature) throw new Refused("bad-link", "The approval link is malformed.");
  const expected = createHmac("sha256", secret).update(body).digest("base64url");
  const given = Buffer.from(signature);
  const want = Buffer.from(expected);
  if (given.length !== want.length || !timingSafeEqual(given, want)) {
    throw new Refused("bad-link", "The approval link is not signed by us.");
  }
  const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as ApprovalPayload;
  if (now.getTime() > payload.expiresAt) throw new Refused("expired", "The approval link has expired.");
  return payload;
}

export interface ApprovalStore {
  save(companyId: string, approval: Approval): Promise<void>;
  get(companyId: string, intentId: string): Promise<Approval | undefined>;
  /** Claims an intent exactly once, atomically; false if it was claimed before. */
  claim(companyId: string, intentId: string): Promise<boolean>;
}

export function memoryApprovalStore(): ApprovalStore {
  const rows = new Map<string, Approval>();
  const claimed = new Set<string>();
  const keyOf = (companyId: string, intentId: string) => `${companyId}:${intentId}`;
  return {
    async save(companyId, approval) {
      // The same rule as the database trigger: a decision is never overwritten.
      const key = keyOf(companyId, approval.intentId);
      if (rows.has(key)) throw new Refused("already-decided", "This approval was already decided.");
      rows.set(key, approval);
    },
    async get(companyId, intentId) {
      return rows.get(keyOf(companyId, intentId));
    },
    async claim(companyId, intentId) {
      // No await between the check and the write: one winner, even for concurrent clicks.
      const key = keyOf(companyId, intentId);
      if (claimed.has(key) || rows.has(key)) return false;
      claimed.add(key);
      return true;
    },
  };
}

/**
 * The reviewer approves from a signed link, signed in. Their membership is
 * re-checked at the moment of deciding, so a removed reviewer is refused.
 */
export class ApprovalService {
  constructor(
    private readonly deps: {
      secret: string;
      store: ApprovalStore;
      memberships: MembershipStore;
      now: () => Date;
      /** Optional: proves the intent exists for this company before a link is minted. */
      intentExists?: (companyId: string, intentId: string) => Promise<boolean>;
    },
  ) {
    // Fail closed: an empty or missing secret would make links anyone can forge.
    if (!deps.secret || deps.secret.trim().length === 0) {
      throw new Error("Approval links need an explicit secret (APPROVAL_LINK_SECRET); refusing to sign without one.");
    }
  }

  /**
   * The raw signer: it checks nothing about who is asking. Tests and
   * `mintFor` use it; an HTTP route must call `mintFor`, never this.
   */
  create(companyId: string, intentId: string, reviewerUserId: string, ttlMs = 7 * 24 * 3600 * 1000): string {
    return signApprovalLink(this.deps.secret, {
      companyId,
      intentId,
      reviewerUserId,
      expiresAt: this.deps.now().getTime() + ttlMs,
    });
  }

  /**
   * The checked mint for a route: the person asking must be an owner or reviewer of
   * that company, and the named reviewer must be a member who may approve. When the
   * deployment can check it, the intent must exist for that company (never another's).
   */
  async mintFor(creatorUserId: string, companyId: string, intentId: string, reviewerUserId: string, ttlMs?: number): Promise<string> {
    const creatorRole = await this.deps.memberships.roleOf(creatorUserId, companyId);
    if (creatorRole !== "owner" && creatorRole !== "reviewer") {
      throw new Refused("forbidden", "Only an owner or reviewer of this company may ask for an approval link.");
    }
    const reviewerRole = await this.deps.memberships.roleOf(reviewerUserId, companyId);
    if (reviewerRole !== "owner" && reviewerRole !== "reviewer") {
      throw new Refused("not-a-reviewer", "The named reviewer must be a member of this company who may approve.");
    }
    if (this.deps.intentExists && !(await this.deps.intentExists(companyId, intentId))) {
      throw new Refused("unknown-intent", "That intent does not belong to this company.");
    }
    return this.create(companyId, intentId, reviewerUserId, ttlMs);
  }

  async decide(token: string, decision: "approved" | "rejected", signedInUserId: string): Promise<Approval> {
    const payload = verifyApprovalLink(this.deps.secret, token, this.deps.now());
    if (payload.reviewerUserId !== signedInUserId) {
      throw new Refused("not-the-reviewer", "Only the named reviewer may decide this approval.");
    }
    const role = await this.deps.memberships.roleOf(signedInUserId, payload.companyId);
    if (role !== "owner" && role !== "reviewer") {
      throw new Refused("forbidden", "The reviewer role is needed, and it is re-checked now.");
    }
    // One-time claim: a used link is refused, and two clicks cannot both succeed.
    // The company is the one verified in the signed token, never the request's.
    if (!(await this.deps.store.claim(payload.companyId, payload.intentId))) {
      throw new Refused("already-used", "This approval link was already used.");
    }
    const approval: Approval = {
      companyId: payload.companyId,
      intentId: payload.intentId,
      reviewerUserId: signedInUserId,
      decision,
      at: this.deps.now().toISOString(),
    };
    await this.deps.store.save(payload.companyId, approval);
    return approval;
  }
}
