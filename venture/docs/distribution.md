# Distribution: four deliverables, not one package

Drafted by the AI on 21 Dec 2026. Each host has its own rules and its own review; none
of these replaces another. Directory rules change often - the founder reads each
current guide and dates it before submitting.

| Deliverable | What it ships | Who it reaches | Its own rules and review | What it does NOT include | Status |
| --- | --- | --- | --- | --- | --- |
| **Plugin** (`venture/plugin/`) | The usage skill, three commands, the connector | Claude apps that install plugins | Claude Code plugin format; versioned with a changelog | No firm rules, no customer data, no prices or keys | Built (0.1.0); not yet tested in a host |
| **Claude connector directory listing** | The remote MCP server's listing | People searching Claude's directory | Anthropic's connector directory review | Not the plugin, not the ChatGPT app | Not submitted |
| **ChatGPT app submission** | The same server and its screens | People searching ChatGPT's apps | OpenAI's apps submission review | Not the same package as the connector listing | Not submitted |
| **Direct installation by URL** | The connector's URL | Anyone before a directory approves | None but the server's own checks | No plugin, no listing | The URL exists on staging; production URL pending |

**The paid check stays on the server** for every deliverable: the plugin is free to
install, and the work is paid for on Ledger Desk's server. Step 37's paid check is not
wired yet (see its NOTES), so no deliverable can honestly claim it today.

## The one customer's path (see `customer-setup.md`)

Install (plugin, app or URL) -> sign in -> administrator approval if the organization
requires it -> first job -> an update.
