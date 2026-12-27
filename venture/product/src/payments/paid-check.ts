// Step 37: the paid check, a pure function of a company's billing record and the
// time. The hook is wired into callTool (start_close), the close API and the
// monthly-close Workflow, but every deployment must pass `paidCheck` itself:
// absent means the check is not active. No Neon billing store/migration exists
// yet, so none of the shipped deployments supplies one.
//
// The rule for every state, in one place:
//   read      always allowed: the books are the customer's own records.
//   start work only when the plan is paid and within its limit.
//   trial     start while the trial's end is in the future.
//   active    start while the paid period is in the future and the limit allows.
//   past_due  read only: the last payment failed.
//   canceled  read only: a new plan is needed.

import { Refused } from "../core/errors.js";

export type SubscriptionState = "trial" | "active" | "past_due" | "canceled";

export type CompanyBilling = {
  companyId: string;
  state: SubscriptionState;
  /** ISO instants. Which field matters depends on the state; a missing one is never assumed. */
  trialEndsAt?: string;
  paidThrough?: string;
  limits?: { includedUnitsPerPeriod: bigint; usedUnits: bigint; overageAllowed: boolean };
};

export type PaidCode = "ok" | "trial" | "trial-ended" | "period-ended" | "past-due" | "canceled" | "limit-reached";

export type PaidDecision = {
  companyId: string;
  state: SubscriptionState;
  mayRead: true;
  mayStartWork: boolean;
  code: PaidCode;
  nextStep: "none" | "pay" | "update-payment-method" | "renew" | "choose-plan";
  reason: string;
};

function instant(value: string | undefined): number | null {
  if (!value) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

export function isPaid(company: CompanyBilling, now: Date): PaidDecision {
  const at = now.getTime();
  const base = { companyId: company.companyId, state: company.state, mayRead: true as const };

  switch (company.state) {
    case "trial": {
      const ends = instant(company.trialEndsAt);
      if (ends === null) {
        return { ...base, mayStartWork: false, code: "trial-ended", nextStep: "choose-plan", reason: "No trial end is recorded, so the trial cannot be trusted: choose a plan to start new work." };
      }
      if (at >= ends) {
        return { ...base, mayStartWork: false, code: "trial-ended", nextStep: "choose-plan", reason: "The trial has ended: reading stays open, new work needs a plan." };
      }
      return { ...base, mayStartWork: true, code: "trial", nextStep: "none", reason: "The trial is running." };
    }
    case "active": {
      const paidThrough = instant(company.paidThrough);
      if (paidThrough === null) {
        return { ...base, mayStartWork: false, code: "period-ended", nextStep: "renew", reason: "No paid period is recorded, so the plan cannot be trusted: renew to start new work." };
      }
      if (at >= paidThrough) {
        return { ...base, mayStartWork: false, code: "period-ended", nextStep: "renew", reason: "The paid period has ended: reading stays open, new work waits for a renewal." };
      }
      const limits = company.limits;
      if (limits && limits.usedUnits >= limits.includedUnitsPerPeriod && !limits.overageAllowed) {
        return { ...base, mayStartWork: false, code: "limit-reached", nextStep: "choose-plan", reason: "This period's included work is used up and overage is off." };
      }
      return { ...base, mayStartWork: true, code: "ok", nextStep: "none", reason: "Paid and within the plan." };
    }
    case "past_due":
      return { ...base, mayStartWork: false, code: "past-due", nextStep: "update-payment-method", reason: "The last payment failed: reading stays open, new work waits for a working payment method." };
    case "canceled":
      return { ...base, mayStartWork: false, code: "canceled", nextStep: "choose-plan", reason: "The plan is canceled: reading stays open, new work needs a new plan." };
  }
}

/** The guard a route, a tool or a Workflow start calls: it throws instead of starting unpaid work. */
export function assertMayStartWork(company: CompanyBilling, now: Date): PaidDecision {
  const decision = isPaid(company, now);
  if (!decision.mayStartWork) {
    throw new Refused("payment-required", `${decision.reason} Next: ${decision.nextStep}.`);
  }
  return decision;
}
