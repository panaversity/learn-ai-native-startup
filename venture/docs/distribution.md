# Distribution: four deliverables, not one package (step 40)

Draft by the co-founder, 16 Dec 2026, from the founder's **"13.a"**: prepare the listings now, submit later, and only on her yes. Nothing below has been submitted.

| Deliverable | What it ships | Who it reaches | Its own rules and review | What it does NOT include |
| --- | --- | --- | --- | --- |
| **1. The plugin** (`venture/plugin/`) | The connector URL, `/aaj-ki-list`, `/udhaar-kis-par`, the `using-ledger-desk` skill (once approved) | Owners who use Claude Code, Cowork or Claude Desktop with plugins (few kiryana owners today) | Claude's plugin checklist; `claude plugin validate`; Anthropic's directory review if submitted there | Any login, key or shop data; the unsigned `business-or-personal` skill |
| **2. Claude connector listing** | The remote MCP server at `/mcp` with Better Auth sign-in | Owners using Claude (web, desktop, mobile) | [Connector pre-submission checklist](https://claude.com/docs/connectors/building/review-criteria) and the [Software Directory Policy](https://support.claude.com/en/articles/13145358-anthropic-software-directory-policy): `listing/claude-connector.md` | The plugin's commands (connectors carry tools, screens and skills, not slash commands) |
| **3. ChatGPT app submission** | The same `/mcp` server, its screens (MCP Apps) and tools | Owners using ChatGPT | [OpenAI plugin/app guidelines](https://developers.openai.com/plugins/plugin-guidelines): verified organization, privacy policy, demo account, tool hints: `listing/chatgpt-app.md` | Claude-only features; any pricing text in descriptions (not allowed there) |
| **4. Direct install by URL** | The `/mcp` URL a shop pastes as a custom connector | A pilot shop now, before any directory listing | No directory review; the shop's owner adds it; our sign-in and owner-only connect still apply | A listing badge; discovery by search |

## The same rails everywhere

- The shop and role always come from our sign-in, never from the host or the plugin.
- The paid check (step 37) runs on our server on every call that starts paid work (proposing an entry, importing balances), whichever deliverable the call came through. Reading stays allowed.
- Only the owner may connect by default (step 39, `connect_rules`).

## Which customers use what (honest)

The pilot shops talk to Ledger Desk on WhatsApp. None has said they use Claude or ChatGPT for the shop; that is unmeasured. So the first real use of deliverables 2 to 4 is likely the founder's own testing and a demo shop. This is why "13.a" (prepare, submit later) fits: a listing can wait for a customer who asks for it.
