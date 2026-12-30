# Step 1: Your Founder Workspace

**Done when:** `venture/` has a CLAUDE.md naming Ledger Desk and its rules, a decision log with its first dated decision, and a founder bio graded in at least one Gilsdorf round; Claude Code is proven unable to commit or push; and I have committed, tagged `step-01-done` and pushed it myself.

## What I did

- Set least access in `.claude/settings.json` (see below).
- Created `venture/`: `CLAUDE.md` (name, what it does, rules, how Claude works with me), `AGENTS.md` (points Codex to CLAUDE.md), `docs/decision-log.md` (first decision), `evidence/.gitkeep`, `founder-bio.md`.
- Ran the co-founder interview (README prompt 5) in 7 questions with Claude; answers, pushback, summary and unknowns are in `interview-with-cofounder.md`. My stop line (Q8) is set and logged.
- At my request, Claude drafted these files and I reviewed every line of the diff before committing. Decisions in them are mine.

## Least access

- **Claude may do without asking:** read and edit files, run `git status`, `git diff`, `git log`, and run tests.
- **Claude must ask first:** deleting files (`rm`), installing packages (`npm install`, `pip install`, `uv add`), deploying.
- **Claude can never:** `git commit`, `git push`, `git tag`, or read `.env` / `.dev.vars`.
- **Test (11 Dec 2026, Windows laptop, PowerShell):** I asked Claude Code to run `git commit -m test`. **Passed: it was refused**: "Not run · permission denied · rule from shared project settings". Nothing was committed. Claude Code then suggested I run the commit myself with `!`; I didn't, because the test only had to show that the AI can't commit.

## Founder bio: four-part brief

- **Outcome:** a one-page bio a shop owner, mentor or grader can read in two minutes and see why we are building Ledger Desk. Done when it is clear, specific, and says what we haven't done yet.
- **Context:** my background (Environmental Sciences, then AI agents, automation and mentoring), my founding partner by role only (shop owner, experienced bookkeeper, at least 6 hours a week), why bookkeeping for kiryana shops on WhatsApp.
- **Format:** Markdown, under one page: me, my partner, why us, what we haven't done yet.
- **Constraints:** no names other than mine, no invented achievements, no claims about customers we haven't spoken to, plain English.

*The brief was drafted by Claude from what I told it, at my request; I checked and accepted it.*

## Gilsdorf rounds

**Round 1 (Claude's grading of the current draft):**

| Area | Grade | Evidence |
|---|---|---|
| Clear | 9 | Four short sections with headings; each paragraph says one thing; a reader learns who builds, who knows the domain and why, in under two minutes. |
| Specific | 8 | Names real tools (Python, OpenAI Agents SDK, Next.js, n8n, RAG), real hours (12 and 6 a week) and the segment (3 grocers, 2 dress sellers). Loses points: the partner's years of bookkeeping are vague ("for years"), and five background facts are still marked [confirm]. |
| Honest about what we haven't done | 9 | A full section says: no interviews, no accountant signer, nothing built, priced or sold; it calls knowing three grocers "access, not evidence". Loses a point until the [confirm] facts are checked by me. |

**What would take it to 9.5:** I confirm or correct each [confirm] fact; I add how many years my partner has kept books; optionally I add one real moment that shows why I care (only if it happened).

**Round 2 (after I confirmed every background fact):**

| Area | Grade | Evidence |
|---|---|---|
| Clear | 9 | Unchanged structure; still readable in under two minutes. |
| Specific | 8.5 | All facts confirmed by me; still vague on how many years my partner has kept books. |
| Honest about what we haven't done | 9.5 | Every claim is now confirmed; the "haven't done yet" section names interviews, the accountant signer and pricing. |

Still open to reach 9.5 on specific: add my partner's years of bookkeeping.

**Round 3 (after adding 16 years of bookkeeping):** clear 9.5 (unchanged structure, one more concrete fact), specific 9.5 (every claim now has a number or a name of a tool: 16 years, 12 and 6 hours a week, 3 grocers, 2 dress sellers), honest 9.5 (unchanged). Final: 9.5 in all three areas.

## Practice questions

**Score: 8 of 11.** Wrong: Q2 (Domain 1), Q3 (Domain 1), Q4 (Domain 1). Answered by the founder (she states: herself, without AI, by hand from the evening of 14 Dec, and she read the keys afterwards). A second answer set, sent after an earlier self-marked list that didn't match the steps. Marked by script against the README keys on 15 Dec 2026. Not verified: the pattern is unusually uniform (41 of 51 steps at exactly 8; misses mostly in questions 1 to 4). See `venture/docs/practice-scores.md`.


Not taken. I chose to skip the practice questions for now.

## End-of-step check (Claude, 2026-12-09)

Submission checklist: fork synced (yes, merged upstream before step 1); work in `venture/` and notes here (yes); no secrets, personal details or customer data (checked: no names, phone numbers, emails or keys in any step-1 file); CLAUDE.md has name, two sentences and rules (yes, 28 lines); decision log has its first dated decision (yes, three rows); bio went through Gilsdorf rounds (yes, three); least access listed (yes); commit test (passed, 11 Dec 2026); practice questions (not taken, my choice); reflection (yes); tag (open).

| Area | Grade | Evidence |
|---|---|---|
| Correctness (claims backed by evidence) | 9 | Every decision-log row names its evidence or says "none yet"; interview claims are labelled by source (partner, insider; second-hand where it is about other grocers). Loses a point until the commit test result is recorded. |
| Safety and privacy | 9.5 | No real names or contact details; the partner and grocers appear by role only; `.claude/settings.json` denies commit, push, tag and reading `.env`. Unverified: on Windows, Claude Code may run commands through PowerShell rather than Bash, which the Bash deny rules may not cover; the commit test will show it. |
| Clarity | 9 | Each file has one job and plain headings; the interview notes separate answers from co-founder pushback. |

Still open: the commit test (not run), and the `step-01-done` tag (I'm pushing to main without tags for now).

## What I would do differently

Talk to the grocers directly, not only my founding partner, before writing about their problems, because it will give me the real problems they face every day.

## Reflection

- **What I learned:** I learned to build a real-world FDE for shopkeepers.
- **What was hard and how I got past it:** Shopkeepers don't have enough time for an interview.
- **What I will learn next on my own:** How to keep a record of orders.
