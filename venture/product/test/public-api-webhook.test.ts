import { describe, expect, it } from "vitest";
import { deliverWebhook, signWebhook, verifyWebhook } from "../src/api/public-api.js";

describe("webhook secret fail-closed (R8w)", () => {
  const body = JSON.stringify({ id: "ev-1", type: "close.ready" });

  it("rejects a missing/empty secret for signing", () => {
    expect(() => signWebhook("", body)).toThrow(/secret/i);
  });

  it("rejects a whitespace-only secret for signing", () => {
    expect(() => signWebhook("   ", body)).toThrow(/secret/i);
  });

  it("fails closed on verification when secret is missing/empty", () => {
    expect(verifyWebhook("", body, "deadbeef")).toBe(false);
  });

  it("fails closed on verification when secret is whitespace-only", () => {
    expect(verifyWebhook("   ", body, "deadbeef")).toBe(false);
  });

  it("still signs and verifies with a valid non-empty secret", () => {
    const signature = signWebhook("whsec_test", body);
    expect(typeof signature).toBe("string");
    expect(signature.length).toBeGreaterThan(10);
    expect(verifyWebhook("whsec_test", body, signature)).toBe(true);
  });

  it("rejects an invalid signature with a valid secret", () => {
    signWebhook("whsec_test", body);
    expect(verifyWebhook("whsec_test", body, "not-the-signature")).toBe(false);
  });

  it("refuses delivery when the webhook secret is missing/invalid", async () => {
    const event = { id: "ev-1", type: "close.ready", companyId: "company-a", payload: {}, at: "2026-12-20T10:00:00Z" };
    let sent = 0;
    await expect(
      deliverWebhook(event, {
        secret: "",
        sender: async () => {
          sent += 1;
          return { status: 200 };
        },
        delivered: { has: async () => false, mark: async () => {} },
        url: "https://customer.example/hook",
        now: () => new Date("2026-12-20T10:00:00Z"),
      }),
    ).rejects.toThrow(/secret/i);
    expect(sent).toBe(0);
  });
});
