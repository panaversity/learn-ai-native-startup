// Step 37: one customer record per company. The record maps our company id to the
// gateway's customer id; the company always comes from the caller, never from input.

import { randomUUID } from "node:crypto";
import type { Currency } from "../core/money.js";
import type { PaymentGateway } from "./gateway.js";

export type CustomerRecord = {
  id: string;
  companyId: string;
  gatewayCustomerId: string;
  displayName: string;
  currency: Currency;
  createdAt: string;
};

export interface CustomerStore {
  /** One row per company: an existing row is returned, never replaced. */
  createIfAbsent(record: CustomerRecord): Promise<CustomerRecord>;
  forCompany(companyId: string): Promise<CustomerRecord | undefined>;
}

export function memoryCustomerStore(): CustomerStore {
  const rows = new Map<string, CustomerRecord>();
  return {
    async createIfAbsent(record) {
      const existing = rows.get(record.companyId);
      if (existing) return structuredClone(existing);
      rows.set(record.companyId, structuredClone(record));
      return record;
    },
    async forCompany(companyId) {
      const row = rows.get(companyId);
      return row ? structuredClone(row) : undefined;
    },
  };
}

/**
 * The customer for a company, created at the gateway once. The in-flight map stops
 * two concurrent first calls from creating two gateway customers in this process;
 * across processes the store's one-row-per-company rule is the guard (documented).
 */
export async function ensureCustomer(
  deps: { gateway: PaymentGateway; store: CustomerStore; now: () => Date; inFlight?: Map<string, Promise<CustomerRecord>> },
  input: { companyId: string; displayName: string; currency: Currency },
): Promise<CustomerRecord> {
  const existing = await deps.store.forCompany(input.companyId);
  if (existing) return existing;
  const running = deps.inFlight?.get(input.companyId);
  if (running) return running;
  const work = (async () => {
    const customer = await deps.gateway.ensureCustomer({ companyId: input.companyId, displayName: input.displayName });
    return deps.store.createIfAbsent({
      id: `customer-${randomUUID()}`,
      companyId: input.companyId,
      gatewayCustomerId: customer.customerId,
      displayName: input.displayName,
      currency: input.currency,
      createdAt: deps.now().toISOString(),
    });
  })();
  deps.inFlight?.set(input.companyId, work);
  try {
    return await work;
  } finally {
    deps.inFlight?.delete(input.companyId);
  }
}
