// Step 37: billing, written before the code that makes it pass.
// The five billing tests the step names (a to e), then the smaller rules behind them.
// All companies, people and amounts are made up; the gateway is a fake with no network.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Billing, acceptedResultInputSchema } from "../../src/payments/billing.js";
import { memoryCreditStore, memoryDisputeStore, openDispute, resolveDispute } from "../../src/payments/credits.js";
import { memoryCustomerStore } from "../../src/payments/customers.js";
import { fakeGateway } from "../../src/payments/fake-gateway.js";
import { assertMayStartWork, isPaid, type CompanyBilling } from "../../src/payments/paid-check.js";
import { openPaymentLink, paymentLinkRequestSchema, paymentPageRequestSchema, signPaymentLink } from "../../src/payments/payment-link.js";
import { pricingConfigSchema } from "../../src/payments/pricing.js";
import { memoryUsageStore } from "../../src/payments/usage.js";
import { formatMoney } from "../../src/core/money.js";
import { Refused } from "../../src/core/errors.js";

const now = () => new Date("2026-12-21T10:00:00Z");
const callerA = { companyId: "company-a" };
const callerB = { companyId: "company-b" };

// Made-up configuration for the tests, not a pricing decision: every field is required,
// and the code has no default for any of them.
const pricing = pricingConfigSchema.parse({
  planId: "test-plan",
  shape: "usage",
  currency: "PKR",
  unitName: "accepted result",
  unitPriceMinor: "300000", // PKR 3,000.00
  includedUnits: "5",
  overageAllowed: true,
});

const acceptedResult = {
  acceptedResultId: "result-1",
  accepted: true,
  acceptedBy: "owner-a",
  acceptedAt: "2026-12-02T10:00:00Z",
};

function setup() {
  const gateway = fakeGateway(now);
  const customers = memoryCustomerStore();
  const usage = memoryUsageStore();
  const credits = memoryCreditStore();
  const disputes = memoryDisputeStore();
  const billing = new Billing({ pricing, gateway, customers, usage, credits, now });
  return { gateway, customers, usage, credits, disputes, billing };
}

async function refusalOf(promise: Promise<unknown>): Promise<Refused> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof Refused) return error;
    throw error;
  }
  throw new Error("Expected a refusal, but the call succeeded.");
}

describe("the five billing tests", () => {
  it("a. a retried usage report does not double bill (idempotency)", async () => {
    const { billing, usage, gateway } = setup();
    const first = await billing.reportAcceptedResult(callerA, acceptedResult);
    const retry = await billing.reportAcceptedResult(callerA, acceptedResult);
    // Two concurrent first reports of the same result: both get the one row, one charge.
    const concurrent = await Promise.all([
      billing.reportAcceptedResult(callerA, { ...acceptedResult, acceptedResultId: "result-2" }),
      billing.reportAcceptedResult(callerA, { ...acceptedResult, acceptedResultId: "result-2" }),
    ]);

    expect(retry.usage.id).toBe(first.usage.id);
    expect(retry.receipt.gatewayEventId).toBe(first.receipt.gatewayEventId);
    expect(concurrent[0]!.usage.id).toBe(concurrent[1]!.usage.id);
    expect(await usage.forCompany("company-a")).toHaveLength(2);
    // The fake gateway saw each key once: one charge, however many times it was sent.
    expect(gateway.usageEvents()).toHaveLength(2);
  });

  it("b. an unpaid or canceled company cannot start a job, but can still read", async () => {
    const moment = now();
    const base = { companyId: "company-a" };
    const canStart: CompanyBilling[] = [
      { ...base, state: "active", paidThrough: "2027-01-01T00:00:00Z" },
      { ...base, state: "trial", trialEndsAt: "2026-12-28T00:00:00Z" },
    ];
    const cannotStart: CompanyBilling[] = [
      { ...base, state: "past_due" },
      { ...base, state: "canceled" },
      { ...base, state: "trial", trialEndsAt: "2026-12-01T00:00:00Z" },
      { ...base, state: "active", paidThrough: "2026-12-01T00:00:00Z" },
      { ...base, state: "active" },
      { ...base, state: "active", paidThrough: "2027-01-01T00:00:00Z", limits: { includedUnitsPerPeriod: 10n, usedUnits: 10n, overageAllowed: false } },
    ];
    for (const company of canStart) {
      expect(isPaid(company, moment).mayStartWork).toBe(true);
      expect(isPaid(company, moment).mayRead).toBe(true);
      assertMayStartWork(company, moment);
    }
    for (const company of cannotStart) {
      const decision = isPaid(company, moment);
      expect(decision.mayStartWork).toBe(false);
      expect(decision.mayRead).toBe(true); // the books are the customer's: reading stays open
      expect(() => assertMayStartWork(company, moment)).toThrowError(Refused);
    }
  });

  it("c. company A's usage and customer data are never visible to company B", async () => {
    const { billing, usage, customers } = setup();
    await billing.reportAcceptedResult(callerA, acceptedResult);
    await billing.reportAcceptedResult(callerB, { ...acceptedResult, acceptedResultId: "result-b" });

    expect((await usage.forCompany("company-a")).map((row) => row.acceptedResultId)).toEqual(["result-1"]);
    expect((await usage.forCompany("company-b")).map((row) => row.acceptedResultId)).toEqual(["result-b"]);
    const customerA = await customers.forCompany("company-a");
    const customerB = await customers.forCompany("company-b");
    expect(customerA?.gatewayCustomerId).toBeTruthy();
    expect(customerA?.gatewayCustomerId).not.toBe(customerB?.gatewayCustomerId);

    const invoiceA = await billing.invoiceFor(callerA, "2026-12");
    expect(invoiceA.lines.map((line) => line.acceptedResultId)).toEqual(["result-1"]);
    // The caller's company decides, never an input: a company id in the body is refused.
    expect(acceptedResultInputSchema.safeParse({ ...acceptedResult, companyId: "company-b" }).success).toBe(false);
  });

  it("d. a credit is recorded as a new row and the original usage is unchanged", async () => {
    const { billing, usage, credits, disputes } = setup();
    // Six accepted results, five included: the sixth is the one billed at PKR 3,000.00.
    for (let index = 1; index <= 6; index++) {
      await billing.reportAcceptedResult(callerA, { ...acceptedResult, acceptedResultId: `result-${index}`, acceptedAt: `2026-12-02T10:00:0${index}Z` });
    }
    const target = (await usage.forCompany("company-a")).find((row) => row.acceptedResultId === "result-6")!;
    const usageBefore = await usage.forCompany("company-a");
    const invoiceBefore = await billing.invoiceFor(callerA, "2026-12");
    expect(invoiceBefore.due.amountMinor).toBe(300000n);

    const dispute = await openDispute(disputes, {
      companyId: "company-a",
      usageId: target.id,
      reason: "The result was wrong",
      openedBy: "owner-a",
      now,
    });
    const resolved = await resolveDispute(
      { disputes, credits, now },
      {
        companyId: "company-a",
        disputeId: dispute.id,
        outcome: "upheld",
        reason: "The reviewer agreed the result was wrong",
        decidedBy: "owner-a",
        amountMinor: 300000n,
        currency: "PKR",
      },
    );

    expect(resolved.state).toBe("upheld");
    expect(await usage.forCompany("company-a")).toEqual(usageBefore); // the original never edited
    const creditRows = await credits.forCompany("company-a");
    expect(creditRows).toHaveLength(1);
    expect(creditRows[0]).toMatchObject({ usageId: target.id, disputeId: dispute.id, amountMinor: 300000n });
    // The stores are append-only: no update and no delete exists to rewrite history.
    expect(Object.keys(credits).sort()).toEqual(["append", "forCompany"]);
    expect(Object.keys(disputes).sort()).toEqual(["append", "forCompany"]);
    // The credit shows on the invoice as a subtraction, not as a changed usage line.
    const invoiceAfter = await billing.invoiceFor(callerA, "2026-12");
    expect(invoiceAfter.lines).toEqual(invoiceBefore.lines);
    expect(invoiceAfter.creditsTotal.amountMinor).toBe(300000n);
    expect(invoiceAfter.due.amountMinor).toBe(invoiceBefore.due.amountMinor - 300000n);
    // One dispute is decided once: a second resolution is refused.
    const second = await refusalOf(
      resolveDispute(
        { disputes, credits, now },
        { companyId: "company-a", disputeId: dispute.id, outcome: "rejected", reason: "Changed my mind", decidedBy: "owner-a", amountMinor: 300000n, currency: "PKR" },
      ),
    );
    expect(second.code).toBe("already-decided");
  });

  it("e. no card data is accepted anywhere in the payment-link module", () => {
    const cardish = { cardNumber: "placeholder-not-a-number", cvc: "000", expiryMonth: "00", expiryYear: "0000" };
    const base = { companyId: "company-a", purpose: "pay", baseUrl: "https://ledger.example" };
    expect(paymentLinkRequestSchema.safeParse(base).success).toBe(true);
    expect(paymentLinkRequestSchema.safeParse({ ...base, ...cardish }).success).toBe(false);
    expect(paymentPageRequestSchema.safeParse({ token: "token" }).success).toBe(true);
    expect(paymentPageRequestSchema.safeParse({ token: "token", ...cardish }).success).toBe(false);
    expect(() => signPaymentLink({ secret: "test-secret", request: { ...base, ...cardish }, now: now() })).toThrow();
    // And the module's code has no card field at all: comments and strings are stripped
    // first, so this reads identifiers and types, not prose.
    const source = readFileSync(new URL("../../src/payments/payment-link.ts", import.meta.url), "utf8");
    const code = source
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "")
      .replace(/`[^`]*`/g, "``")
      .replace(/"[^"]*"/g, '""')
      .replace(/'[^']*'/g, "''");
    expect(code).not.toMatch(/\b(card|cvc|cvv|pan|securitycode|expiry)\w*/i);
  });
});

describe("more billing rules behind the five", () => {
  it("never charges a rejected result, and records nothing for it", async () => {
    const { billing, usage, gateway } = setup();
    const refusal = await refusalOf(billing.reportAcceptedResult(callerA, { ...acceptedResult, accepted: false }));
    expect(refusal.code).toBe("not-accepted");
    expect(await usage.forCompany("company-a")).toEqual([]);
    expect(gateway.usageEvents()).toEqual([]);
  });

  it("keeps one customer per company, and exact money in minor units", async () => {
    const { billing, customers, gateway, usage } = setup();
    const first = await billing.reportAcceptedResult(callerA, acceptedResult);
    const second = await billing.reportAcceptedResult(callerA, { ...acceptedResult, acceptedResultId: "result-2" });
    expect(second.usage.customerId).toBe(first.usage.customerId);
    expect(await customers.forCompany("company-a")).toBeTruthy();
    expect(gateway.customerFor("company-a")).toBeTruthy();

    for (let index = 3; index <= 7; index++) {
      await billing.reportAcceptedResult(callerA, { ...acceptedResult, acceptedResultId: `result-${index}` });
    }
    // Seven accepted results, five included, two at PKR 3,000.00 = PKR 6,000.00.
    const invoice = await billing.invoiceFor(callerA, "2026-12");
    expect(invoice.lines).toHaveLength(7);
    expect(invoice.usageTotal.amountMinor).toBe(600000n);
    expect(formatMoney(invoice.usageTotal)).toBe("PKR 6000.00");
    expect((await usage.forCompany("company-a")).every((row) => row.currency === "PKR")).toBe(true);
  });

  it("refuses an invoice past the included units when overage is not allowed", async () => {
    const gateway = fakeGateway(now);
    const billing = new Billing({
      pricing: { ...pricing, overageAllowed: false },
      gateway,
      customers: memoryCustomerStore(),
      usage: memoryUsageStore(),
      now,
    });
    for (let index = 1; index <= 6; index++) {
      await billing.reportAcceptedResult(callerA, { ...acceptedResult, acceptedResultId: `result-${index}` });
    }
    const refusal = await refusalOf(billing.invoiceFor(callerA, "2026-12"));
    expect(refusal.code).toBe("limit-exceeded");
  });

  it("pricing is required configuration: every field is checked and none has a default", () => {
    expect(pricingConfigSchema.safeParse({ ...pricing, shape: "per-customer" }).success).toBe(false);
    expect(pricingConfigSchema.safeParse({ ...pricing, unitPriceMinor: "9.99" }).success).toBe(false);
    expect(pricingConfigSchema.safeParse({ ...pricing, unitPriceMinor: undefined }).success).toBe(false);
    for (const shape of ["seat", "organization", "subscription", "usage"]) {
      expect(pricingConfigSchema.safeParse({ ...pricing, shape }).success).toBe(true);
    }
  });

  it("the payment link is signed, expiring and points at our own page", () => {
    const link = signPaymentLink({ secret: "test-secret", request: { companyId: "company-a", purpose: "pay", baseUrl: "https://ledger.example" }, now: now() });
    expect(link.url.startsWith("https://ledger.example/pay?token=")).toBe(true);
    const opened = openPaymentLink({ secret: "test-secret", token: link.token, now: now() });
    expect(opened).toMatchObject({ companyId: "company-a", purpose: "pay" });
    expect(() => openPaymentLink({ secret: "test-secret", token: link.token, now: new Date("2026-12-21T11:00:00Z") })).toThrowError(Refused);
    expect(() => openPaymentLink({ secret: "another-secret", token: link.token, now: now() })).toThrowError(Refused);
  });
});
