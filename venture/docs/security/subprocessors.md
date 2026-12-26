# Who else handles customers' data

**Version 1, 2026-12-25. Today nobody does: there is no customer and nothing is deployed.** This is who would, on the first day with a real shop. What we say about their terms comes from a web search on that day. **The founder reads each agreement before accepting it.**

| Company | What for | What it sees | Where | Their terms and security |
| --- | --- | --- | --- | --- |
| **Cloudflare** | Runs our software, and keeps conversations and photos. It also runs the container of our privacy filter, reads documents for search, and passes requests to the AI | All of it passes through | *(open: set the region for R2 and for the objects)* | [Trust Hub](https://www.cloudflare.com/trust-hub/), [GDPR and its processing agreement](https://www.cloudflare.com/trust-hub/gdpr/), [SOC 2](https://www.cloudflare.com/trust-hub/compliance-resources/soc-2/) |
| **Neon,** part of Databricks | The database | Books, members' names and emails, messages, documents | *(open: the region is chosen when the project is made)* | [Compliance](https://neon.com/docs/security/compliance), [Trust Center](https://trust.neon.com/), [processing agreement](https://neon.com/dpa) |
| **Anthropic** | The AI model, Claude | What a task needs. Names and numbers are hidden as far as our filter finds them, and it misses about one name in four. **Photos of receipts go as they are** | *(open: read their agreement)* | [Trust Center](https://trust.anthropic.com/). [It says](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data) that it deletes what the API got within 30 days, except where its rules or the law need longer |
| **Meta (WhatsApp)** | Messages, only for people who link a number | Those messages and photos, and the number | *(open)* | [WhatsApp Business terms](https://www.whatsapp.com/legal/business-terms) |
| *An email service (open: Cloudflare's own, unless another is chosen)* | Sign-in codes and notices | Addresses and our messages | | |

**From step 37:** a payment service, for the owner's payment details and never the books.

**Not on this list, and why:**

- **Our privacy filter** runs in our own container and sends nothing out. Its host, Cloudflare, is on the list.
- **Claude, ChatGPT or another AI app that a person connects.** They choose it, with their own account and its terms. We tell them that it sees what their role may see.
- **OpenAI.** Its open model runs in our container. OpenAI gets nothing. If we ever call its service, it goes on this list first.
- **The tools the founder builds with,** GitHub among them. No customer's data may ever get there.

## When the list changes

Tell every customer before a new company gets data, *(open: how many days before, with the lawyer)*. In the code, a new one shows in `product/src/platform/models.ts` or `product/wrangler.jsonc`.
