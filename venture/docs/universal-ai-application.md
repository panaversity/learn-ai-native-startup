# My product against the five tests

Written with my AI on 22 Dec 2026, from `docs/universal-ai-application.md` (the academy's guide).
Each test has its evidence, and every test I do not pass is named with the plan to pass it.

## Summary

| # | Test | Verdict today |
| --- | --- | --- |
| 1 | Works where customers work (Claude and ChatGPT) | **NOT PASSED** (API-level only) |
| 2 | Works on its own (the AI Worker, no AI app open) | **PARTLY** (runs on staging; no customer) |
| 3 | One core behind both faces | **PASSED** |
| 4 | You own it (logic, knowledge, data, customers on my accounts) | **PARTLY** (infrastructure is rented) |
| 5 | Safe for every company, in every channel | **PARTLY** (tenant suite passes; channels not all live) |

## 1. Works where customers work - NOT PASSED

The connector answers over `/mcp` on staging and its tools are tested, including cross-tenant and
injection attempts. But **no host has run it**: there are no `claude.png` / `chatgpt.png`, the
deployed staging connector uses demo sessions and a static demo key, and real OAuth through Better
Auth is built on Neon but not deployed.

Plan: deploy the Better Auth Worker, set OAuth for the connector, run it in Claude and ChatGPT, save
the screenshots. Evidence: `step-21` and `step-34` NOTES, `../product/docs/client-matrix.md` (cells
UNCONFIRMED).

## 2. Works on its own - PARTLY

The standalone worker runs on `ledger-desk-pi-staging` with a real model, and a real job was priced
(3,594 input + 164 output tokens, $0.0011445). Approvals go through signed links, not an AI app.
But it serves no real customer, production is not deployed, and the accuracy is not chargeable yet.

Plan: one real pilot month on production. Evidence: `step-18` NOTES, `traction.md`.

## 3. One core - PASSED

Both faces call one registry (`../product/src/tools/registry.ts`), one role table
(`../product/src/core/roles.ts`) and one database. A test proves the registry is shared. Evidence:
`../product/test/mcp.test.ts`, `step-21` NOTES.

## 4. You own it - PARTLY

The code, the knowledge (20 rules), the data model and the customer relationship are mine. The
infrastructure is rented: Cloudflare Workers and Neon are the founder's accounts, but they are vendors,
not property, and a model provider can be changed only by rerunning the evals.

Plan: keep the port and adapter design (it exists), and record where each asset lives in
`story/data-room.md`.

## 5. Safe for every company, in every channel - PARTLY

Every product call passes one tenant module and forced row-level security; the cross-tenant suite
passes (including deletion, forgetting and injection), and three live break-in attempts on staging
failed to cross the wall. But not every channel is live (WhatsApp is not mounted; the demo key is
one shared viewer), and the demo sessions are not Better Auth.

Plan: deploy Better Auth, turn demo mode off, add the messaging channel with its own tests.
Evidence: `../product/test/cross-tenant/`, `step-20` NOTES, `security/security-page.md`.

## What would make this a full pass

Tests 1, 2 and 5 need deployment and a real customer; test 4 needs only honesty about the vendors.
The core (test 3) is the one that is really done.
