// Step 37: an in-memory payment gateway for the tests. No network, no keys.
// It keeps the one rule that matters most in a fake: an idempotency key bills once.

import type { GatewayCustomer, PaymentGateway, UsageReceipt, UsageReport } from "./gateway.js";

export type FakeUsageEvent = UsageReport & { gatewayEventId: string };

export type FakeGateway = PaymentGateway & {
  usageEvents(): FakeUsageEvent[];
  receipts(): UsageReceipt[];
  customerFor(companyId: string): GatewayCustomer | undefined;
};

export function fakeGateway(now: () => Date): FakeGateway {
  const customers = new Map<string, GatewayCustomer>();
  const events: FakeUsageEvent[] = [];
  const receipts = new Map<string, UsageReceipt>();
  let counter = 0;

  return {
    async ensureCustomer(input) {
      const existing = customers.get(input.companyId);
      if (existing) return existing;
      const customer = { customerId: `cus_fake_${++counter}`, companyId: input.companyId };
      customers.set(input.companyId, customer);
      return customer;
    },

    async reportUsage(report) {
      const existing = receipts.get(report.idempotencyKey);
      if (existing) return { ...existing, duplicate: true };
      if (report.quantity <= 0n) throw new Error("A usage report needs a positive quantity.");
      const receipt: UsageReceipt = {
        idempotencyKey: report.idempotencyKey,
        gatewayEventId: `evt_fake_${++counter}`,
        recordedAt: now().toISOString(),
        duplicate: false,
      };
      events.push({ ...report, gatewayEventId: receipt.gatewayEventId });
      receipts.set(report.idempotencyKey, receipt);
      return receipt;
    },

    usageEvents: () => events.map((event) => ({ ...event })),
    receipts: () => [...receipts.values()].map((receipt) => ({ ...receipt })),
    customerFor: (companyId) => customers.get(companyId),
  };
}
