# Screenshots to take

Every one goes in its step folder, named exactly. Never show a secret.

| File | Step | Must show | Hide before the shot |
| --- | --- | --- | --- |
| `cloud.png` | 5 | The deployed `/rows` route answering for made-up data (browser or terminal), after the billing notification was set | Any connection string, the `.env` panel, the account email |
| `workflow.png` | 19 | The MonthlyClose Workflow's step history (`instances describe` or the dashboard): the steps and the waiting state | The account email; any payload holding a DSN |
| `claude.png` | 21 | Claude with the connector enabled, a tool answering for a made-up company | The connector key dialog, any `Authorization` header, the key itself |
| `chatgpt.png` | 21 | ChatGPT with the connector, a tool answering for a made-up company | The same |

Steps 22 to 54 name their own screenshots as they come (the README of each step is the source).

## Secrets to hide in every screenshot

- API keys: the demo connector key, provider keys (`ANTHROPIC_API_KEY`), the WhatsApp tokens
- `Authorization: Bearer ...` headers, and the key field of any connector dialog
- Connection strings (`postgresql://...`), `.env` and `.dev.vars` contents
- Account emails and billing pages (Cloudflare, Neon, Anthropic)
- Real people's phone numbers, names or messages; customer data of any kind

The made-up company ids and the staging URL are not secrets and may show.
