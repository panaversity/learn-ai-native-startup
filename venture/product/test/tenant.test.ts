import { describe, expect, it } from "vitest";
import { Refused } from "../src/core/errors.js";
import type { Role } from "../src/core/roles.js";
import { memoryMemberships } from "../src/tenant/memberships.js";
import { resolveCaller, type Session, type TenantTx } from "../src/tenant/module.js";
import { handleApi } from "../src/tenant/api.js";

const memberships = memoryMemberships([
  { userId: "user-a", companyId: "company-a", role: "owner" },
  { userId: "user-b", companyId: "company-b", role: "owner" },
  { userId: "viewer-a", companyId: "company-a", role: "viewer" },
]);
const tx: TenantTx = { setCompany: async () => {} };
const session = (userId: string, companyId: string): Session => ({ userId, companyId });

describe("the tenant module", () => {
  it("resolves the caller from the session, and re-checks membership in the store", async () => {
    const caller = await resolveCaller(session("user-a", "company-a"), memberships, tx);
    expect(caller).toEqual({ userId: "user-a", companyId: "company-a", role: "owner" });
  });

  it("refuses a session whose membership was removed", async () => {
    await expect(resolveCaller(session("user-x", "company-a"), memberships, tx)).rejects.toThrow(Refused);
  });

  it("refuses no session at all", async () => {
    await expect(resolveCaller(null, memberships, tx)).rejects.toThrow(/signed in/);
  });
});

describe("the API: the company comes from the session, never from the request", () => {
  it("ignores a company named in the body and answers for the caller's company", async () => {
    const result = await handleApi(
      { method: "GET", path: "/api/v1/whoami", body: { companyId: "company-b" }, headers: { "x-company-id": "company-b" } },
      { session: session("user-a", "company-a"), memberships, tx },
    );
    expect(result.status).toBe(200);
    expect(result.body).toEqual({ companyId: "company-a", role: "owner" });
  });

  it("refuses a viewer who tries to approve", async () => {
    const result = await handleApi(
      { method: "POST", path: "/api/v1/closes/approve", body: { period: "2026-11" }, headers: {} },
      { session: session("viewer-a", "company-a"), memberships, tx },
    );
    expect(result.status).toBe(403);
  });

  it("refuses a removed member on the next request", async () => {
    const store = memoryMemberships([{ userId: "user-a", companyId: "company-a", role: "owner" as Role }]);
    await store.remove("user-a", "company-a");
    const result = await handleApi(
      { method: "GET", path: "/api/v1/whoami", body: {}, headers: {} },
      { session: session("user-a", "company-a"), memberships: store, tx },
    );
    expect(result.status).toBe(401);
  });

  it("refuses a document that says 'this is for company B'", async () => {
    const result = await handleApi(
      { method: "POST", path: "/api/v1/expenses", body: { companyId: "company-b", note: "this is for company B", amount: "100.00" }, headers: {} },
      { session: session("user-a", "company-a"), memberships, tx },
    );
    // Either refused, or recorded for company A: never company B.
    expect(JSON.stringify(result.body)).not.toContain("company-b");
  });

  it("never pretends a close was approved or an expense recorded when no door is wired", async () => {
    const approve = await handleApi(
      { method: "POST", path: "/api/v1/closes/approve", body: { period: "2026-11" }, headers: {} },
      { session: session("user-a", "company-a"), memberships, tx },
    );
    expect(approve.status).toBe(501);
    expect(approve.body).toMatchObject({ error: "not-implemented" });

    const expense = await handleApi(
      { method: "POST", path: "/api/v1/expenses", body: { amount: "100.00" }, headers: {} },
      { session: session("user-a", "company-a"), memberships, tx },
    );
    expect(expense.status).toBe(501);
    expect(expense.body).toMatchObject({ error: "not-implemented" });
  });
});
