# Four ways to a customer's AI app

**Drafted by the AI on 2026-12-25. Nothing is published.** One package doesn't serve every app, so there are four.

| | The plugin | Claude's connector listing | ChatGPT's app | The address alone |
| --- | --- | --- | --- | --- |
| **What ships** | `venture/plugin/`: three commands, one skill, the way to our connector | A page in the directory that points to our server. No files | A ZIP with our server's address. ChatGPT and Codex share the directory | Nothing: the shop pastes `…/mcp` |
| **Reaches** | People in Claude who install plugins | Everybody who looks for connectors in Claude | People in ChatGPT | Anyone whose app takes an address. **Our first pilots** |
| **Rules** | [Checklist](https://claude.com/docs/plugins/pre-submission-checklist), read 2026-12-25 | [Submission](https://claude.com/docs/connectors/building/submission) and [review](https://claude.com/docs/connectors/building/review-criteria), read 2026-12-25 | [Guidelines](https://developers.openai.com/plugins/plugin-guidelines) and [submission](https://developers.openai.com/plugins/deploy/submission), read 2026-12-25 | The app's own settings |
| **Who may submit** | Any paid Claude plan. The code must be on GitHub | Any paid Claude plan | A person or company that OpenAI has verified | Nobody has to |
| **Review** | Automatic checks and a security scan on every new version | Automatic scan. Some get a person's review | A person's review | None |
| **An update** | A new version number, scanned again | A change on our server is there at once | Tools are looked at daily and go live if nothing is found. A new ZIP needs a review | At once |
| **Doesn't include** | Paid work, the shop's data, a skill the expert hasn't approved | The commands | The commands | Commands. The skill `our-books` comes if the app can take it |

## The rule for all four

**The door is free, the work is paid, and the check is on our server.** Anyone can read and copy the plugin and gets nothing from it. A shop without a plan can read its books. `start_close` and `record_expense` answer with a link to a page of ours that explains the plans. It has no button to buy: OpenAI forbids a link to one that has.

## In which order

*Proposed, and the founder decides:* the address with the first pilots, then the plugin, then Claude's listing, then ChatGPT's app. Listings come after the product runs in production, because reviewers connect to the real server.

## What all listings still lack

- A production server at our own domain, a published privacy notice, terms, a help page and a support address
- The name: is CloseBook free to use? Look in each directory and in the trademark register where we sell
