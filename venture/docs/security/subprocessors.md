# Subprocessors

Drafted with my AI (21 Dec 2026). Every company that processes customer data for Ledger Desk,
what it sees, where, and under what terms. This list is a draft: **no data-processing
agreement has been signed yet**, and each row's status says so. Links go to each company's own
documentation. The product's stores are in `venture/product/docs/stores.md`; this page is about
the companies behind them.

**This is preparation, not a certification.** Ledger Desk holds no certificate, and nothing here
is a claim about our own controls; a provider's certifications are theirs, not ours.

A **subprocessor** is a company that processes our customers' data on our behalf (the step's
definition). The customer is the controller; Ledger Desk is the processor; these are the next
layer down.

## The list

| Company | Service we use | What it sees | Where | Their terms and documentation | Status |
| --- | --- | --- | --- | --- | --- |
| **Cloudflare, Inc.** | Workers, Durable Objects, Workflows, Queues, R2, AI Gateway, and the **Container host** the privacy filter runs in | Everything that passes through the product: requests, stored conversations and workflow state, receipt files in R2, logs (company, tool and correlation id, never contents), AI Gateway metadata, and the privacy filter's input text inside the Container | Cloudflare's global network. Data-localization options exist but are **not configured**; the region is to confirm. | [Cloudflare Trust Hub](https://www.cloudflare.com/trust-hub/); [compliance resources](https://www.cloudflare.com/trust-hub/compliance-resources/) (their own certifications, not ours) | **No DPA signed. GAP.** Account on the free plan. |
| **Neon** (now part of the Databricks Platform) | Serverless Postgres: every record in `stores.md` (books, case files, door records, usage, the audit log) | All structured customer records; no receipt images (those are in R2) | AWS `ap-southeast-1` (Singapore), from the founder's recorded decision to create the project there; to confirm it is still the region. | [Neon security and compliance](https://neon.com/security) (SOC 2 Type II, ISO 27001/27701, TLS 1.2+, AES-256 at rest - their claims, not ours) | **No DPA signed. GAP.** Free plan. |
| **Google LLC** (Gemini) | The model provider the worker's adapter uses today (`gemini-3.1-flash-lite`, a recorded decision) | Prompts and outputs of the model calls routed to it: the customer text a job needs | Google's infrastructure; the API region is to confirm. | [Google Privacy Policy](https://policies.google.com/privacy); the Gemini API terms and their data-use settings are **to confirm and link** | **No DPA signed. GAP.** The data-use terms (training, retention) are the open question. |
| **OpenRouter, Inc.** | The model route used in the step 2 and step 6 comparisons; an intermediary that forwards to model providers | Prompts and outputs of those calls, and the model provider it routes to | Servers in the US, per its privacy policy. | [OpenRouter privacy policy](https://openrouter.ai/privacy) | **No DPA signed. GAP.** Only for evaluation runs so far, not for customer data. |
| **Anthropic PBC** | A model provider with a key in the founder's local file; used in the tiny-worker comparison | Prompts and outputs of those calls | Anthropic's infrastructure; region to confirm. | [Anthropic Trust Center](https://trust.anthropic.com/) | **No DPA signed. GAP.** Not used for customer data yet. |
| **OpenAI** | Nothing in the product. The privacy filter's open weights come from OpenAI, but the model runs on our own Container (Cloudflare's host) and no customer text is sent to OpenAI. | Nothing. | - | [OpenAI Trust Portal](https://trust.openai.com/) | Not a subprocessor today. If the product ever calls its API, this row changes. |
| **Meta Platforms, Inc.** (WhatsApp) | The messaging channel (WhatsApp Cloud API) | The message text, phone numbers and media the customer sends or receives on WhatsApp | Meta's infrastructure; region to confirm. | [WhatsApp Business terms](https://www.whatsapp.com/legal/business-terms/) | **No DPA signed. GAP.** Business verification is pending. |
| **Stripe, Inc.** | Payments (step 37, planned; not processing yet) | Payment and billing details, never card numbers (Stripe's own handling) | Stripe's infrastructure. | [Stripe Data Processing Agreement](https://stripe.com/legal/dpa) | **Planned.** Listed so the list stays complete when step 37 lands. |
| **The expert reviewer** (a person, or a firm if one is engaged) | Reviews the close and may sign it | Whatever records the review needs | Unknown: no expert has committed yet. | Not available. | **GAP.** If a firm is engaged it is a subprocessor and needs a DPA; if a person, their access must be least-privilege and recorded. |

## Not subprocessors, and why

- **Claude and ChatGPT as the customer's AI apps (the hosts):** the customer reaches us through
  their own account with the host. The host processes what the customer types and what our tools
  return, but it is the customer's provider, not ours. A lawyer should confirm this before we
  rely on it.
- **Hugging Face:** the privacy filter's weights are downloaded at build time; no customer data
  goes there.
- **GitHub:** source code only; no customer data.
- **Panaversity / the academy:** no customer data.

## What is not done yet

- No DPA is signed with any company in the list (`NEEDS HUMAN`: sign them before real customer data).
- Provider data-use and retention settings are not confirmed or recorded (`platform-policy.md`
  has them as TO CONFIRM).
- The region of each provider is not confirmed.
- The customer is not told which model provider saw a document yet, though the privacy notice
  promises it (`venture/docs/privacy-notice.md`).
- A lawyer has not reviewed whether the hosts are subprocessors.

## Keeping it current

Updated with each release: the deploy checklist (`venture/product/docs/deploy.md`) now asks
whether a change affects this list, the security page or the questionnaire.
