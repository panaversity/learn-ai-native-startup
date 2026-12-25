# Skills over MCP

A skill is a page of instructions that an AI app reads before it does a kind of work. With MCP's skills extension it comes with our connector, so nobody installs a file.

**Drafted by the AI on 2026-12-25.** What to share and what to keep is the founder's decision.

## What goes where

| Skill | Where | Why |
| --- | --- | --- |
| `our-books`: one shop's categories, its owner's rules, its closing day and its expense limit | **per company**, to that shop only | Without it an app guesses category names. It is the shop's own knowledge |
| `business-or-personal`: what was this line for? | **shared**, once the expert approves it | It makes the owner's answers better, and most of it is public bookkeeping practice. *It is a draft today, so no app gets it* |
| How we match, what the accountant looks at first, which lines go wrong | **stays inside the worker** | That is our advantage. A skill can be read and copied by anyone who connects |
| `interview-debrief` | nowhere | Ours, for talks with customers |

**The rule:** share what makes the customer's input better. Keep what makes our output better.

## A skill gives nobody a right

It is text for a model, and a model can ignore it. Every limit in it is checked again by code when a tool is called. If the text and CloseBook disagree, CloseBook decides, and the app is told to say so.

## Who approves

| Kind | Who | How |
| --- | --- | --- |
| Per company | the shop's owner, on `/ai-apps` | They read the whole text and press Approve. We store the fingerprint of the text they were shown. If it changed in another tab, it is refused |
| Shared | our accounting expert | The founder writes the expert's approval, with the text's fingerprint, in `venture/skills/approvals.json`. **An AI never writes there.** Then `npm run skills`, with the tables' owner's login. A text that still says DRAFT is refused |

Each approval is a line in a log: `audit` for a shop, `access_log` for the shared ones.

## Versions

- A new version is a draft. No app gets it.
- The old one stays until the new one is approved. Then every app gets the new one on its next look, because nothing may be kept: the time to keep is 0.
- The words of a version never change. The Worker's login has no right to.
- When accounts or settings change, the page tells the owner that the approved text is old.

## What isn't in it

- **No amount.** Amounts change, and they come from tools.
- **No account that a viewer mustn't see,** such as wages. The skill is the same for everyone in the shop.
- **No name of a person.** The page asks the owner not to write one. Nothing checks it.

## Who may connect an app

The owner ticks roles or people on `/ai-apps`. It is checked on the page where a person says yes, when they press the button, and on every call after that. So somebody who loses the right is out at once, with the app they connected months ago. An owner always may. With nothing set, everyone in the shop may, as before.

## Private

Lists and texts say `cacheScope: private`, and the web answer `no-store`. Two shops have a skill at the same address, `skill://closebook/our-books/SKILL.md`. So a shared cache that ignored this would be a leak. If we ever meet one, the address must hold the shop.

## Which apps can use it

Unconfirmed: `client-matrix.md`. An app that can't loses nothing else: every tool works without the skill.
