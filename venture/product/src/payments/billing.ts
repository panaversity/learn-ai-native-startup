// Step 37: the billing service. It meters one accepted result as one usage row
// (idempotent at two layers: our store's key and the gateway's key), keeps one
// customer per company, and builds an invoice from the caller's own rows only.
// The pricing model is configuration (pricing.ts); nothing here picks one.

import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Caller } from "../core/context.js";
import { Refused } from "../core/errors.js";
import type { Money } from "../core/money.js";
import type { CreditRecord, CreditStore } from "./credits.js";
import { ensureCustomer, type CustomerRecord, type CustomerStore } from "./customers.js";
import type { PaymentGateway, UsageReceipt } from "./gateway.js";
import { atLeastZero, subtractMoney, sumMoney, zeroMoney } from "./money.js";
import { includedUnits, unitPrice, type PricingConfig } from "./pricing.js";
import { usageIdempotencyKey, type UsageRecord, type UsageStore } from "./usage.js";

/** What a caller may report: no company, no price, no outcome of their choosing. */
export const acceptedResultInputSchema = z
  .object({
    acceptedResultId: z.string().min(1),
    /** Only a result a person accepted is billed. */
    accepted: z.boolean(),
    acceptedBy: z.string().min(1),
    acceptedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/, "An ISO instant in UTC"),
    displayName: z.string().min(1).optional(),
  })
  .strict();

export type AcceptedResultInput = z.infer<typeof acceptedResultInputSchema>;

/** The company comes from the tenant module's caller, never from the request. */
export type BillingCaller = Pick<Caller, "companyId">;

export type ReportedUsage = { usage: UsageRecord; receipt: UsageReceipt; duplicate: boolean };

export type InvoiceLine = { usageId: string; acceptedResultId: string; acceptedAt: string; unitPrice: Money; billed: Money };

export type Invoice = {
  companyId: string;
  period: string;
  currency: PricingConfig["currency"];
  acceptedResults: number;
  includedUnits: bigint;
  lines: InvoiceLine[];
  usageTotal: Money;
  creditsApplied: CreditRecord[];
  creditsTotal: Money;
  /** Credits in another currency: shown, never summed into this invoice. */
  otherCurrencyCredits: CreditRecord[];
  due: Money;
  /** Credits larger than the invoice: carried forward, not paid out. */
  creditBalance: Money;
};

export class Billing {
  private readonly inFlightUsage = new Map<string, Promise<ReportedUsage>>();
  private readonly inFlightCustomers = new Map<string, Promise<CustomerRecord>>();

  constructor(
    private readonly deps: {
      pricing: PricingConfig;
      gateway: PaymentGateway;
      customers: CustomerStore;
      usage: UsageStore;
      credits?: CreditStore;
      now: () => Date;
    },
  ) {}

  /**
   * Meters one accepted result. A retry carries the same idempotency key: it finds
   * the first row, and the gateway would also dedupe on the key, so a crash between
   * the two writes can never bill twice (an unfinished claim is reconciled, not guessed).
   */
  async reportAcceptedResult(caller: BillingCaller, rawInput: unknown): Promise<ReportedUsage> {
    const input = acceptedResultInputSchema.parse(rawInput);
    if (!input.accepted) throw new Refused("not-accepted", "Only a result a person accepted is billed.");
    const key = usageIdempotencyKey(caller.companyId, input.acceptedResultId);

    const existing = await this.deps.usage.byKey(key);
    if (existing) return this.duplicateOf(existing);

    const running = this.inFlightUsage.get(key);
    if (running) return running;
    const work = this.reportOnce(caller, input, key).finally(() => this.inFlightUsage.delete(key));
    this.inFlightUsage.set(key, work);
    return work;
  }

  private duplicateOf(usage: UsageRecord): ReportedUsage {
    return {
      usage,
      receipt: { idempotencyKey: usage.idempotencyKey, gatewayEventId: usage.gatewayEventId, recordedAt: usage.gatewayRecordedAt, duplicate: true },
      duplicate: true,
    };
  }

  private async reportOnce(caller: BillingCaller, input: AcceptedResultInput, key: string): Promise<ReportedUsage> {
    const claimed = await this.deps.usage.claim(key);
    if (!claimed) {
      const row = await this.deps.usage.byKey(key);
      if (row) return this.duplicateOf(row);
      throw new Refused("in-progress", "A report for this result is still running; retry in a moment.");
    }

    const customer = await ensureCustomer(
      { gateway: this.deps.gateway, store: this.deps.customers, now: this.deps.now, inFlight: this.inFlightCustomers },
      { companyId: caller.companyId, displayName: input.displayName ?? caller.companyId, currency: this.deps.pricing.currency },
    );
    const price = unitPrice(this.deps.pricing);
    const receipt = await this.deps.gateway.reportUsage({
      customerId: customer.gatewayCustomerId,
      metric: this.deps.pricing.unitName,
      quantity: 1n,
      idempotencyKey: key,
      occurredAt: input.acceptedAt,
      currency: price.currency,
    });

    const usage: UsageRecord = {
      id: `usage-${randomUUID()}`,
      companyId: caller.companyId,
      customerId: customer.gatewayCustomerId,
      acceptedResultId: input.acceptedResultId,
      idempotencyKey: key,
      metric: this.deps.pricing.unitName,
      quantity: 1n,
      unitPriceMinor: price.amountMinor,
      currency: price.currency,
      acceptedBy: input.acceptedBy,
      acceptedAt: input.acceptedAt,
      recordedAt: this.deps.now().toISOString(),
      gatewayEventId: receipt.gatewayEventId,
      gatewayRecordedAt: receipt.recordedAt,
    };
    await this.deps.usage.append(usage);
    return { usage, receipt, duplicate: false };
  }

  /**
   * The caller's invoice for one month, from the caller's own usage rows only.
   * Included units are applied in accepted order; credits are subtracted as
   * separate rows, never by editing a usage line.
   */
  async invoiceFor(caller: BillingCaller, period: string): Promise<Invoice> {
    if (!/^\d{4}-\d{2}$/.test(period)) throw new Refused("bad-period", "Use YYYY-MM.");
    const currency = this.deps.pricing.currency;
    const included = includedUnits(this.deps.pricing);
    const rows = (await this.deps.usage.forCompany(caller.companyId))
      .filter((row) => row.acceptedAt.slice(0, 7) === period)
      .sort((a, b) => (a.acceptedAt < b.acceptedAt ? -1 : a.acceptedAt > b.acceptedAt ? 1 : a.id < b.id ? -1 : 1));

    const lines = rows.map((row, index): InvoiceLine => {
      if (row.currency !== currency) {
        throw new Refused("mixed-currency", "Two currencies are never summed into one invoice.");
      }
      const withinIncluded = BigInt(index) < included;
      if (!withinIncluded && !this.deps.pricing.overageAllowed) {
        throw new Refused("limit-exceeded", `More than ${included} results this period and overage is off: a person must look before an invoice is made.`);
      }
      const price: Money = { amountMinor: row.unitPriceMinor, currency: row.currency };
      return {
        usageId: row.id,
        acceptedResultId: row.acceptedResultId,
        acceptedAt: row.acceptedAt,
        unitPrice: price,
        billed: withinIncluded ? zeroMoney(currency) : price,
      };
    });

    const usageTotal = sumMoney(lines.map((line) => line.billed), currency);
    const credits = this.deps.credits ? await this.deps.credits.forCompany(caller.companyId) : [];
    const inPeriod = credits.filter((credit) => credit.issuedAt.slice(0, 7) === period);
    const creditsApplied = inPeriod.filter((credit) => credit.currency === currency);
    const otherCurrencyCredits = inPeriod.filter((credit) => credit.currency !== currency);
    const creditsTotal = sumMoney(creditsApplied.map((credit) => ({ amountMinor: credit.amountMinor, currency: credit.currency })), currency);
    const afterCredits = subtractMoney(usageTotal, creditsTotal);

    return {
      companyId: caller.companyId,
      period,
      currency,
      acceptedResults: rows.length,
      includedUnits: included,
      lines,
      usageTotal,
      creditsApplied,
      creditsTotal,
      otherCurrencyCredits,
      due: atLeastZero(afterCredits),
      creditBalance: atLeastZero(subtractMoney(creditsTotal, usageTotal)),
    };
  }
}
