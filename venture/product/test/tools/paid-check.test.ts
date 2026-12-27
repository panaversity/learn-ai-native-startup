// Step 37 wiring: the paid check runs at the one tool choke point, before the tool.

import { describe, expect, it } from "vitest";
import type { Caller } from "../../src/core/context.js";
import { Refused } from "../../src/core/errors.js";
import { callTool, type ToolDeps } from "../../src/tools/registry.js";

const ownerA: Caller = { userId: "owner-a", companyId: "company-a", role: "owner" };

// Only the paid check and the clock matter here; the other deps belong to other tools.
function deps(paidCheck?: (caller: Caller) => Promise<void>): ToolDeps {
  return { ...(paidCheck ? { paidCheck } : {}), now: () => new Date("2026-12-21T09:00:00Z") } as unknown as ToolDeps;
}

describe("the paid check at the one tool choke point", () => {
  it("refuses starting a close for an unpaid company, before the tool runs", async () => {
    let called = false;
    const result = await callTool(
      "start_close",
      ownerA,
      { period: "2026-11" },
      deps(async () => {
        called = true;
        throw new Refused("payment-required", "The plan is not paid.");
      }),
    );
    expect(called).toBe(true);
    expect(result).toMatchObject({ ok: false, error: { code: "payment-required" } });
  });

  it("lets a paid company past the check (the tool then reports its own missing dependency)", async () => {
    const result = await callTool("start_close", ownerA, { period: "2026-11" }, deps(async () => {}));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).not.toBe("payment-required");
  });
});
