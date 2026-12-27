# Ledger Desk plugin

A free door to Ledger Desk's paid work: the usage skill, three commands and the
connector. Version 0.1.0 (see `CHANGELOG.md`).

```
plugin/
  .claude-plugin/plugin.json   the manifest (name, version, description)
  .mcp.json                    the Ledger Desk connector
  commands/                    /close-status, /open-questions, /review-close
  skills/ledger-desk/          how to use the connector well
  CHANGELOG.md
```

## What is NOT here

- The firm's rules, the customer's data or the expert's method: they stay on the
  server, behind the connector.
- Any price, key or paid logic: the server's paid check decides what is paid.

## Install it locally (for testing)

Check the current Claude Code plugin docs first; the flag changes. As of this writing:

```text
claude --plugin-dir ./venture/plugin
```

Then connect the connector (it is in `.mcp.json`), sign in as a made-up test company,
and try each command. The `url` in `.mcp.json` is the staging host - confirm it serves
`/mcp` before you rely on it.
