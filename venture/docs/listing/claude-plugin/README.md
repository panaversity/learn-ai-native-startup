# Claude's directory: our plugin

**Draft, not submitted.** Rules read on 2026-12-25: [checklist](https://claude.com/docs/plugins/pre-submission-checklist), [submit](https://claude.com/docs/plugins/submit). The listing's text is the plugin's own `README.md`.

| Rule | We | Where |
| --- | --- | --- |
| `plugin.json` in a folder on GitHub, and no file outside it is needed | meet it | `venture/plugin/` |
| Our own name, not a general word | meet it, *if nobody has it* | the portal's Validate tells |
| README of 40 words or more, a license | meet it | MIT. *The founder confirms the license* |
| No secret in any file | meet it | `product/test/plugin/` |
| The server's address is https, or asked from the person | meet it | asked, until we have a domain. Then write it in |
| The README tells what is run, sent and fetched | meet it | nothing runs on the computer |
| Text files and complete pictures only | meet it | one icon |
| `privacyPolicyUrl` | **missing** | a warning. The notice isn't published |
| Tried with and without the plugin | **not yet** | `claude plugin eval`, needs staging |

`claude plugin validate --profile directory venture/plugin` passes with that one warning.

## Try it on your computer

```bash
claude --plugin-dir venture/plugin
```

It asks for the address: staging's, ending in `/mcp`. Then `/mcp` to sign in as Olive of the made-up shop, and each of the three commands.
