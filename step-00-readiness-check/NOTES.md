# Step 00: Readiness Check

## Founder check A: Time for real people
- Weekly hours: about 10 hours a week for a year, split as 5 hours customer interviews and feedback, 3 hours product development and testing, 2 hours research, documentation and planning.
- Hours in my customers' working day: 5 hours, Monday to Friday 10 AM to 3 PM, so customer-facing work happens when shop owners and bookkeepers are available.

## Founder check B: Accounts and money
- Computer: a Windows computer that runs development tools.
- Accounts: an active GitHub account; AI-assisted coding with ChatGPT and OpenCode.
- Monthly budget: keeping initial operating costs low, with a small monthly budget for AI tools, hosting and other essential services as Ledger Desk develops (no figure fixed yet; spending limits are set in steps 2 and 5).

## Founder check C: Your venture
- Ledger Desk is an AI-powered bookkeeping company that helps independent retail shop owners manage their financial records, organize transactions and receipts, and prepare accurate monthly financial closes.
- It serves small retail businesses in Pakistan, particularly shop owners with 2–10 employees, by combining AI-powered automation with human review and approval.

## Founder check D: Your partner or committed expert
- My role: both the domain expert and builder - product development, AI integration, research and business operations.
- Partner or expert: an AI expert for now; still looking for a qualified accountant to document the bookkeeping workflows, review the financial processes and sign the review contract in step 8.
- Working solo or as a founding pair: solo.

## Skills self-tests (in this session)
- Ran the academy's two skills' self-tests: `python skills\work-checker\scripts\check.py selftest` and `python skills\practice-questions\scripts\practice.py selftest`.
- In Windows PowerShell: work-checker 47 of 51 (4 failed), practice-questions stopped with a `FileNotFoundError` in its own self-test. The failures are in the scripts' Windows behaviour (path separators in the report, running npm), not in my workspace.
- Under WSL (Ubuntu 22.04), the same scripts unchanged: **work-checker 51 of 51 passed**, **practice-questions 33 of 33 passed**.
- I did not edit the skills: they are academy-owned files.

## Toolkit test 1: Direct Claude Code or Codex from a spec and failure tests
- Spec written by hand (10 lines): `daysOverdue(dueDate, today)` takes two YYYY-MM-DD calendar dates, returns a number, 0 when the due date is today or later, otherwise the exact UTC calendar days late, not counting the due date itself, never modifying its inputs.
- Three tests written by hand for not-yet-due, due-today and three-days-late, and the AI was told not to touch them.
- Result: **pass** - the tests failed first (`Cannot find module './days-overdue'`), then passed 3 of 3 after the implementation; the test file was never edited.

## Toolkit test 2: Read a short TypeScript file
- Given a 40-line CSV-to-monthly-totals module, explained unaided each function's inputs and returns, the two `await` lines (`fetch(url)` and `response.text()`) and one failure mode (a comma inside a quoted amount breaks `line.split(",")` and the total goes wrong).
- Result: **pass** - everything right; one small omission to remember: `parseCents` returns whole cents via `Math.round(value * 100)`, not a raw multiplication.

## Toolkit test 3: Branch, commit and push in GitHub Desktop

## Toolkit test 4: Deploy a Worker that reads a Neon table

## Toolkit test 5: Explain an agent loop, a tool and an MCP server

## Toolkit test 6: Write an Agent Skill that Claude picks at the right time

## Toolkit test 7: Build a golden set and price a model call

## Where I start
- Toolkit tests: not taken (skipped)
- Starting at: step 1 (the Founder's Toolkit)

## Reflection
- What I learned: I learned that the academy's skills are code I can check, and that their self-tests behave differently on Windows and Linux: the same scripts pass fully under WSL but not in PowerShell. I also confirmed my starting point: I am skipping the toolkit tests and starting at step 1.
- What was hard and how I got past it: The work-checker self-test failed 4 of 51 checks in PowerShell and the practice-questions one crashed. Instead of editing academy-owned files, I ran both under WSL (Ubuntu 22.04), where all 51 and all 33 tests passed.
- What I will learn next on my own: Step 1, my founder workspace, and how to run the academy's scripts from WSL whenever a self-test matters.
