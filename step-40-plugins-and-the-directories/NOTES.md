# Step 40: plugins and the directories

**Done when:** a stranger can install CloseBook in their AI app and use it, and a shop without a plan gets no paid work through any part of it.

**Status:** the plugin is built and passes Claude's own checker. **It has not been installed against a running server, and nothing is submitted.**

## What was done

- `venture/plugin/` 0.1.0: `/close-status`, `/open-questions`, `/start-month`, one skill, the connector, a changelog and an icon.
- `venture/docs/distribution.md`: four ways, each with its host's rules.
- `venture/docs/listing/`: Claude's connector, the plugin, ChatGPT's app, and the reviewers' account. Both hosts' rules were read on 2026-12-25.
- `venture/docs/customer-setup.md`.
- The home page now shows the address to paste.

## Tests

`product/test/plugin/`: 5. A made-up shop without a plan calls all 15 tools an app can reach. The two that start work send the page that explains the plans. Nothing was started, proposed or booked. With a plan the same two work. The files hold no secret, no program and no draft.

## What surprised us

- The shared skill can't go in: no accountant has approved it. A test now refuses it until then.
- **Reading OpenAI's rules changed the product.** An app may not link to a page where one buys a plan, and ours did. `/plans` now explains, and has no button.
- Sign-in by email code is good for shops and awkward for reviewers, who can't read our mail.
- The first `/open-questions` asked for a month. The tool has none. Only reading the tool's schema showed it.

## Tenant isolation

- The reviewers' shop is an ordinary one, behind the same wall, with made-up data. *It is planned, and not made yet.*
- The plugin holds no shop's name or address.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Paid check | 9 | Every tool, called by an unpaid shop |
| Plugin | 7 | The checker passes. Never run in an app |
| Claude's package | 7 | Each rule read and answered. No screenshots |
| ChatGPT's package | 6 | Each rule read and answered. No ZIP, no password for reviewers |
| Setup guide | 5 | Nobody has walked it |

## Open, and only the founder can do it

- [ ] Read each directory's rules yourself, on the day
- [ ] On staging: install the plugin, run the three commands as Olive. Then walk through `customer-setup.md` and write where it broke
- [ ] Take the screenshots, in both apps
- [ ] Decide: a password for the reviewers' shop only? And no signing by code inside ChatGPT?
- [ ] Is the name free? Is MIT right for the plugin?
- [ ] Submit, and write the dates and answers here. Or write why your customers don't need a listing
- [ ] The talk: read the listing as a stranger who compares three plugins
- [ ] The ten practice questions, without AI: score and missed domains
- [ ] What you would do differently

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
