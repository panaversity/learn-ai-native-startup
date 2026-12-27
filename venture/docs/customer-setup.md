# One customer, end to end: install, approval, update

Drafted by the AI on 21 Dec 2026. **Walked through with a customer or a made-up company?**
Not yet - the founder walks it and writes where it broke.

## 1. Install

- **In Claude, with the plugin:** install the Ledger Desk plugin (version 0.1.0). Its
  connector and commands come with it.
- **In ChatGPT:** add the Ledger Desk app from the directory, or add the connector by
  its URL.
- **Anywhere else, by URL:** add the remote MCP connector at
  `https://<your-host>/mcp` (the staging host today:
  `https://ledger-desk-pi-staging.learn-mcp-step-14.workers.dev/mcp` - confirm it
  serves `/mcp`).

## 2. Sign in

The person signs in through the host's OAuth flow. Ledger Desk reads the company from
that sign-in - never from the chat.

## 3. Administrator approval

If the AI app requires an administrator to approve the connection for the
organization, the administrator opens the app's settings and approves it. The employee
cannot do this themselves.

## 4. First job

Ask "where does my close stand?" (or `/close-status`). The connector answers with the
close's state, the pending question and the record count - or says plainly that the
connector is not configured.

## 5. An update

When a new plugin version ships, the customer updates it (or the host updates it).
Their connector URL and sign-in stay. What to watch: an update that loses the
connector settings or shows an error first.

## What to check at each stage (fill in after the walk-through)

| Stage | Result | What broke |
| --- | --- | --- |
| Install | | |
| Administrator approval | | |
| First job | | |
| Update to a new version | | |
