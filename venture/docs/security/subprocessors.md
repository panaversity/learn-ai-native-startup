# Subprocessors

> Every company that processes Ledger Desk customers' data. Drafted 16 Dec 2026 from the code and the deployed settings; updated before each release (`venture/product/docs/deploy.md`). The founder has not yet read each provider's terms in full: the "terms" column links them, and "not read yet" is said where it applies.

| Company | What it does for us | What it sees | Where | Terms |
|---|---|---|---|---|
| Cloudflare | Runs the product: Workers, Durable Objects (each member's conversation), Workflows, Cron | Everything the product handles while it runs, and the conversations kept up to 90 days idle | Cloudflare's global network | [Cloudflare Data Processing Addendum](https://www.cloudflare.com/cloudflare-customer-dpa/) |
| Neon (Databricks) | Postgres database: the books, customers, approvals, audit log, queued messages, sign-in accounts | All stored records | AWS ap-southeast-1 (Singapore) | [Neon product schedule, which points to the DPA](https://neon.com/dpa) |
| Groq | Runs the AI model (`openai/gpt-oss-120b`) | The owner's messages and tool results, with known customers' names, phone numbers, emails and CNICs masked; a new name can pass unmasked the first time | United States (storage, per Groq) | [Groq Privacy Policy](https://groq.com/privacy-policy/); [Services Agreement](https://console.groq.com/docs/legal/services-agreement) s.4.2: inputs and outputs not used for training; [Your Data](https://console.groq.com/docs/your-data): no retention of inference data by default, abuse logs up to 30 days, stored in the US. Read 16 Dec 2026; DPA not yet read |
| WhatsApp (Meta) | During the pilot, entries arrive on and lists leave from the founder's own WhatsApp; later, the WhatsApp Cloud API | The messages themselves, with real names | Meta's network | [WhatsApp Privacy Policy](https://www.whatsapp.com/legal/privacy-policy) |

**Not subprocessors:** Better Auth (a library running inside our Worker, its tables in our Neon database); GitHub (holds code, never customer data). **Not yet used:** Stripe (step 37), Workers AI embeddings (step 32, not deployed), OpenAI's Privacy Filter in a Cloudflare Container (step 31 route (a), not chosen).
