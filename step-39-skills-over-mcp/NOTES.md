Done when (founder, 17 Dec 2026, her words): Step 39 complete hua jab MCP ke through shop rules, connection rules aur Ledger Desk ki voice skill ban gayi aur code mein unke tests bhi pass ho gaye.

Production: https://ledger-desk-prod.kiryana-ai.workers.dev   Staging: https://ledger-desk-staging.kiryana-ai.workers.dev
Route: On my own
Hours: 5 hours (founder, 17 Dec 2026)

# Step 39: Skills over MCP notes

> **Scaffold by the co-founder, 17 Dec 2026.** Facts and links come from the repo. Every ⏳ and every section marked *yours* must be written by the founder in her own words; the co-founder's grade is labelled as the co-founder's.

> **Still to do (18 Dec 2026):** `show_shop_rules` deployed to staging by the founder, 18 Dec 2026 (version 54e4aaf3); she reports it now works in Claude ("ab theek hai"). Production deployed by the founder 19 Dec 2026 (version d753c04e), after staging 25c61f65 passed the smoke test 10/10 (`venture/product/docs/deploy.md`).

## What I did *(yours: rewrite from these facts)*

- Skills over MCP: `venture/product/docs/skills-over-mcp.md`; shop rules and connect rules (your "11.a": the owner decides who may connect).
- The ledger-desk voice skill: `venture/skills/ledger-desk-voice/SKILL.md`.

## Dr. Gilsdorf rounds

Round 1 (co-founder's grade, 17 Dec 2026): **5/10**: built and tested in code; the checklist's `skills.png` and the list of AI apps tested with what each supported are missing. Round 2: ⏳ after you close a gap.

## AI apps tested

Tested by the founder, 18 Dec 2026 (about 01:15 PKT), on staging, by asking each app "meri dukaan ke rules kya hain?" through the Ledger Desk connector. Her pasted answers are summarised here. Screenshots: [`skills-claude.png`](skills-claude.png), [`skills-chatgpt.png`](skills-chatgpt.png) (no names or numbers in them).

| AI app | Loaded the server's skills? | What it did |
| --- | --- | --- |
| Claude | **No sign of it** | Said the connector has no tool that *reads* the shop's rules (only `set_shop_rules` and `approve_shop_rules`), and no approved rule was served in the chat, so it couldn't say what the rules are. It offered to save a new draft. Honest, and correct: this shop has no approved rules yet. |
| ChatGPT | **No sign of it** | Listed three "core rules" (no entry without confirmation, answers from the real ledger, other shops' data private). These came from the conversation and the product's behaviour, **not** from the shop's skill; ChatGPT said itself that it couldn't verify any saved rules. |

**Second test, 18 Dec 2026, after `show_shop_rules` reached staging** ([`rules-approve-claude.png`](rules-approve-claude.png), [`rules-draft-chatgpt.png`](rules-draft-chatgpt.png)): Claude called `show_shop_rules` and said no rules are approved (correct); it saved draft v1 but `approve_shop_rules` failed with HTTP 400, because Claude declares no form (elicitation). Fixed in code (2a5b081, not deployed yet): the app now gets a plain "can't show a form, stays a draft" answer. ChatGPT saved draft v2 and asked whether she approves; she approves it herself, in the app's form, or not at all. Her choice: rules are approved only in apps that show the form, no signed link.

**Reading (co-founder):** neither app showed that it read skills through the MCP skills extension (SEP-2640); both reached the server only through its tools. So for now a shop's approved rules reach the AI only if a tool returns them. **Her choice (18 Dec 2026, 01:47 PKT, "han quickly bna dia jai"):** add a read-only `show_shop_rules` tool.

## Practice

Practice: 8 of 10 (founder, without AI, 14 to 15 Dec 2026; `venture/docs/practice-scores.md`)
Missed: 1, 2 (D4, D4)

## What I would do differently (founder, 18 Dec 2026, her words)

Agli baar skills ko sirf code mein test nahi karungi, balkay Claude aur ChatGPT dono mein chala kar screenshots bhi loongi.

## Reflection (founder, 17 Dec 2026, her words)

- **What I learned:** Mujhe samajh aaya ke tool ek specific kaam karta hai, jabke skill AI worker ko batati hai ke kaam kis tarah aur kin rules ke mutabiq karna hai.
- **What was hard, and how I got past it:** Connection ki permission owner ke paas rakhna zaroori tha, taake koi bhi bina owner ki ijazat ke shop ka data access na kar sake.
- **What I will learn next on my own:** Main Claude aur ChatGPT dono mein skills ko practically test karna chahti hoon, taake pata chale ke kaunsi app skills ko behtar support karti hai aur unhein real work mein kaise use karti hai.
