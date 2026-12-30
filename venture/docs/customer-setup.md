# Customer setup (draft, step 40)

> Corrected on 16 Dec 2026: the first version said Claude opens our sign-in, but the server had no OAuth sign-in yet, so Claude asked for an API key. The OAuth sign-in (Better Auth's MCP plugin) was then built and tested; it is live only after the staging and production deploys in `product/docs/deploy.md`.

How one shop connects Ledger Desk to an AI app. To be walked through with a made-up shop by the founder (with screenshots); not yet walked through.

## Before: the shop already exists

The owner signed up on Ledger Desk (step 20) and their shop is active. Only the **owner** can connect (default, step 39). To let staff connect too, the owner sets it once: `PUT /api/v1/connect-rules {"roles":["owner","staff"]}` (a settings screen for this is not built yet).

## Claude: add by URL (works today, no directory listing needed)

1. In Claude, open Settings, then Connectors, then add a custom connector.
2. Paste `https://ledger-desk-prod.kiryana-ai.workers.dev/mcp`.
3. Leave the "OAuth Client ID" and "OAuth Client Secret" boxes (under advanced settings) **empty**. Never paste a password, token or key there: Claude registers itself with Ledger Desk.
4. Click Connect. Claude opens Ledger Desk's own sign-in page in the browser. The owner signs in with their Ledger Desk email and password.
5. A person in two or more shops is asked which shop; the connection uses that one shop only.
6. Ledger Desk's page says what the app may do (read balances, the list and the dashboard; propose entries the owner confirms). The owner clicks Allow.
7. Try: "Aaj ki list dikhao" or "Kis par kitna udhaar hai?"

On a Claude Team or Enterprise plan, an organization owner may have to allow custom connectors first; that is the shop's choice, in their Claude admin settings.

## Claude: the plugin (for Claude Code or Cowork users)

Install `venture/plugin` once it is released (version 0.1.0 is a draft). It adds the same connector plus `/ledger-desk:aaj-ki-list` and `/ledger-desk:udhaar-kis-par`.

## ChatGPT

Until the app is listed, a shop can add it only where ChatGPT allows custom MCP apps (developer mode). After listing: search "Ledger Desk" in ChatGPT's apps and connect; the same sign-in follows.

## Updates

- The connector and its screens update when we deploy; nothing to do for the shop.
- The plugin updates when its version changes; the shop gets it through their plugin manager.
- A new version of the shop's own rules is a draft until the owner approves it (step 39).
