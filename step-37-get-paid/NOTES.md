# Step 37 - Get Paid: notes

**Done when (draft written with my AI from the step README - confirm or rewrite in your own words):** Stripe test mode works end to end for my plans - accepted results are metered with idempotency so none is charged twice, the paid check refuses new work for unpaid companies, disputes and credits behave as specified, one company's usage never appears on another's invoice, the four tests pass, and `pricing.md`, `order-form.md`, `terms.md`, `renewal.md` and `payments-from-abroad.md` are written.

## What was built

This first session built the payments **library** in `venture/product/src/payments/` and its tests. Nothing was wired at that point; **update 22 Dec 2026:** the paid check is now wired into the registry, the close API and the Workflow (see "Applied 22 Dec 2026" near the end of this file). Nothing was deployed.

| File | What it does |
| --- | --- |
| `src/payments/money.ts` | Exact minor-unit operations on the core `Money` (bigint + currency): multiply, subtract, sum, clamp, and the safe JSON integer. No float. |
| `src/payments/pricing.ts` | The pricing configuration: plan id, shape (seat / organization / subscription / usage), currency, unit name, unit price, included units, overage. **Every field required, no default, no model chosen**; `loadPricing` reads `PRICING_*` env keys and names the missing ones. |
| `src/payments/gateway.ts` | The `PaymentGateway` port: `ensureCustomer`, `reportUsage` with an idempotency key. |
| `src/payments/fake-gateway.ts` | The in-memory gateway for tests: no network, no keys, a repeated key returns the first receipt. |
| `src/payments/stripe-gateway.ts` | The Stripe adapter **skeleton**: test mode only (a live key is refused), no network code at all, TODO placeholders for `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` and `STRIPE_PRICE_ID` as Worker secrets. Not called by any test, not wired. |
| `src/payments/customers.ts` | One customer record per company (company -> gateway customer), with an in-process in-flight map. |
| `src/payments/usage.ts` | The append-only usage row per accepted result, and the store's one-time key claim. |
| `src/payments/billing.ts` | `Billing.reportAcceptedResult` (meters only an accepted result, idempotent) and `Billing.invoiceFor` (the caller's own rows, included units, credits). |
| `src/payments/paid-check.ts` | The pure `isPaid(company, now)` for trial / active / past_due / canceled, and `assertMayStartWork`. |
| `src/payments/payment-link.ts` | A signed, expiring link to **our own** page, the MCP URL-mode elicitation shape, the fallback text, and strict schemas that accept only a company/purpose/base URL or a token. |
| `src/payments/credits.ts` | Append-only dispute events and credit rows; a credit points at the usage row and never edits it. |
| `src/payments/index.ts` | The module's public surface. |
| `test/payments/billing.test.ts` | The five billing tests (a-e) plus eight smaller rules: 10 tests in all. |

Documents drafted in `venture/docs/`: `pricing.md` (options only, the decision left blank),
`order-form.md`, `terms.md`, `renewal.md`, `payments-from-abroad.md` (questions only), and the
design in `venture/product/docs/payments.md`.

## The tests: red first, then green

Written before the code (the only implementation file at that moment was none):

```text
$ npx vitest run test/payments

 FAIL  test/payments/billing.test.ts [ test/payments/billing.test.ts ]
Error: Cannot find module '../../src/payments/billing.js' imported from .../test/payments/billing.test.ts

 Test Files  1 failed (1)
      Tests  no tests
```

After the implementation:

```text
$ npx vitest run test/payments

 Test Files  1 passed (1)
      Tests  10 passed (10)
```

Honest note: the red run was a missing-module failure, so it proves the suite did not pass
before the code, not that each individual guard turns its own test red.

## The five tests, and the rule each one pins

- **a. Idempotency:** the same accepted result reported again (and two concurrent first reports)
  gives one usage row and one gateway charge.
- **b. The paid check:** active and trial can start; past_due, canceled, an ended trial, an ended
  period, a missing period and a reached limit cannot - and every state can still read.
- **c. Tenant isolation:** company A's usage, customer and invoice lines never appear for B; a
  company id in the input is refused.
- **d. Credits:** an upheld dispute adds a credit row; the usage rows are byte-for-byte unchanged;
  the invoice subtracts the credit; the stores have no update or delete; a second decision is refused.
- **e. No card data:** the payment-link schemas reject card-like fields, and a scan of the module's
  code (comments and strings stripped) finds no card-like identifier.

## Honest limits

- **The gateway is a fake.** No Stripe sandbox was called; no product, price, meter, customer or
  webhook exists. The Stripe adapter is a skeleton that throws.
- **Nothing is deployed**, no migration was run, and no real account was touched. No real key or
  card data exists anywhere.
- The stores are in memory, shaped like tables. The Neon adapters and migrations are not written.
- The payment page itself (HTML, sign-in, the gateway's form) is not built: only the signed link and
  the elicitation shape.
- The invoice applies included units and credits at read time from the configuration and the credit
  rows. A real invoice is frozen when issued; that is not built.
- One customer per company is enforced in-process (an in-flight map) plus the store's one-row rule;
  that is not a distributed lock.
- A crash between the gateway report and the usage append leaves a claimed key with no row. It is
  settled by reconciling against the gateway's events (which hold the same key), never guessed.
- A crash between a dispute's decided event and its credit row leaves a decided dispute with no
  credit row; the `creditId` in the event makes it findable. In Postgres both rows go in one transaction.
- The dispute and credit path is not exposed by any tool or route yet.

## Changes to shared files (APPLIED 22 Dec 2026)

*Applied: see "Applied 22 Dec 2026 (the paid check is now wired)" near the end of this file. The original proposal is kept below for history.*

I did not edit any shared file at the time. These are the exact diffs I propose; the first two wire the paid
check into the one tool choke point and the direct Workflow start.

### 1. `venture/product/src/tools/registry.ts`

```diff
 export type ToolDeps = {
   door: Door;
   caseFile: CaseFile;
   approvals: ApprovalService;
   now: () => Date;
   screens?: ScreenDeps;
   tasks?: Tasks;
   confirmations?: ConfirmationService;
   search?: SearchService;
   skills?: SkillsService;
+  /** The paid check, set by the deployment; absent means it is not wired yet. */
+  paidCheck?: (caller: Caller) => Promise<void>;
 };
```

```diff
   if (!can(caller.role, tool.action)) {
     return { ok: false, error: { code: "forbidden", message: `The ${caller.role} role may not ${tool.action}.`, next: "Ask an owner for a role that may." } };
   }
+  // Starting work is the one place that costs money to serve: check it once here,
+  // so the worker, the MCP server and the public API all get the same rule.
+  if (tool.action === "start_close" && deps.paidCheck) {
+    try {
+      await deps.paidCheck(caller);
+    } catch (error) {
+      if (error instanceof Refused) {
+        return { ok: false, error: { code: error.code, message: error.message, next: "Pay or renew through the payment link, then start again." } };
+      }
+      throw error;
+    }
+  }
   const input = tool.input.safeParse(rawInput);
```

### 2. `venture/product/src/workflow/close-api.ts`

```diff
 export type CloseApiDeps = {
   binding: CloseWorkflowBinding;
   // The demo runs only when this is exactly "staging"; anything else is refused.
   demoMode: string | undefined;
   sessionSecret: string;
   memberships: MembershipStore;
   approvals: {
     decide(token: string, decision: "approved" | "rejected", signedInUserId: string): Promise<{ companyId: string; intentId: string }>;
   };
   now: () => Date;
+  /** The paid check, set by the deployment: refuses an unpaid company before a Workflow starts. */
+  paidCheck?: (caller: CloseCaller) => Promise<void>;
 };
```

```diff
       const period = String(body.period ?? "");
       if (!PERIOD.test(period)) throw new Refused("bad-period", "period (YYYY-MM) is required.");
+      await deps.paidCheck?.(caller);
       const id = platformId(caller.companyId, period);
```

### 3. `venture/product/src/workflow/monthly-close.ts` (the deepest guard)

```diff
   async start(companyId: string, period: string, actor?: { userId: string }): Promise<CloseState> {
     const processId = this.processId(companyId, period);
+    if (this.deps.paidCheck) await this.deps.paidCheck(companyId);
     let state = await this.deps.store.load(processId);
```

with `paidCheck?: (companyId: string) => Promise<void>` added to `MonthlyClose`'s deps type.

### 4. `venture/product/src/mcp/server.ts` (payment by elicitation)

Not a small exact diff: the server has no elicitation reply shape yet. The design is that when
`callTool` returns `{ ok: false, error: { code: "payment-required" } }`, the connector answers with
`paymentElicitation(link)` in URL mode, and every other face returns `paymentFallbackText(link)`.
It needs the deployment to build the link (secret + base URL + the caller's company), which is not
built either.

## Where the paid check should be called

1. `src/tools/registry.ts` -> `callTool`, for `start_close`: covers the worker, MCP and the public API (proposed diff 1).
2. `src/workflow/close-api.ts` -> `/close/start`, before `binding.create` (proposed diff 2).
3. `src/workflow/monthly-close.ts` -> `start`, before the first step (proposed diff 3).
4. `src/mcp/server.ts` -> the `payment-required` refusal becomes a URL-mode elicitation (outline 4).

Reading is never blocked: the paid check always allows it.

## Human tasks (founder)

- [ ] **Stripe sandbox and keys:** create or use a Stripe test-mode account, put `STRIPE_SECRET_KEY` (test), `STRIPE_WEBHOOK_SECRET` and `STRIPE_PRICE_ID` in `.dev.vars` (git-ignored) and as Worker secrets when deployed. Never in a file in the repo.
- [x] **Pricing decision (22 Dec 2026):** subscription per shop, PKR 2,500 a month, one closed month included, no overage; `venture/docs/pricing.md` filled and the decision-log row added. Billing records in Neon still need their table (migration) and the deployment's `paidCheck`.
- [ ] **Lawyer read:** `order-form.md`, `terms.md`, `renewal.md`, `payments-from-abroad.md` (every `[lawyer]` mark).
- [ ] **Bank / tax adviser:** answer the OPEN questions in `payments-from-abroad.md`, with sources and dates.
- [ ] **Practice questions:** answer the ten in `step-37-get-paid/README.md` yourself first, then record the score and missed domains.
- [ ] **Reflection:** three lines in your own words.
- [ ] **Gilsdorf grades** with their evidence.
- [ ] **Commit and tag:** review the diff, commit, tag `step-37-done`, push - in GitHub Desktop.

## Founder to write

### Practice questions

Practice: 10 of 10 (1 B, 2 C, 3 A, 4 A D, 5 B, 6 D, 7 B, 8 C, 9 A, 10 D)
Missed: none

Answered on 21 Dec 2026, without AI help; marked afterwards by the practice-questions script.

### Reflection

1. I learned that monetization should be connected directly to actual product usage. Usage records, payment checks, plans, credits, and order forms help create a reliable billing system.
2. The challenging part was understanding how to prevent unpaid usage. I understood the importance of checking payment authorization on every relevant call instead of trusting a previous payment check.
3. I will explore usage-based billing, payment verification, credit systems, and subscription management.

### Gilsdorf grades

_founder to write: each grade with its evidence._

### Decision log row

_founder to write: the pricing decision (model, unit, price, limits) with the options weighed and who decided._

## Applied 22 Dec 2026 (the paid check is now wired)

- `src/tools/registry.ts`: `ToolDeps.paidCheck` and one call in `callTool` for the `start_close` action - the worker, the MCP server and the public API all get the same rule. An unpaid company gets `payment-required` before the tool runs.
- `src/workflow/close-api.ts`: `paidCheck` in its deps, called before the Workflow starts.
- `src/workflow/monthly-close.ts`: `paidCheck` in its deps, called at the start of `start()` - the deepest guard.
- `test/tools/paid-check.test.ts`: 2 tests (unpaid refused with `payment-required`; paid passes the check). `test/workflow` and `test/close-api` still pass: 21 in all, typecheck clean.
- Still the founder's: a Stripe (or local) sandbox, the pricing decision, and a real gateway - the Stripe adapter is still a skeleton that throws.

## What I would do differently

**Draft written with my AI from this step's notes - confirm or rewrite in your own words.**

If I did this step again, I would create the Stripe test-mode account and keys first, because the gateway is still a fake and the Stripe adapter is a skeleton that throws. I would make the pricing decision before writing the pricing config, since every field is required with no default and the decision is still blank. I would also have a lawyer read the order form, terms and renewal documents and answer the open questions in `payments-from-abroad.md` with a bank or tax adviser before any customer sees them.
