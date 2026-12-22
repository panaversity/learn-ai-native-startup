# Data room index (step 50)

> Where each document lives and who may see it. **Sensitive originals stay outside the public repo** (payment screenshots unredacted, signed agreements, any customer's data).

| Document | Where | Who may see it |
| --- | --- | --- |
| Gate documents (idea, PMF verdict, launch gate) | `docs/idea-gate.md`, `docs/pmf-verdict.md`, `docs/launch-gate.md` | anyone (public repo) |
| Metrics and targets | `docs/metrics.md` | anyone |
| Contribution statements | `docs/unit-economics.md`, `product/reports/contribution.ts` | anyone (no shop names) |
| Financial model and plan | `docs/finance/` | anyone |
| Security pack | `docs/security/`, `docs/security-review.md` | anyone; the pen-test details on request |
| Pilot terms, order form, terms | `docs/pilot-terms.md`, `docs/order-form.md`, `docs/terms.md` | anyone |
| Signed pilot agreements and payment proof | redacted in `evidence/`; **originals on the founder's own device** | redacted: anyone; originals: the founders only |
| Customer books | Neon production, per shop, behind row-level security | **never shared** |
| Decision log | `docs/decision-log.md` | anyone |
