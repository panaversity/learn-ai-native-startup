# Enterprise gap analysis (step 47)

> Draft by the co-founder, 16 Dec 2026. **No conversation with any of these segments has happened yet**, so every "they will ask for" line is from public procurement norms, not evidence. Accounts are segments, never names. Ledger Desk sells to single kiryana shops; "enterprise" here means buyers with many shops or many clients.

| Target account (segment and size) | What procurement, security and legal will ask | What we have | Gap | Plan |
| --- | --- | --- | --- | --- |
| A wholesale distributor that gives udhaar to 200+ retailers | a written contract and invoice; data-protection terms; who can see which retailer; export of all data; uptime promise; SSO for their staff | terms draft (step 33), deletion and export (steps 30, 26), owner/staff roles, SSO per company (this step), service levels (step 35) | a signed DPA; an audit or certification; a registered company (founding across borders); multi-branch roles | ask one distributor what they would need, before building anything for them |
| An accounting practice keeping books for 30+ small shops | client separation; access for their staff across clients; month-end sign-off; export to their ledger | one company per shop, forced row-level security; QuickBooks adapter (sandbox, not run); close and approval links | one login across many client shops (a practice role); a signed accountant review of our rules | the "accountant brings clients" loop (`growth-and-platform-risk.md`) decides whether to build it |
| An FMCG brand's retailer-credit programme across a city | security questionnaire; penetration test; data residency; uptime; incident process | security review (step 24), incident response (step 33), runbook | data residency answer (Neon region and Cloudflare); a third-party test; insurance | not before a real conversation; likely out of reach this year |

The honest conclusion: Ledger Desk is not enterprise-ready and should not pretend to be. The next real step is one conversation with a distributor, logged with evidence rules.
