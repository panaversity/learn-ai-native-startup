# Step 39: skills over MCP

**Done when:** a person's AI app gets the approved way their own shop keeps its books, nobody gets another shop's or a draft, and the owner decides who may connect an app at all.

**Status:** built and tested here with MCP's own client. **Not seen in a real AI app:** that needs staging.

## What was done

- MCP's standard skills extension, from the official package. Nothing made for one app.
- `our-books`: made from a shop's accounts, closing day, currency, limit and its owner's rules. The owner reads and approves it on `/ai-apps`.
- Shared skills: the way is there, and **it serves none.** `business-or-personal` waits for the expert.
- Versions, private answers, and rules for who may connect. The plan is `product/docs/skills-over-mcp.md`.

## Tests

`test/skills/`: 10. Five parts broken on purpose, all caught: serving drafts, approving another text than the one shown, letting anyone connect, checking only when they connect, and wages in the text.

| App | What it did |
| --- | --- |
| MCP's official test client | listed, read, and checked every fingerprint |
| Claude, ChatGPT | *not tried* |

## What surprised us

- Two shops have a skill at the same address. The wall is the sign-in, and the word `private`. That word matters more here than anywhere else in the product.
- The first draft put every account in the text. A viewer mustn't know that a wages account exists.

## Tenant isolation

- One shop's skill isn't listed or read by another, by its address, by an ID in the address, or by our own login in the database.
- `company_skills` and `connect_rules` are behind forced row-level security, and go when the shop is deleted.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Walls and approval | 9 | Tests, and five breaks caught |
| Who may connect | 9 | At the page, the button and each call |
| The text helps an app | 3 | No model has read it |
| The shared skill | 2 | A way without a skill |

## Open, and only the founder can do it

- [ ] **Decide what is shared, per company, and kept,** in your own words, in the decision log. Then compare with `skills-over-mcp.md`
- [ ] The expert reads `venture/skills/business-or-personal/`, corrects it and approves it. You write `approvals.json`
- [ ] On staging: connect Claude and ChatGPT as two made-up shops, ask for work that needs the skill, and write in the table above what each did. `skills.png`
- [ ] The talk: does shipping the method as a skill give our advantage away?
- [ ] The ten practice questions, without AI: score and missed domains
- [ ] What you would do differently

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
