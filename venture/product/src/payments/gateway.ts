// Step 37: the payment gateway port. A processor (Stripe in test mode first) sits
// behind this interface; the fake in fake-gateway.ts is what the tests use, with
// no network. Amounts are integer minor units; the currency is on the price, not here.

import type { Currency } from "../core/money.js";

export type GatewayCustomer = { customerId: string; companyId: string };

export type UsageReport = {
  customerId: string;
  /** The meter's name: the plan's unit, for example "accepted result". */
  metric: string;
  quantity: bigint;
  /** The key the gateway dedupes on: the same key never bills twice. */
  idempotencyKey: string;
  occurredAt: string;
  currency: Currency;
};

export type UsageReceipt = {
  idempotencyKey: string;
  gatewayEventId: string;
  recordedAt: string;
  /** True when the gateway already had this key: nothing new was billed. */
  duplicate: boolean;
};

export interface PaymentGateway {
  /** One customer per company: a second call returns the same one. */
  ensureCustomer(input: { companyId: string; displayName: string }): Promise<GatewayCustomer>;
  /** Report accepted work. A retry with the same key returns the first receipt. */
  reportUsage(report: UsageReport): Promise<UsageReceipt>;
}
