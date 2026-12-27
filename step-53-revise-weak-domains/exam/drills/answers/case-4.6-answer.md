# Sealed Answer — Case 4.6

## Flaw (objective 4.6)

The design mixes up and violates all three governed records.

- **KSoR (knows):** unapproved knowledge is used immediately; no expert-approved rule/version gate.
- **SSoR (tracks):** case record is overwritten in a mutable doc; corrections do not supersede with history/provenance.
- **DSoR (acts):** side-effect submission is retried blindly and unknown outcome is guessed as success; no decision/evidence/authority trail before action.

## Why it matters

Wrong rules cause wrong filings/fees. Overwritten case history destroys auditability and accountability. Guessing on unknown outcomes can create duplicate or missing filings with no evidence.

## Fix

- **KSoR:** only approved knowledge reaches the worker; rules versioned with source/approval; drafts never live-used.
- **SSoR:** append-only case file per matter; corrections supersede old entries (keep who/when/why); decisions recorded before action with KSoR versions relied on.
- **DSoR:** every action passes identity/authority/rules, records decision and evidence, uses idempotency; on timeout/unknown outcome mark `OUTCOME_UNKNOWN` and reconcile, never guess or auto-mark success.

## Harmless detail

A neat-looking Google Doc is not a governed case record.

## Step/key concept reference

Steps 8, 17-19, 32, 45 (Three Governed Records): KSoR knows (approved only), SSoR tracks (append-only, superseding corrections), DSoR acts (identity/authority/rules/evidence, unknown reconciled never guessed).
