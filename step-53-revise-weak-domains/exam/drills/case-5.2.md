# Case Drill 5.2 — Compliance and Enterprise Readiness

A B2B startup wants to sell to banks. On their website they wrote "SOC 2 certified" because they use SOC 2 certified cloud vendors.

Reality:
- No control mapping, no access reviews, no retention rules.
- Audit logs are missing for admin actions.
- Subprocessor list omits model providers.
- No SSO, no sandbox tenant, no support/SLA backed by measurements.
- Security questionnaire answered from memory.

## Exhibit
| Claim/Reality | Status |
|---|---|
| "SOC 2 certified" | No audit/certification |
| Vendors SOC 2 | True but irrelevant to their own certification |
| Model providers | missing from subprocessors |
| SSO/SLA | promised verbally, not built/measured |

Harmless-looking detail: they bought a fancy trust badge image.

## Question
What is wrong, and what should the founder do?

## My diagnosis
1. What is wrong?
- False SOC 2 claim: The startup says it is SOC 2 certified without having completed an independent audit. Using certified cloud vendors does not certify the startup.
- Missing security controls: There is no control mapping, regular access reviews, retention policy, or complete audit logging for administrative actions.
- Incomplete subprocessor list: Model providers are omitted, leaving customers unaware of all services that may process their data.
- Missing enterprise capabilities: SSO and sandbox environments are not implemented.
- Unsupported SLA promises: The company promises service levels without measurements or evidence that it can meet them.
- Unreliable questionnaires: Security questionnaires are answered from memory rather than documented evidence.
2. Why does it matter?
- Banks may make purchasing decisions based on misleading compliance claims.
- Missing controls create security and audit risks.
- Incomplete vendor disclosures create privacy and contractual risks.
- Unsupported promises can damage customer trust and create contractual problems.
- Incorrect questionnaire answers can undermine enterprise sales and due diligence.
3. What should the founder do?
1. Correct the SOC 2 claim: Remove "SOC 2 certified" immediately. Make only claims supported by actual evidence.
2. Build a control framework: Map security controls to requirements, assign owners, and maintain evidence.
3. Establish governance: Implement periodic access reviews, retention rules, and administrative audit logs.
4. Complete the subprocessor register: Include all relevant model providers and other vendors processing customer information.
5. Build enterprise capabilities: Implement and test SSO, provide isolated sandbox tenants, and document support procedures.
6. Measure SLAs: Collect uptime, response-time, and incident-resolution data before making measurable service commitments.
7. Use evidence-based questionnaires: Answer each question using verified documentation, with an owner responsible for each answer.
4. What is the harmless-looking detail?

A fancy trust badge image is only a graphic. It does not demonstrate that security controls exist or that an independent audit has been completed.