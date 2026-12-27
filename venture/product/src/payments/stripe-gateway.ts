// Step 37: the Stripe adapter, a SKELETON. Test mode only: a key that is not a
// test key is refused before anything else happens. It is not wired to anything
// and no test calls it, so it makes no network call at all in this step.
//
// Keys never live in a file: at deploy time they are Worker secrets, read from env.

import { Refused } from "../core/errors.js";
import type { GatewayCustomer, PaymentGateway, UsageReceipt, UsageReport } from "./gateway.js";

export type StripeConfig = {
  /** TODO: set the Worker secret STRIPE_SECRET_KEY (test mode, sk_test_...). */
  secretKey?: string;
  /** TODO: set the Worker secret STRIPE_WEBHOOK_SECRET for the test-mode endpoint. */
  webhookSecret?: string;
  /** TODO: set the Worker secret STRIPE_PRICE_ID: the test-mode price created from pricing.md. */
  priceId?: string;
};

function notBuilt(what: string): Error {
  return new Error(`stripe-adapter-not-built: ${what} is a skeleton in this step; it makes no network call.`);
}

export class StripeGateway implements PaymentGateway {
  constructor(private readonly config: StripeConfig) {}

  /** Test mode only, fail closed: no key and a live key are both refused, never used. */
  private testModeKey(): string {
    const key = this.config.secretKey;
    if (!key) throw new Refused("not-configured", "Stripe is not configured: set STRIPE_SECRET_KEY as a Worker secret.");
    if (!key.startsWith("sk_test_")) throw new Refused("live-key-refused", "This step runs in Stripe test mode only: a live key is refused.");
    return key;
  }

  async ensureCustomer(input: { companyId: string; displayName: string }): Promise<GatewayCustomer> {
    this.testModeKey();
    // TODO: POST /v1/customers with metadata.companyId = input.companyId and
    // Idempotency-Key customer:<companyId>; save the returned id as this company's customer.
    throw notBuilt("ensureCustomer");
  }

  async reportUsage(report: UsageReport): Promise<UsageReceipt> {
    this.testModeKey();
    // TODO: send one meter event (event_name from the meter, report.customerId,
    // report.quantity) with report.idempotencyKey as Stripe's identifier; return the event id.
    throw notBuilt("reportUsage");
  }

  /** TODO: verify the Stripe-Signature header over the raw body with webhookSecret, then
   *  map subscription.updated / invoice.paid / invoice.payment_failed to the paid check's state. */
  verifyWebhook(_body: string, _signature: string): boolean {
    this.testModeKey();
    throw notBuilt("verifyWebhook");
  }
}
