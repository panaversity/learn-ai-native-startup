# Ledger Desk plugin (draft, not released)

For a shop owner who uses Claude (Claude Code, Cowork or Claude Desktop with plugins). It bundles:

- **The connector** (`.mcp.json`): `https://ledger-desk-prod.kiryana-ai.workers.dev/mcp`. Sign-in happens on our server; the shop and role come from the sign-in, never from this plugin. By default only a shop's owner may connect.
- **Two commands** (founder's "12.a"): `/ledger-desk:aaj-ki-list` (today's list, `daily_list`) and `/ledger-desk:udhaar-kis-par` (who owes what, `udhaar_balances`).
- **One skill**: `using-ledger-desk`, the same text the server serves over MCP. Approved by the founder on 16 Dec 2026 ("1, haan"). The `business-or-personal` skill is **not** included: a qualified accountant has not signed it.

The plugin carries no paid content. The paid check (step 37) runs on our server on every call that starts paid work, so an unpaid shop gets no new entries through the plugin either.

Validate before any release: `claude plugin validate ./venture/plugin`. Versions and changes: `CHANGELOG.md`.
