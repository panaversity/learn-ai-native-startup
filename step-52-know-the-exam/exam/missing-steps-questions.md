# Missing step practice questions (questions only)

Steps missing from my-answers.md: 1-4, 7-17, 19. No answers included.
Answer format: `step.question: A` or `step.question: B, D`

## Step 1 — step-01-your-founder-workspace

**1.** A founder lets their coding agent edit files in the company's repository. On Friday the agent "tidied up" a pricing document while fixing a typo, and nobody noticed until a customer quoted the old price back. Which practice would most likely have caught the change? *Choose one.*

- **A.** The founder asks the agent at the end of each session to summarize everything it changed that day
- **B.** The founder reads the diff of every change before committing it, so nothing reaches the repository unread
- **C.** The repository is backed up every night, so the old pricing document can always be restored if needed
- **D.** The agent is told in its instructions file never to change pricing documents again under any circumstances

**2.** A solo founder writes "never commit or push" in the standing instructions file their coding agent reads, and treats that as enough protection. Why is it not enough? *Choose one.*

- **A.** The instructions file is read only at the start of each session, so the rule is forgotten partway through a long one
- **B.** The rule is too broad; it should list the exact commands to avoid, such as each form of the commit and push commands
- **C.** Agents tend to ignore negative instructions, so the rule should be written in positive form instead, as "always ask before committing"
- **D.** An instruction is a request the agent usually follows, not a permission it lacks; least access means the tool cannot commit at all

**3.** A founder works in Claude Code; their co-founder prefers Codex. They want both agents to follow the same company rules without keeping two copies in sync. What setup does that best? *Choose one.*

- **A.** Keep the rules in AGENTS.md, which Codex reads, and have CLAUDE.md import it so Claude Code reads the same file
- **B.** Paste the rules into the first message of every session, so both agents always start from the very same text
- **C.** Keep the rules in the README; both agents read the README of any repository before starting any task
- **D.** Keep separate CLAUDE.md and AGENTS.md files, and ask each agent to compare them with the other at the start of every session

**4.** A founder asks their coding agent to grade a one-page investor update out of ten, improve it and grade it again. After three rounds the grade reached 9.5, but the founder's advisor finds a made-up revenue figure in the final version. Which two habits would have prevented this? *Choose two.*

- **A.** Ask the agent to be stricter when it grades, so that it gives lower scores and improves the draft more each round
- **B.** Give the agent the company's financial records at the start, so it has the real figures to work from
- **C.** Ask for the evidence behind each grade, and check every figure against its source before accepting the round
- **D.** Have a second AI from another company review the final draft independently, without seeing the earlier grades

**5.** A founding pair shares one fork. Both partners have their coding agents edit the main branch directly, and twice this week one partner's change overwrote the other's. What is the better way to work? *Choose one.*

- **A.** Each partner works on a branch and opens a pull request inside the fork, and the fork's owner reviews and merges
- **B.** Both agents are told in the instructions file to check the latest version of each file before saving any change
- **C.** Each partner keeps a separate fork and emails the other the files that changed at the end of every working day
- **D.** Only one partner is allowed to use a coding agent, and the other partner writes all of their changes by hand

**6.** A founder's brief to the coding agent says only: "Write our onboarding email." The result is generic. Which revision follows the four-part brief? *Choose one.*

- **A.** Ask the agent to produce ten different versions of the onboarding email, then pick whichever one of them reads the best to the founder
- **B.** State the outcome, the context about the customer, the format and length, and the constraints such as tone and what to avoid
- **C.** Ask the agent to be more creative and less generic, and to write as if it were the company's founder
- **D.** Give the agent a famous company's onboarding email and ask it to rewrite that example for this company

**7.** A founder's coding agent may currently run any command without asking. Which split of permissions best follows least access for building the company's product? *Choose one.*

- **A.** Everything runs alone, but the founder reviews the whole session's transcript carefully at the end of each day
- **B.** Deploys run alone because they are routine, but every file read needs approval: files can hold secrets
- **C.** Tests and builds run alone; installs, deletes and deploys need approval; commits and pushes are not allowed
- **D.** Everything needs approval, so the founder approves every file read and every single test run, one by one

**8.** A founder keeps an API key in a file inside the repository "just for testing" and asks the agent to make sure it is never committed. What is the safest arrangement? *Choose one.*

- **A.** Encode the key in base64 before it is committed, so that nobody who browses the repository can read it at a single glance
- **B.** Keep the key in a git-ignored local file, commit a placeholder example, and use the host's secret store when deployed
- **C.** Ask the agent to remove the key before each commit and to put it back again after each commit is made
- **D.** Commit the key, but in a private repository; only the founding pair can see a private repository anyway

**9.** A founder used to commit after each session. Put these end-of-session actions in the best order: (1) commit with a descriptive message; (2) run the tests and the step's checks; (3) read the diff of every changed file; (4) improve the work in a graded round. *Choose one.*

- **A.** 2, 1, 3, 4
- **B.** 1, 3, 2, 4
- **C.** 4, 2, 3, 1
- **D.** 3, 1, 4, 2

**10.** A founder working alone wants an independent review of the plan their Claude Code session wrote. Which reviewer adds the most independent view? *Choose one.*

- **A.** A new Claude Code session given only the plan, with a brief to find its weakest assumptions first
- **B.** A new Claude Code session given the whole original conversation, so it has every bit of the context the plan had
- **C.** The same Claude Code session, asked to review its own plan again, critically and from the very beginning
- **D.** Codex, or another company's AI, reviewing the plan in a fresh session without the original conversation

**11.** A founder is ready to start step 1 and wants to set up the way the academy works. Which setup matches it? *Choose one.*

- **A.** Fork the repo on GitHub, clone the fork with GitHub Desktop, and open that local folder in Claude Code (or Codex)
- **B.** Clone the academy's own repo directly, work on its main branch, and send each change back as a pull request
- **C.** Download the repo as a zip, edit it in Claude Code (or Codex), and upload changed files through the GitHub website
- **D.** Ask the coding agent to fork, clone and push for you, so the setup and every later commit happen in one place

## Step 2 — step-02-how-ai-workers-work

**1.** A founder's first agent loop keeps calling a search tool again and again on a confusing question, and a test run cost $40 overnight. What should the loop's own code include? *Choose one.*

- **A.** A line in the system prompt asking the model to stop after five tool calls and to keep its costs low
- **B.** A bigger model: a smarter model would understand the question and would stop searching sooner
- **C.** A larger context window, so the model can see every earlier search result and notice that it is repeating itself
- **D.** A turn cap and a dollar cap that the code enforces, stopping the loop when either is reached

**2.** A worker's loop receives a model response whose stop reason says the model wants a tool. What should the loop's code do next? *Choose one.*

- **A.** Send the request back to the model with a note asking it to confirm the tool is really needed
- **B.** Treat the response as the final answer and show it to the user; the model has stopped writing text
- **C.** Run the requested tool, send its result back to the model in the next call, and continue the loop
- **D.** Run the tool, then show the tool's result to the user as the run's final answer

**3.** Exhibit: a trace from one run of a support worker.

| Call | Input tokens | Output tokens | Tool requested |
| --- | --- | --- | --- |
| 1 | 2,000 | 100 | lookup_order |
| 2 | 2,600 | 120 | lookup_order |
| 3 | 3,200 | 150 | none |

What does the trace show? *Choose one.*

- **A.** Each call resends the conversation so far, so input tokens grow every turn, and the same tool ran twice
- **B.** The worker should be moved to a bigger model: three calls show that it can't do the job in one call
- **C.** The run failed; the last call requested no tool and therefore produced no answer for the customer
- **D.** The model's output is the main cost of the run, so shorter answers would make the most difference to the cost

**4.** A founder wants the worker's test suite to run in CI on every change, without an API key and without spending money. What makes that possible? *Choose one.*

- **A.** Tests that call the cheapest model available, so each run costs only a few cents rather than nothing at all
- **B.** Tests that run from recorded model answers, so the loop's logic is checked against saved responses
- **C.** Tests that call the model on a free tier, with the key held in the CI system's secret store
- **D.** Tests that mock the whole loop function, so only the code around the loop is exercised

**5.** Which TWO statements about an MCP server are accurate? *Choose two.*

- **A.** It is a model that a company trains on its own data, so that the AI app can answer about that company
- **B.** It replaces the agent loop: the server decides which tool to call next and when the job is finished
- **C.** It offers tools, resources and prompts in a standard way that different AI apps can use
- **D.** One remote MCP server can be used from Claude, from ChatGPT and from the founder's own worker

**6.** A worker answers questions about shipping times. A model call costs $3 per million input tokens and $15 per million output tokens. A typical job uses 20,000 input tokens and 1,000 output tokens. What does one job cost in model calls? *Choose one.*

- **A.** $0.060
- **B.** $0.075
- **C.** $0.090
- **D.** $0.360

**7.** A founder's teammate asks what makes an AI Worker different from a single agent loop. Which answer is best? *Choose one.*

- **A.** A worker is a loop made dependable: it has a job, tools, memory, limits, a reviewer and a known cost per result
- **B.** A worker is an agent loop deployed on a server, so it keeps running while the founder's laptop is off
- **C.** A worker uses a much larger model than a loop does, which lets it handle whole jobs instead of single questions
- **D.** A worker is several agent loops working together, each with its own model and its own role in the job

**8.** A founder's trace shows a run stopped at the turn cap with no answer. The question was simple. What should they look at first? *Choose one.*

- **A.** The model choice; a stronger model would have answered a simple question like this in a single turn
- **B.** The turn cap, which should be raised until simple questions like this one can finish without hitting it
- **C.** The tool results in the trace, to see whether a tool returned something the model couldn't use and kept retrying
- **D.** The system prompt, which should tell the model that the question is simple and it should answer at once

**9.** Put these parts of one agent loop turn in the right order: (1) your code runs the requested tool; (2) the model's response asks for a tool; (3) your code sends the model the conversation and the tool list; (4) your code sends the tool result back in the next call. *Choose one.*

- **A.** 1, 3, 2, 4
- **B.** 2, 3, 1, 4
- **C.** 3, 1, 2, 4
- **D.** 3, 2, 1, 4

**10.** A founder compares the per-token prices of two models and picks the cheaper one for their worker. Why can this choice raise the cost of the business? *Choose one.*

- **A.** The cheaper model may get more jobs wrong, and rework costs money; cost per successful job counts
- **B.** Cheaper models can't call tools at all, so the worker would need extra code that costs more to maintain
- **C.** Per-token prices change every week, so a choice based on today's prices will be wrong within a month
- **D.** A cheaper model has a smaller context window, so long jobs would have to be split into several runs

**11.** A founder's worker has one tool, `lookup`, described as "Looks things up." The model often skips it and guesses a category instead. What should change first? *Choose one.*

- **A.** Add a line to the system prompt telling the model to use its tools before it answers
- **B.** Name and describe the tool for what it does and when to use it, with a typed input schema
- **C.** Switch to a larger model that is better at judging when a tool would help with a question
- **D.** Raise the turn cap, so the model gets more chances to decide to call the tool on its own

## Step 3 — step-03-code-you-can-direct

**1.** A founder asks their coding agent to write a function that splits an invoice total into tax and net amounts. Which order of work follows the build method? *Choose one.*

- **A.** Write a short spec with the awkward cases, write failing tests from it, then let the agent write code until they pass
- **B.** Let the agent write the function, then ask the agent to write tests that cover everything the function already does
- **C.** Ask the agent for the function and its tests in a single message, so they come out consistent with each other
- **D.** Write the function by hand first, so the founder understands it, then ask the agent to write tests for it afterwards

**2.** A founder's failing tests start passing after the coding agent's latest change. The diff shows the agent edited the test file to change an expected value. What should the founder do? *Choose one.*

- **A.** Accept it: the agent probably found a mistake in the test and corrected it while it fixed the code
- **B.** Reject the test change, restore the founder's expected value, and have the agent fix the code instead
- **C.** Accept the change, but add a comment to the test saying the agent changed the expected value on that date
- **D.** Delete the test; a test that has to be changed this often is obviously more trouble than it is worth

**3.** A founder reviews code the agent wrote to match bank lines with recorded transactions. All tests pass. Which TWO review checks still matter most? *Choose two.*

- **A.** Check that each function has a type signature, so the type checker covers every value it handles
- **B.** Run the tests a second time to make sure they really pass and weren't just lucky on the first run
- **C.** Compare the code with the spec's awkward cases, such as two transactions with the same amount, and check each is tested
- **D.** Look for behaviour the spec never asked for, such as silently dropping lines that don't parse

**4.** Exhibit: test output.

```
FAIL  match.test.ts > two lines, same amount, same day
  Expected: [{ line: 7, tx: "T-104" }, { line: 8, tx: "T-105" }]
  Received: [{ line: 7, tx: "T-104" }, { line: 8, tx: "T-104" }]
```

What went wrong? *Choose one.*

- **A.** The code matched line 8 before line 7, so the results came back in the wrong order
- **B.** The test is wrong: with equal amounts and dates, either transaction is an acceptable match
- **C.** The code matched the lines in the wrong order, so line 7 should have matched T-105
- **D.** The code matched both bank lines to the same transaction instead of a different one each

**5.** A founder who doesn't yet read TypeScript well wonders why the academy uses it for the product. What is the strongest reason for a founder to learn to read it? *Choose one.*

- **A.** The whole stack uses it, and types catch many mistakes in the agent's code before it runs
- **B.** TypeScript's types replace most unit tests, so the founder has far less test code to read
- **C.** TypeScript runs faster than JavaScript in a Worker, which keeps the cost per job down
- **D.** Most developers know TypeScript, so the founder can hand the code to a hire later

**6.** A function fetches an exchange rate and returns a converted price, but in tests it sometimes returns a promise instead of a number. What is the most likely cause? *Choose one.*

- **A.** The test runner is too slow, so it reads the value before the function has finished converting the price
- **B.** The code calls the async fetch but doesn't await it, so the value returned is a pending promise
- **C.** The exchange-rate service is down, so the code returns a promise as a placeholder value until the service recovers
- **D.** The rate comes back as text, and the runtime wraps text responses in a promise for parsing

**7.** A founder's spec for a discount rule lists the normal case only. The agent's code passes its tests, then a customer with a zero-value order gets a negative total. What change to the method prevents this class of bug? *Choose one.*

- **A.** Ask the agent to add input checks wherever it thinks they might be useful, the next time it changes the code
- **B.** Ask the agent to write extra tests for any edge cases it can think of once the code is done
- **C.** List awkward cases in the spec, such as zero, negative and huge values, with a failing test for each
- **D.** Add a check at checkout that blocks any order whose total comes out negative, and alert the founder

**8.** Put these in the order a founder should use for one small feature: (1) review the agent's code against the spec with a checklist; (2) write the failing tests; (3) write the one-page spec; (4) let the agent write code until the tests pass. *Choose one.*

- **A.** 3, 2, 4, 1
- **B.** 2, 3, 4, 1
- **C.** 3, 4, 2, 1
- **D.** 4, 3, 2, 1

**9.** A founder's review checklist for code the agent wrote has grown to 60 items, and reviews now take hours. Which change keeps reviews effective? *Choose one.*

- **A.** Hire a part-time reviewer to work through the 60 items, so the founder reviews nothing at all
- **B.** Ask the agent to review its own code against the 60 items, and read only the items it marks as failed
- **C.** Review only every third change in full, and skim the others, so that the average review time comes down
- **D.** Automate the checks code can do (formatting, types, tests, banned imports) and keep review for judgment

**10.** After a change by the coding agent, 3 of 120 tests fail. The founder wants to keep iterating quickly while the agent fixes them. What is the sensible way to rerun tests? *Choose one.*

- **A.** Mark the three tests as skipped for now, so that the suite is green and the agent can move on to other work
- **B.** Skip the tests until all three fixes are done, then run the full suite once at the very end of the day
- **C.** Rerun only the three failing tests after each fix, then run the whole suite once before committing
- **D.** Rerun the full suite after every small fix, so that nothing can ever slip through between the fixes

## Step 4 — step-04-agent-skills

**1.** A founder writes a skill for drafting customer apology emails. Claude Code (or Codex) never uses it, even when asked to "write a sorry note to a customer". What is the most likely problem? *Choose one.*

- **A.** The skill's name is too generic, so the agent confuses it with its own built-in writing ability
- **B.** The skill's instructions are too short, so the agent decides that they aren't worth loading for a real request
- **C.** The skill has no example emails in it, so the agent can't tell that it is for writing emails
- **D.** The skill's description doesn't say when to use it in the words a request would use, so the agent never loads it

**2.** A founder has a 40-page procedure for preparing a client's quarterly report. It is needed only a few times a quarter. Where should it live? *Choose one.*

- **A.** In a long message the founder pastes at the start of every session that might involve a quarterly report
- **B.** In a skill, so the agent reads its one-line description every session and loads the full procedure only when needed
- **C.** In a fine-tuned model trained on the procedure, so that the agent knows it without reading anything at all
- **D.** In the standing instructions file, so the agent has the whole procedure in every session

**3.** A teammate finds a popular third-party skill that "makes the agent faster at database work" and wants to install it in the company's repository. What should the founder do first? *Choose one.*

- **A.** Ask the agent whether the skill is safe: the agent can read the skill faster than any person could
- **B.** Install it, and review the skill only if the agent starts behaving oddly with the database
- **C.** Read the skill's files, including any scripts it runs, before installing it in the repository
- **D.** Install it from the author's official repository, which is safer than copying it from a forum

**4.** A founder needs the agent to do three things. Which TWO are better served by something other than a skill? *Choose two.*

- **A.** Block every commit that contains a secret, whatever the agent intends
- **B.** Read the customer's live order data from the company's database during a session
- **C.** Follow the expert's method for classifying expenses whenever an expense needs a category
- **D.** Draft a customer-ready summary in the house style whenever the founder asks for one

**5.** A founder interviews an accountant to write a skill that decides whether a purchase is a business or personal expense. Which content makes the skill most useful? *Choose one.*

- **A.** A list of the 500 most common purchases, each with the category the accountant chose for it
- **B.** A general summary of accounting principles from a textbook, so that the skill covers every possible case
- **C.** The accountant's rules, each with a real example and source, and when the accountant would ask first
- **D.** The accountant's verdicts on last year's 200 hardest purchases, for the agent to copy

**6.** Exhibit: a skill's frontmatter.

```
name: reports
description: Helps with reports.
```

The agent loads this skill for invoices, emails and meeting notes, and makes a mess of them. What is the best fix? *Choose one.*

- **A.** Add keywords to the description, such as report, summary and notes, to help it match requests
- **B.** Delete the skill and paste the report instructions into the standing instructions file for every session
- **C.** Add more instructions to the body of the skill telling the agent to ignore it for invoices and emails
- **D.** Rewrite the description to say exactly which reports it is for and when to use it, and when not to

**7.** A founder keeps skills for the whole team in the company's repository rather than on their own laptop. What is the main benefit? *Choose one.*

- **A.** They are versioned with the code, reviewed like code, and used the same way by every agent
- **B.** Skills in the repository load in every session, so the agent never forgets the method
- **C.** Skills in the repository are backed up with it, so a lost laptop doesn't lose the procedures
- **D.** Repository skills override each teammate's personal skills, so everyone works the same way

**8.** A founder writes a skill from interviewing their expert. Put these in the best order: (1) fix the description where the agent misused the skill; (2) test the skill on real inputs and watch when the agent uses it; (3) have the expert check the rules and examples; (4) write the skill's rules, examples and description. *Choose one.*

- **A.** 4, 1, 2, 3
- **B.** 3, 4, 1, 2
- **C.** 4, 3, 2, 1
- **D.** 2, 4, 3, 1

**9.** A founder notices that their always-on standing instructions file has grown to 900 lines, and the agent now misses details in tasks. What is the best change? *Choose one.*

- **A.** Ask the agent to read the whole file more carefully at the start of every task
- **B.** Ask the agent to summarize the 900 lines into 100 and replace the file with its summary at once
- **C.** Move the whole file into a single skill, so that it is only loaded when the agent decides that it needs it
- **D.** Keep only rules every session needs in the instructions file, and move task-specific procedures into skills

**10.** Why do the academy and its sources describe skills as a way an AI-native company protects its know-how? *Choose one.*

- **A.** They keep procedures out of the model's training data, so no model provider can learn them
- **B.** They turn an expert's judgment, otherwise in one person's head, into versioned files every agent follows
- **C.** They make the company's agent faster than a competitor's agent, which is what keeps customers loyal to it
- **D.** They let the company license its method to other startups through a skills marketplace

**11.** A founder tests a new invoice-chasing skill on three real inputs, and it handles all three well. Why does the academy also ask for one request that should not trigger it? *Choose one.*

- **A.** To check the skill's body still works when an input is empty or badly formatted
- **B.** To prove the agent can't read the skill's files unless the founder names them
- **C.** To measure how many tokens the skill adds to every conversation in the repository
- **D.** To catch a description so broad that the skill loads for work it wasn't written for

## Step 7 — step-07-choose-your-vertical

**1.** A founder says their startup will be "AI for healthcare". Which rewrite turns it into a vertical in the academy's sense? *Choose one.*

- **A.** "An AI assistant for physiotherapists that suggests treatment plans for any condition"
- **B.** "Preparing insurance claims for every kind of healthcare provider, filed within one working day"
- **C.** "A chatbot that answers physiotherapy clinics' patient questions, built on the best available model"
- **D.** "Preparing insurance pre-authorization requests for independent physiotherapy clinics, within a day"

**2.** A founder can sell either software that helps bookkeepers work faster, or finished monthly books for small shops. Which TWO statements describe selling the finished work? *Choose two.*

- **A.** The company charges a monthly fee per seat, however many results each seat produces in the month
- **B.** The customer pays for a result, such as books closed by a date, rather than for access to a tool
- **C.** The company takes on responsibility for the quality of the result, with a person who signs what customers rely on
- **D.** The customer's staff still do the work, using the startup's product to do it more quickly than before

**3.** A founder has evidence that two groups need their product: large retail chains and independent shops with one to three outlets. They can reach many independent shop owners through a trade association they belong to. Which beachhead fits the academy's definition best? *Choose one.*

- **A.** Independent shops with one to three outlets, reached through the trade association the founder can use
- **B.** Whichever group replies first to a mass email campaign sent to both groups in the same week
- **C.** Large retail chains: each pays far more per contract than any small shop and needs fewer sales
- **D.** Both groups at once, so the company learns from each kind of customer in parallel and keeps options open

**4.** A founder scored their favourite vertical highly on all eight tests, with notes like "seems likely" and "I think so" as evidence. What should change before the score counts? *Choose one.*

- **A.** The vertical should be scored again a week later, to check that the founder still feels the same way about it
- **B.** The scores should be checked by the agent, which can search for sources the founder missed
- **C.** More tests should be added, so that a single optimistic score has less weight in the total than it has now
- **D.** Each score needs evidence, such as a source, number or conversation, and the agent argues against it first

**5.** A founder answers the four PPP questions for a market. The vendors have complete APIs, busy marketplaces and no standard between them, but the work is one-off advice that differs every time and can't be checked against a rule.
What does this point to? *Choose one.*

- **A.** Native first; one-off advice that differs every time is best kept in the startup's own records from the start
- **B.** Pivot first: a market without a standard needs its own platform
- **C.** The work doesn't suit an AI Worker, so the vertical itself needs rethinking, not just the route
- **D.** Piggyback first; three of the four questions are answered yes

**6.** A startup will sell to dental practices, which all run one of four practice-management systems. Each system has a stable API and its own app marketplace where practices look for add-ons. Under the PPP strategy, which route fits better? *Choose one.*

- **A.** Piggyback first: work inside those systems through adapters and list in their marketplaces
- **B.** Native first: ask each practice to move its records into the startup's own system from the very first day
- **C.** Neither: build one system for all four vendors' customers, and replace all four systems within two years
- **D.** Piggyback on one vendor only, and tell practices on the other three systems to switch to that one

**7.** A founder records each choice in a decision log. Which entry is most useful? *Choose one.*

- **A.** "The agent recommended clinics after a long discussion of the options, so we followed its advice and moved on"
- **B.** "4 Jan: clinics over hospitals or both; decided by me; why: two referrals; revisit if no pilot by March"
- **C.** "Clinics. Hospitals are too slow. We might revisit this later on in the year if it doesn't work out"
- **D.** "Decided to go with clinics: it felt like the right call after thinking it over with the team for a week"

**8.** Exhibit: a founder's vertical screen (score 1 to 5).

| Test | Score | Evidence |
| --- | --- | --- |
| Pain is costly | 5 | 3 owners pay $400/month for it |
| Buyer reachable | 2 | No contacts yet |
| Work is checkable | 5 | Expert can verify each result |
| Founder edge | 1 | None |

What does the screen suggest? *Choose one.*

- **A.** The work is promising, but reach and the founder's edge are weak; find a way in or a partner before committing
- **B.** The vertical is clearly strong; its average score is above 3 and its highest scores are both perfect fives
- **C.** The vertical is ready to build: its two weakest tests can be fixed after launch
- **D.** The vertical should be rejected; any score below 3 on any test should rule a vertical out

**9.** A founder records the entry route in the vertical decision. Why does the academy ask them to revisit it at each gate? *Choose one.*

- **A.** Because each gate is a chance to switch to a route a competitor is using successfully
- **B.** Because the first route must give way to native first once the startup has paying customers
- **C.** Because vendors change their marketplaces every month, so any route expires after a gate
- **D.** The route is a choice based on evidence, and new evidence about the vendors or customers can change it

**10.** A founder chose native first for a market where the work lives in spreadsheets and email. A year later most customers say they would like the worker to post directly into an accounting system some of them have started using. What does the PPP strategy suggest? *Choose one.*

- **A.** Rebuild the product as a plugin for that accounting system, and retire the native records completely
- **B.** Revisit the route: add an adapter for that system behind the same port, held to the same contract tests
- **C.** Keep native first, and export entries to a file that customers import into that system
- **D.** Wait until every customer uses that system, then switch the product to piggyback on it

**11.** Before scoring their favourite vertical, a founder asks the coding agent to argue against it as a sceptical investor, and gets five objections. What should the founder do with them? *Choose one.*

- **A.** Score the vertical first, then read the objections to see which ones the scores already answer
- **B.** Write down what evidence would prove each objection wrong, and look for it while scoring
- **C.** Ask the agent to rank the objections, and drop any that it rates as less than likely
- **D.** Keep the vertical if most objections are generic, as any AI startup would face them too

## Step 8 — step-08-the-founding-pair

**1.** A founding pair is an accountant and an AI builder. They disagree about whether the worker may post an unusual journal entry without review. Who should decide, and how? *Choose one.*

- **A.** The builder decides: the builder controls the code that would let the entry post
- **B.** Whoever has more years in the field decides, and the other partner records the reasons
- **C.** They ask the first pilot customer which way to go; the customer bears the risk
- **D.** The accountant decides; rules of the work are the expert's, as their agreement says

**2.** A solo builder with no accountant asks their coding agent to write twenty bookkeeping rules for their worker. What is the right way to use them? *Choose one.*

- **A.** Have the agent check its rules against three textbooks, then use them in the product
- **B.** Use them in the product: the agent was trained on many accounting texts
- **C.** Use them as a draft to learn from; a qualified accountant corrects and approves each one first
- **D.** Use them only for customers who agree in writing that their books will be kept by an AI without review

**3.** A startup keeps its expert's rules in an approved knowledge record. A new rule the expert is still considering sits in it as a draft. What should the worker see? *Choose one.*

- **A.** Only approved rules; the draft reaches the worker after the expert approves and admits it
- **B.** The draft, but only for jobs where the expert is on hand to review the result
- **C.** The approved rule, with the draft added as a comment so the worker knows what is coming
- **D.** Both, with the draft marked as provisional, so that the worker can use it carefully until it is approved

**4.** Which TWO belong in an expert rule captured for the worker? *Choose two.*

- **A.** A note on which competitor uses a similar rule, so the startup can show its rules are standard
- **B.** An example of the rule applied to a real case, showing what the worker should do
- **C.** The source the rule rests on, such as a regulation, a policy or the expert's documented practice
- **D.** The model's confidence that the rule is correct, written as a percentage next to the rule

**5.** A review contract for a worker that drafts tax filings should say what? *Choose one.*

- **A.** What a person checks in each filing, who checks it, and what they sign before it reaches the customer
- **B.** Which model the worker uses, so that the reviewer knows how much to trust each filing that it produces
- **C.** The error rate the startup will accept, measured each month against the expert's checks
- **D.** How fast the worker must finish each filing, so customers know when to expect their results

**6.** A builder and an accountant found a company that will piggyback on accounting systems. Under the PPP strategy, what does the accountant's judgment become? *Choose one.*

- **A.** Nothing the product holds itself; the vendors' systems already hold the rules
- **B.** The knowledge the expert-in-the-middle works by, captured as approved rules, and part of the moat
- **C.** Training data for the vendor's own AI features, shared under the marketplace's terms
- **D.** A one-time setup of each customer's account, after which the vendor's rules take over

**7.** Exhibit: two entries in a startup's knowledge record.

| Document | Version | Status |
| --- | --- | --- |
| expense-rules | 3 | approved by expert, admitted |
| expense-rules | 4 | draft |

A worker's answer cites "expense-rules, version 4". What does this show? *Choose one.*

- **A.** The worker is up to date: it cites the newest version of the rules in the knowledge record
- **B.** The expert must approve version 4 immediately, so that the worker's answer becomes correct after the fact
- **C.** The record is working; the worker cited a version, so the answer can be traced
- **D.** A draft reached the worker, which the record's design should prevent; the citation should be to version 3

**8.** A builder joins an expert who has run a bookkeeping practice for fifteen years. How should the builder capture the expert's judgment most efficiently? *Choose one.*

- **A.** Walk through real past cases with the expert, asking what they decided and why, and write rules from them
- **B.** Record the expert's working day on video, and have the agent extract the rules from the recording
- **C.** Have the agent draft rules from the field's textbooks, and the expert tick the acceptable ones
- **D.** Ask the expert to write down every rule they know in one long document before any building starts

**9.** A solo founder with no partner is about to run a pilot in which customers will rely on the worker's rules. What does the academy require, in place of a partner, before the pilot starts? *Choose one.*

- **A.** A coding agent that plays the expert, with an online forum of professionals checking its rules
- **B.** A committed expert: a professional who agrees to write or approve the rules and sign the review contract
- **C.** Customer reviews of competitors, which show what experts in the field consider correct work
- **D.** A paid online course in the field, completed by the founder before building the product

**10.** Why does a startup keep its expert's rules in a governed record with versions, rather than in the worker's prompt? *Choose one.*

- **A.** So the rules can be shared with customers, who see exactly what the worker follows
- **B.** So that the prompt stays short, and the worker looks rules up only when it needs them
- **C.** So the model can update a rule itself when a job shows that the rule was wrong
- **D.** So each rule's approval, version and source are known, and a change is reviewed before release

## Step 9 — step-09-a-problem-you-can-test

**1.** Which problem statement can be proved wrong? *Choose one.*

- **A.** "The property management market is worth billions of dollars and is ready for disruption by AI-native tools like ours"
- **B.** "Owners of 2 to 5 rental flats spend 4 to 8 hours a month chasing late rent, and use spreadsheets or nothing"
- **C.** "Our AI will save landlords time and money by automating everything they currently do by hand"
- **D.** "Landlords find property management stressful and would welcome a smarter way of handling it"

**2.** A founder's idea depends on several beliefs. Which is the riskiest assumption? *Choose one.*

- **A.** The model can write a weekly summary of the appointment data in under a minute
- **B.** The founder can build a working first version of the product in about six weeks
- **C.** Clinic managers will let an outside service read their patients' appointment data
- **D.** Clinic managers would like their weekly reports to be formatted in a cleaner layout

**3.** A founder writes a kill criterion before interviews. Which one is best? *Choose one.*

- **A.** "If fewer than 4 of 10 owners paid for help with this last year, we change the problem or buyer"
- **B.** "If the interviews go badly, we will rethink the idea and decide what to do next with the team"
- **C.** "If nobody likes the idea after hearing the pitch, we will stop and look for a new idea to test"
- **D.** "If at least 7 of 10 owners say the idea would help them, we go ahead and build it"

**4.** A founder says their only competitor is a large software company. Interviews show most owners use a spreadsheet and a part-time bookkeeper. What does the founder's statement miss? *Choose one.*

- **A.** That the software company will soon copy the founder, so the founder should move faster than it can
- **B.** That the software company sells mainly to large firms, so it isn't a competitor for small owners
- **C.** That bookkeepers are customers, not competitors, so the founder should sell to them instead of owners
- **D.** The current alternative, the spreadsheet and bookkeeper, is the real competitor though it isn't software

**5.** Which TWO actions sharpen a problem hypothesis in rounds before interviews? *Choose two.*

- **A.** Replace vague words like "struggle" with numbers a person could report, such as hours or money per month
- **B.** Add more benefits of the solution, so the hypothesis shows why customers will want the product
- **C.** Widen the target group, so that more people fit the hypothesis and the market looks larger
- **D.** Ask the coding agent to argue against the problem, and write down the strongest objection and what would settle it

**6.** With an AI coding agent a founder could build a working demo by tonight. Why does the academy say that isn't validation? *Choose one.*

- **A.** A demo shown to friends gets kind feedback, so it should be shown to strangers instead
- **B.** A demo counts as validation only once a stranger says they would use it every single week
- **C.** A demo proves it can be built, not that anyone has the problem or would pay
- **D.** A demo built in one night will have too many bugs to show to anyone, so it can't be used

**7.** Exhibit: a founder's hypothesis table.

| Assumption | Must be true | If false |
| --- | --- | --- |
| Owners spend 6+ hours a month | 6 of 10 report it | Change buyer |
| Owners pay for help today | 4 of 10 pay | ? |
| Owners trust AI with their books | — | — |

What should the founder add? *Choose one.*

- **A.** A fourth assumption about the product's main features, so that the table covers the solution as well as the problem
- **B.** What must be true and what they will do if false for the second and third assumptions, before the interviews
- **C.** Nothing: the first assumption is the only one that interviews can actually test
- **D.** A column for the agent's estimate of how likely each assumption is to be true

**8.** After ten interviews, a founder's riskiest assumption is shown to be false. What does the academy expect? *Choose one.*

- **A.** Follow the plan written before the interviews: change the buyer, the problem or the approach, and record why
- **B.** Run ten more interviews with a different kind of owner before changing anything
- **C.** Reword the assumption so that the interview results now support it, and continue as planned
- **D.** Ignore the result for now; ten interviews is too small a sample to change a startup's direction on its own

**9.** Put these in the order a founder should use: (1) write the riskiest assumptions with thresholds; (2) hold interviews; (3) write the problem hypothesis; (4) sharpen it until a stranger could test it. *Choose one.*

- **A.** 3, 1, 2, 4
- **B.** 1, 3, 4, 2
- **C.** 2, 3, 4, 1
- **D.** 3, 4, 1, 2

**10.** A founder's hypothesis says shop owners "lose money" to late bookkeeping. Which revision is most testable? *Choose one.*

- **A.** "Owners lose an average of $2,000 a year, most of it because their bookkeeping runs weeks behind"
- **B.** "Owners spot cash shortfalls about three weeks late, and paid an overdraft fee in the past six months"
- **C.** "Owners would save money if they had an AI bookkeeper keeping their books up to date every day"
- **D.** "Owners agree that bookkeeping is one of the most frustrating parts of running a small business"

## Step 10 — step-10-market-and-competitors

**1.** A founder sizes their market by saying "the global accounting market is $600 billion, and if we win 1 percent we make $6 billion". What is the main problem? *Choose one.*

- **A.** One percent is too ambitious; the founder should use 0.1 percent to be more conservative instead
- **B.** It counts revenue, not profit; a market should be sized by what buyers could save
- **C.** It uses a global figure; the founder should take the share for their own country instead
- **D.** It is top-down: a share of a huge number with no count of buyers you can reach or what each spends

**2.** A founder sizes the serviceable market for a worker that prepares month-end reports for small restaurants. There are 12,000 restaurants in the founder's region; 40 percent have no in-house accountant; each would pay $150 a month. What is the annual serviceable market? *Choose one.*

- **A.** $1.8 million
- **B.** $8.64 million
- **C.** $21.6 million
- **D.** $720,000

**3.** A founder researches competitors with an AI research tool and finds strong support for their idea in every source. What trap does the academy warn about? *Choose one.*

- **A.** Loss of objectivity: a tool that can find anything finds support for anything, so ask for the case against
- **B.** Scope creep: the founder is adding features because the research makes every one of them look needed
- **C.** Competitor neglect: the founder has assumed that no other company is already working on the same problem
- **D.** Price anchoring: the founder will set a price too low because competitors' prices seem low

**4.** Which TWO count as indirect competitors for a startup that schedules shifts for small cafés? *Choose two.*

- **A.** A large hospital's rostering system, sold only to health services
- **B.** A bank's business account, which cafés use to pay their staff
- **C.** The owner's group chat with staff, where shifts are swapped by message
- **D.** A printed weekly rota pinned up in the café's back room

**5.** A founder mines public reviews of a competitor's bookkeeping app. What is the most useful thing to look for? *Choose one.*

- **A.** Repeated complaints about work the app leaves undone, in the buyers' own words
- **B.** The app's star rating compared with other apps, to see which competitor is most popular
- **C.** Reviewers' names and companies, to contact them directly with an offer to switch
- **D.** Positive reviews only, to learn which features the founder must copy to compete

**6.** A founder maps competitors for a worker that serves small accounting firms. Two incumbents hold most firms' books. What should the map record about them, beyond their features? *Choose one.*

- **A.** Their market share and growth, to judge which one the startup should attack first
- **B.** Whether each has a stable API with writes and an app marketplace the firms actually use
- **C.** Their support quality: unhappy customers of an incumbent are the easiest to win
- **D.** Their prices, so the startup can position its offer below the incumbents' plans

**7.** A founder makes the strongest case for each competitor winning instead of them. Why is this useful? *Choose one.*

- **A.** It makes the founder's pitch more credible; investors trust founders who know rivals
- **B.** It prepares the founder to counter each competitor's pitch in sales calls with buyers
- **C.** It shows which buyers each competitor will keep, so the founder aims at the ones they can win
- **D.** It shows which features each competitor lacks, so the first version can fill those gaps

**8.** Exhibit: a founder's trends.

| Trend | Effect |
| --- | --- |
| New e-invoicing rule from next year | ? |
| Owners' rising trust in AI tools | Tailwind |
| A large bank launching free bookkeeping | ? |

For a startup that closes small businesses' books, how should the two unknown trends be marked? *Choose one.*

- **A.** Both should stay unmarked until the founder has interviewed owners about each one
- **B.** The e-invoicing rule is likely a tailwind (new work); the bank's free tool is a headwind (a free alternative)
- **C.** The e-invoicing rule is a headwind (new compliance cost); the bank's tool a tailwind (owners go online)
- **D.** Both are headwinds: new rules and a new free competitor each make the market harder to enter

**9.** A founder's market size rests on the assumption that each customer pays $200 a month. Interviews later show most pay $60 a month for help today. What should the founder do? *Choose one.*

- **A.** Resize the market with the evidence from interviews, state the new assumption, and reconsider the price
- **B.** Average the two figures and use $130 a month, so that both the original assumption and the evidence are respected
- **C.** Keep $200 but halve the number of reachable customers, so the total stays defensible
- **D.** Keep $200; the product will be much better than what owners pay $60 for today

**10.** Two incumbents hold most small firms' books, and both run busy marketplaces. Their APIs are read-only: a worker can read entries but not post them. The founder's worker must post entries.
What does the competitor map suggest for the route? *Choose one.*

- **A.** Piggyback first anyway, reading through the API and asking customers to type the entries
- **B.** Build its own accounting system first, then invite firms to move their books across
- **C.** Native first for the work that needs writes, and check again if the vendors open writes
- **D.** Piggyback first, posting entries by driving the vendors' screens with a browser

**11.** A founder selling a scheduling worker to small clinics finds that the nurses love it, the practice manager would recommend it, and the owner-doctor signs every purchase over $100. Who is the budget holder? *Choose one.*

- **A.** The nurses, who would use it every day and feel the problem most
- **B.** The practice manager, who would recommend it and run the rollout
- **C.** The owner-doctor, who signs every purchase over $100 for the practice
- **D.** Whoever replies first to the outreach, as the one most interested

**12.** A founder aims for a $1 billion company. At a revenue multiple of 10, labelled as an assumption, it needs $100 million a year. At $2,000 per customer a year that is 50,000 customers, but the SAM holds 8,000. What does the road to scale call for? *Choose one.*

- **A.** Raising the price to $12,500 a year, which brings the customers it needs inside the SAM
- **B.** Choosing a multiple of 50 instead, the figure that makes 8,000 customers enough for the target
- **C.** An expansion path into further markets, or an honest verdict that one market can't carry it
- **D.** Leaving the target valuation out of the plan, as valuations can't be predicted at this stage

## Step 11 — step-11-plan-customer-discovery

**1.** A founder's interview guide includes: "Would you pay $50 a month for an AI that does your payroll?" What is wrong with the question? *Choose one.*

- **A.** It asks about the future and pitches the product, so it invites a polite yes that predicts nothing
- **B.** It names a price, so the answer depends more on the price than on the problem
- **C.** It mentions AI, which makes many people nervous, so the word should be replaced with "software" throughout
- **D.** It is a closed question, so the founder should ask for a 1-to-10 rating instead

**2.** Which question is the best opener for a discovery interview with a small-hotel manager about guest invoicing? *Choose one.*

- **A.** "How do you feel about the way invoicing works at most hotels these days?"
- **B.** "If an assistant handled all invoicing, how much time would you save each week?"
- **C.** "Tell me about the last time an invoice to a guest went wrong. What happened?"
- **D.** "Don't you find that invoicing takes much more time than it really should?"

**3.** A manager answers, "Oh, invoicing is fine, mostly." What is the best probe? *Choose one.*

- **A.** "OK. Let's move on to the next question, about staff schedules."
- **B.** "When was the last time it wasn't fine? Walk me through it."
- **C.** "Are you sure? Most managers I've spoken to say it is a real problem."
- **D.** "Could you rate it from 1 to 10, so I can compare your answer with other managers?"

**4.** Which TWO belong in a founder's consent script before an interview? *Choose two.*

- **A.** Asking permission to take notes or record, before the conversation starts
- **B.** A short pitch of the product, so the person knows why the founder is asking questions
- **C.** A note that the founder may quote them by name in a later pitch deck
- **D.** Saying how the notes will be anonymized and stored, and that the person can stop at any time

**5.** A founder sets up an interview tracker in the company repository. Which row is acceptable? *Choose one.*

- **A.** "Owner of the bakery on 5th Street next to the station | 12 Mar | debrief done"
- **B.** "Maria Lopez, Sunrise Bakery | maria@sunrise.example | 12 Mar | debrief done"
- **C.** "I-07 | bakery owner, 2 outlets | 12 Mar | consented to notes | debrief done"
- **D.** "B-07 | Sunrise Bakery, owner, 2 outlets | 12 Mar | consented | debrief done"

**6.** A founder's target profile reads: "small business owners". What makes it more useful? *Choose one.*

- **A.** Keeping it broad until after the interviews, then narrowing it to whoever liked the idea most
- **B.** Naming the type of business, its size, the role of the person and where they can be found
- **C.** Adding an age range and gender, so the founder can compare answers across groups
- **D.** Adding "who are interested in AI", so that every interviewee will be open to the founder's idea

**7.** A founder asks their coding agent to audit their interview guide. Which kinds of question should the audit flag? *Choose one.*

- **A.** Questions about money: people won't discuss their spending with a stranger
- **B.** Open questions without a 1-to-10 scale; numbered answers are easier to analyse
- **C.** Questions longer than one sentence, which should be split so each asks only one thing
- **D.** Questions that lead, look to the future, are too broad, or invite a socially desirable answer

**8.** A founder's outreach message to busy clinic managers gets no replies. Which revision is most likely to work? *Choose one.*

- **A.** A short note: who the founder is, why this manager, and a request for 20 minutes about one task
- **B.** The same message with a large discount on the future product offered to anyone who agrees to talk
- **C.** The same message sent to five times as many clinics, to reach enough replies
- **D.** A longer message explaining the product's features in detail, so the manager sees its value first

**9.** Exhibit: three questions from a founder's interview guide.

1. "What did you do the last time a supplier invoice was wrong?"
2. "How much would you pay for software that fixes wrong invoices?"
3. "How many wrong invoices did you get last month, roughly?"

Which questions should stay? *Choose one.*

- **A.** Question 2 only: pricing is the most important thing a founder must learn as early as possible
- **B.** All three; each one asks about a different part of the same problem
- **C.** Questions 1 and 2: one asks about the past and one tests willingness to pay
- **D.** Questions 1 and 3, which ask about the past; question 2 asks for a prediction and should go

**10.** Put these in the right order for planning customer discovery: (1) audit the guide for bias with the agent; (2) write the target profile; (3) write the interview guide by hand; (4) draft outreach and set up the anonymized tracker. *Choose one.*

- **A.** 2, 1, 3, 4
- **B.** 4, 2, 3, 1
- **C.** 2, 3, 1, 4
- **D.** 3, 2, 1, 4

## Step 12 — step-12-talk-to-real-people

**1.** After eight interviews, a founder remembers the owner who said "I'd pay for that tomorrow" and forgets the three who shrugged. What practice counters this? *Choose one.*

- **A.** Recording every interview on video and keeping the videos in the repository
- **B.** Doing all the interviews in one week, so the founder's memory of each one is still fresh
- **C.** Writing a debrief the same day and a synthesis with evidence for and against side by side
- **D.** Asking a co-founder to sit in on each interview and give their own reading afterwards

**2.** A founder has only six real interviews after a month and a deadline next week. A friend suggests "filling in" four more from what people in that industry usually say. What does the academy say? *Choose one.*

- **A.** It is acceptable if the four are based on real conversations the founder overheard elsewhere
- **B.** Never invent one: fabricated evidence fails the step outright; submit six and explain in the notes
- **C.** It is acceptable if the invented interviews are marked as estimates in the tracker
- **D.** It is acceptable if an AI writes the four from the six real ones, as variations on them

**3.** Which TWO belong in a same-day debrief? *Choose two.*

- **A.** What confirmed the hypothesis and what challenged it, with the person's words
- **B.** The person's name and contact details, so the founder can send a thank-you note
- **C.** The founder's guess at which outcome the person would pay for, and roughly how much
- **D.** What surprised the founder, including anything that changes who has the problem

**4.** A synthesis after ten interviews shows seven confirmed the problem, but the three who didn't all run shops with more than five outlets. What is the most useful reading? *Choose one.*

- **A.** Large shops have the problem too but hide it, so they should be asked more pointed questions
- **B.** The hypothesis holds; seven of ten clears the bar, so the three can be noted and set aside
- **C.** The problem may belong to a segment, small shops, and the target profile should narrow to them
- **D.** The founder should interview ten more large shops to prove those three were wrong

**5.** A founder asks their coding agent whether the imbalance in their synthesis reflects the data or the founder's hopes. What should the agent be given? *Choose one.*

- **A.** The anonymized debriefs and the synthesis, with an instruction to check each claim
- **B.** Only the synthesis, so the agent judges the writing without being swayed by details
- **C.** The founder's pitch deck, so the agent understands what the founder hopes to prove
- **D.** The interview recordings with names, so the agent can hear each person's tone and judge for itself

**6.** Exhibit: one row from a synthesis.

| Claim | Evidence for | Evidence against |
| --- | --- | --- |
| Owners spend 6+ hours a month on books | I-02, I-04, I-05, I-09 | I-03 (bookkeeper does it, owner spends 1 hour) |

What is the best next step for this claim? *Choose one.*

- **A.** Ask I-03 again, to see whether they will change their answer on a second call
- **B.** Keep both columns, and check whether owners with a bookkeeper are a separate segment
- **C.** Move I-03 to a footnote; one interview is outweighed by four in support
- **D.** Mark the claim as supported, and revisit it if more owners say the same as I-03

**7.** A founder takes notes during interviews. Which note is most useful later? *Choose one.*

- **A.** "Typical owner with the usual bookkeeping problems that everyone mentions in these talks"
- **B.** "Would probably buy if the price is right, maybe around fifty dollars a month or so"
- **C.** "She was very positive about the idea and seemed excited to try something new"
- **D.** "Close took 3 evenings last month; missing invoice found on the 12th; paid $90 for a fix"

**8.** A founder plans to hold ten interviews. People's calendars mean they will take five weeks. What should the founder do meanwhile? *Choose one.*

- **A.** Debrief each as it happens, synthesize after five, and start the next step's reading
- **B.** Start building the core interaction now, so it is ready on the day the interviews finish
- **C.** Pass the Idea gate now, using the first three interviews, to keep the project on schedule
- **D.** Replace the remaining interviews with an online survey, which can be finished in a day

**9.** A grader asks to see the raw notes and consent of one interview. What does the academy expect the founder to do? *Choose one.*

- **A.** Refuse unless the grader signs a confidentiality agreement covering the notes
- **B.** Show them privately to the grader, without putting them in the repository
- **C.** Show an AI summary of the notes instead: a summary hides personal details
- **D.** Commit the raw notes to the repository, so the grader can read them there

**10.** Put these in the right order for one interview: (1) write the same-day debrief; (2) ask for consent; (3) ask about the last time the problem happened, and probe; (4) update the anonymized tracker. *Choose one.*

- **A.** 2, 3, 4, 1
- **B.** 3, 2, 1, 4
- **C.** 2, 3, 1, 4
- **D.** 2, 1, 3, 4

## Step 13 — step-13-price-it-before-you-build

**1.** A founder plans to set the price after building the product. What does the academy say goes wrong? *Choose one.*

- **A.** Each job may turn out to cost more than they can charge, once it is costly to change
- **B.** Customers anchor on the first price they hear, so it must be set high from the start
- **C.** The cost of building will be unknown, so the price can't recover the development spend
- **D.** Competitors will copy the price as soon as it is published, so it must be kept secret

**2.** Which TWO lines belong in a cost model for one job of an AI Worker that reviews contracts? *Choose two.*

- **A.** The cost of the office the startup plans to rent once it raises money
- **B.** Model tokens per job, by kind of work, at the model's prices
- **C.** The founder's salary for the year, divided equally across all expected jobs
- **D.** The minutes a person spends reviewing each contract, at their hourly cost

**3.** A worker prepares payroll for small firms. The interviews show firms pay a bookkeeper about $120 a month for payroll. A founder sets the first price at $25 a payroll run, monthly. How did the founder anchor the price? *Choose one.*

- **A.** On the cost of the model calls plus a fixed 20 percent margin on top
- **B.** On what the largest competitor charges for a full payroll software suite
- **C.** On what buyers spend today for the same result, and below it to make switching easy
- **D.** On the founder's own judgment of what feels fair to charge a small business for the work

**4.** A worker costs $0.40 in model calls and $0.10 in runtime per job, plus 6 minutes of review at $30 an hour. The price per accepted job is $8. What is Contribution I per job? *Choose one.*

- **A.** $2.00
- **B.** $4.50
- **C.** $5.00
- **D.** $7.50

**5.** A founder's cost model shows the review line is 70 percent of the cost of a job. What does a sensitivity check of this line tell the founder? *Choose one.*

- **A.** How much the contribution moves as review minutes change, showing where improving pays most
- **B.** How many customers the startup needs to break even on its fixed costs
- **C.** Whether the model's price will change next year, so the founder can switch providers in time
- **D.** Whether customers will accept the price, which only a sensitivity check of the price can show

**6.** Why does the academy build the cost model as code with tests rather than in a spreadsheet? *Choose one.*

- **A.** So the coding agent can maintain it; agents edit code more reliably than spreadsheets
- **B.** Code recalculates faster than a spreadsheet, which matters as the model is rerun after interviews
- **C.** Code is tested, changed in one place and rerun for scenarios, and later guesses become measurements
- **D.** So the model can read live model prices from the provider's API each time it runs

**7.** Exhibit: a founder's first contribution on paper for one customer, per month.

| Line | Amount |
| --- | --- |
| Revenue: 40 results × $15 | $600 |
| Model and runtime | $40 |
| Review: 40 × 10 min at $36/h | $240 |

What is the biggest risk this table shows? *Choose one.*

- **A.** Revenue is too low for this customer, so the founder should find larger customers first
- **B.** Model costs are too high, so the founder should move to a cheaper model before the pilot
- **C.** Model and runtime will grow fastest as usage grows, so they are the line to watch
- **D.** Review is the biggest cost, so the margin depends on cutting review minutes without losing quality

**8.** A founder sets a price "per seat per month" for a worker that files customs declarations. Interviews show customers think in declarations filed. What does the academy suggest? *Choose one.*

- **A.** Charge by the hour of the worker's running time, which is the fairest measure of effort
- **B.** Price per accepted result, a declaration filed, since customers buy the work, not seats
- **C.** Keep per seat, and add a cap on declarations per seat to protect the margin
- **D.** Charge a flat monthly fee for unlimited declarations, so the bill is predictable

**9.** A founder's cost model has no tests. Which test is most valuable to write first? *Choose one.*

- **A.** That the model runs in under a second on the founder's laptop, whatever inputs it is given
- **B.** A random set of inputs never makes the model throw an error
- **C.** One job with known inputs gives a known cost and contribution, worked out by hand
- **D.** The model's output is formatted with two decimal places in every field

**10.** A founder's paper contribution is negative at the price customers pay today. What is the honest conclusion at this stage? *Choose one.*

- **A.** Find what must change (review time, model, price or buyer) and test it before building
- **B.** Build anyway: costs fall as the product grows and the margin will appear with volume
- **C.** Cut the review line in half on paper; the worker will improve before launch
- **D.** Raise the price to whatever makes the contribution positive, whatever buyers pay today

**11.** In a founder's cost model, review takes 6 minutes per job (timed on the prototype), model calls cost $0.30 per job (an interviewee's figure for a similar tool), and the price is $25 (the founder's own estimate). Which labels are honest, in that order? *Choose one.*

- **A.** Measured, quoted and guessed
- **B.** Measured, measured and quoted
- **C.** Quoted, measured and guessed
- **D.** Guessed, quoted and measured

## Step 14 — step-14-the-prototype-as-a-prop

**1.** A founder plans a prototype for a worker that drafts insurance appeals. Which prototype fits the Idea stage? *Choose one.*

- **A.** A slide deck describing every feature, shown at a conference to as many people as possible
- **B.** The single interaction the solution depends on, with made-up data, shown to five people
- **C.** A full product with sign-in and a database, so that people see exactly what they will buy
- **D.** A landing page with a sign-up button, so the founder can count people who want it

**2.** While testing a prototype, a clinic manager says "this is brilliant" but never uploads a file, and a second manager says nothing and tries to paste a real referral letter. What should the founder record as the stronger signal? *Choose one.*

- **A.** Neither yet; the founder should ask both managers in a follow-up which they preferred
- **B.** The first manager's praise: it was clearly stated and enthusiastic
- **C.** The second manager's attempt to use it on a real referral letter, without being asked
- **D.** Both equally; each shows interest in the product in a different way

**3.** A founder wants to use a real customer's documents in the prototype to make it realistic. What should they use instead? *Choose one.*

- **A.** Synthetic documents made to look like the real ones, with made-up names and details
- **B.** Real documents with names and addresses blacked out by hand before the session
- **C.** Real documents from a public court case, which anyone is allowed to read online
- **D.** Real documents, shown only on the founder's screen and never shared or stored

**4.** Which TWO are signs a founder has gone too far with the prototype? *Choose two.*

- **A.** It was built in an afternoon with the coding agent
- **B.** It shows one interaction with made-up data
- **C.** It has sign-in and a database
- **D.** It has a second screen nobody asked to see

**5.** After five prototype sessions, three people used the core interaction without help, and two got stuck at the same point. What should the founder do? *Choose one.*

- **A.** Find five new people who are more familiar with technology and test the same prototype again
- **B.** Change the solution concept where people got stuck, and record what each person did
- **C.** Add a help video, so that people who get stuck can learn how to use the prototype
- **D.** Start building the MVP: three of five succeeding shows the concept is finished

**6.** Exhibit: a founder's prototype log.

| Person | Said | Did |
| --- | --- | --- |
| P1 | "Love it" | Closed it after 30 seconds |
| P2 | "Not sure" | Asked to try it on last month's file |
| P3 | "Nice idea" | Asked about price |

Which reading is best? *Choose one.*

- **A.** P2's request to try real work and P3's price question outrank P1's praise
- **B.** None of the three counts; a prototype session can't produce real evidence
- **C.** P3 is a negative signal: asking the price so early suggests they expect it to cost too much
- **D.** P1 is the strongest signal: they said out loud that they loved the product

**7.** Why is code written for the prototype risky to carry into the MVP? *Choose one.*

- **A.** Prototype code has no tests, so tests would have to be written for it before reuse
- **B.** Prototype code was written by the coding agent, so the founder may not understand it well
- **C.** Prototype code is shaped as a chat artifact, which can't be deployed as a product
- **D.** It was written fast, before the evidence, with made-up data, so it becomes debt the MVP carries

**8.** A founder's core interaction is "upload a receipt photo, see the expense recorded with its category". What is the least the prototype needs? *Choose one.*

- **A.** A mobile app published in the app stores, so people can use it on their phones
- **B.** A complete set of expense categories approved by an accountant for every industry
- **C.** A page or artifact that takes a photo and shows a believable categorized result
- **D.** A working connection to a real accounting system, so results are truly recorded

**9.** Put these in order: (1) change the solution concept; (2) build one core interaction with made-up data; (3) show it to five people and record what each did; (4) name the core interaction your solution depends on. *Choose one.*

- **A.** 4, 2, 3, 1
- **B.** 4, 2, 1, 3
- **C.** 2, 4, 3, 1
- **D.** 4, 3, 2, 1

**10.** A founder's prototype session was a long demo by the founder, after which each person gave feedback. What should change next time? *Choose one.*

- **A.** Ask each person to score the demo out of ten, so that the feedback becomes measurable
- **B.** Have each person try the prop on a task with little help, and record what they do
- **C.** Make the demo shorter, leaving more time at the end of the session for opinions
- **D.** Show the demo to a larger group at once, so that many people can give feedback together

## Step 15 — step-15-the-idea-gate

**1.** At the Idea gate a founder lists: twelve interviews; three owners who said "great idea"; two who agreed to a four-week pilot with their own data; one signed letter of intent. Which items are signals rather than compliments? *Choose one.*

- **A.** All of them; each item shows that people took an interest in the problem
- **B.** Only the letter of intent: nothing else involves a signature
- **C.** The two pilot agreements with their own data, and the signed letter of intent
- **D.** The twelve interviews and the three positive comments, which show demand

**2.** A founder's evidence shows the problem is real, but buyers won't trust software with it yet; they would pay a person who uses AI behind the scenes. Which gate decision fits? *Choose one.*

- **A.** Start as a service: do the work with AI behind the scenes, and build trust first
- **B.** Build the product, with a person reviewing its output until buyers come to trust it
- **C.** Park the idea; buyers have said they don't want software for this problem at all
- **D.** Pivot to a different industry where buyers already trust software with this kind of work

**3.** At the Idea gate, a founder planned to piggyback on one vendor, but interviews show half the target firms use a different system with no marketplace. What should the gate decision include? *Choose one.*

- **A.** A rule that the startup will serve only the firms on the first vendor's system
- **B.** The entry route confirmed or changed, with this evidence written beside it
- **C.** Nothing about the route: entry strategy is decided only at the Launch gate
- **D.** A plan to ask the second vendor to open a marketplace before the MVP starts

**4.** Which TWO show that the founder's solution fits the problem they found rather than the one they assumed? *Choose two.*

- **A.** The solution is exactly what the founder planned before the first interview
- **B.** The solution covers every problem the interviews raised, not only the main one
- **C.** The concept changed after interviews and the prototype, and the log says why
- **D.** The core interaction addresses the step people described as taking longest

**5.** A founder's interviews show a real, costly problem, and two pilots agreed. The paper contribution is negative at today's prices unless review time halves. What should the gate memo say? *Choose one.*

- **A.** Proceed with the margin risk named, a review-time target and what happens if it is missed
- **B.** Pivot to a cheaper problem; the current problem is too expensive to solve
- **C.** Proceed, and revisit the margin once the pilots show the real review time
- **D.** Park the idea: a negative contribution at the Idea stage means the model can't work

**6.** An advisor tells a founder: "Your interviews were with friends of friends; three of the ten said they would 'definitely' buy." The founder wants to proceed. What should the founder weigh? *Choose one.*

- **A.** Three "definite" buyers in ten is a strong signal, and friends of friends have little reason to flatter
- **B.** The advisor is right, so the founder should rerun the same questions with strangers by email
- **C.** The advisor's view is one opinion; the founder should run ten more interviews with the same group
- **D.** Friends and future promises are weak evidence; seek actions, such as a pilot, from strangers in the profile

**7.** Exhibit: a founder's gate table.

| Gate | Evidence | Pass? |
| --- | --- | --- |
| Problem is real and specific | 9 of 12 interviews, costs stated | Yes |
| Solution fits problem found | Concept changed twice after prototype | Yes |
| Enough signal to build | 0 pilots, 0 letters of intent | ? |
| First price could leave a margin | Positive at current prices | Yes |

What is the most defensible decision? *Choose one.*

- **A.** Park; no pilots after twelve interviews shows that nobody wants the product
- **B.** Don't proceed yet: get a pilot agreement or letter of intent, then return to the gate
- **C.** Pivot to a new problem: the evidence for this one is weak across the board
- **D.** Proceed; three of four gates pass, which is enough evidence for a strong start

**8.** A founder passes the Idea gate. A friend says: "Anyone can copy an AI wrapper, so you have no moat yet." What is the academy's view at this stage? *Choose one.*

- **A.** The moat comes later, from real work; at Idea, the job is evidence of the problem
- **B.** The moat is speed: the founder should ship the MVP faster than any rival can copy it
- **C.** The moat is the expert partner, so the memo should name them as the defence now
- **D.** The founder should file a patent on the workflow before building, to protect it

**9.** A founder changed their kill criterion after the interviews, from "4 of 10 pay today" to "2 of 10", because only 2 paid. What does the academy call this? *Choose one.*

- **A.** Learning from evidence, which is exactly what the Idea stage asks founders to do
- **B.** A pivot, which is an honest exit that passes the gate when it is argued from evidence
- **C.** A sensitivity check, which is a normal part of preparing a gate decision
- **D.** Moving the goalposts: changing a test after seeing the result, which is not allowed

**10.** Put these in order for an Idea gate: (1) decide proceed, pivot, service first or park; (2) map the evidence to the four gates; (3) let the agent make the strongest case against proceeding; (4) record the decision and its evidence. *Choose one.*

- **A.** 1, 2, 3, 4
- **B.** 2, 1, 3, 4
- **C.** 2, 3, 1, 4
- **D.** 3, 2, 4, 1

**11.** A founder's Idea gate memo was written with Claude Code. Which second opinion does the academy prefer before the decision? *Choose one.*

- **A.** The same Claude Code session, asked to grade the memo again after a short break
- **B.** The other company's AI, such as Codex on the same folder, reviewing without editing
- **C.** A friend who likes the idea and knows the founder's work, asked to rate it out of ten
- **D.** A larger model in the same app, asked to rewrite the memo into its strongest form

## Step 16 — step-16-choose-the-foundation

**1.** A startup must choose what its AI Workers run on. Its jobs are long, wait days for people, and the founder wants to be free to use any model. Which foundation fits these needs best? *Choose one.*

- **A.** A plain agent loop inside each web request: requests are simple to build and easy to test
- **B.** A queue of jobs on one server, with each job's state held in the server's memory
- **C.** An open harness whose every turn is saved in durable storage, run on the startup's own cloud account
- **D.** A hosted harness tied to one model vendor; it needs the least work from the founder to run

**2.** A founder's foundation memo compares two options on features alone. What does the academy expect the memo to include? *Choose one.*

- **A.** A list of every feature each option offers, scored from one to five against the other
- **B.** Each option's cost per job and what a crash does, from the founder's own runs
- **C.** The view of a respected engineer who has run both options in production for years
- **D.** Each option's licence terms and pricing page, copied in full so nothing is missed

**3.** A founder's memo chooses a hosted managed-agent service for production, while the academy's steps teach an open reference stack. What does the academy allow? *Choose one.*

- **A.** Nothing: the product must run on the reference stack in production, so all are graded equally
- **B.** Using the service only for the demo, while the graded product stays on the reference stack
- **C.** Using the service, with the step's tests replaced by the vendor's own test reports
- **D.** Building on the chosen service with each step's tests, since grading checks behaviour, not the library

**4.** A founder kills a Pi Durable worker, running in a Cloudflare Durable Object, mid-run during a test. Which result shows the foundation is durable? *Choose one.*

- **A.** After restart, the worker continues from its last saved turn without repeating a side effect it already made
- **B.** After the restart, the worker starts the job again from the beginning and finishes it correctly
- **C.** After restart, the worker continues from its last saved turn and repeats the last tool call to be sure
- **D.** After restart, the logs show exactly where it stopped, so the founder can resume it by hand

**5.** A founder moves one Pi Durable worker to a cheaper "economy" model through its model setting, to save money. Which TWO steps make the move safe? *Choose two.*

- **A.** Switch every worker to the economy model at once, to get all the savings now
- **B.** Score the economy model on the same golden set before switching
- **C.** Compare cost per successful job, not just price per token
- **D.** Compare the economy model's public benchmark score with the bigger model's

**6.** A founder's `CLAUDE.md` pins `@earendil-works/pi-durable` to the 1.8.x range. Why? *Choose one.*

- **A.** So an update can't change the worker's behaviour without the founder knowing
- **B.** So every machine that installs the project gets exactly the same build of it
- **C.** So the host caches the library between requests and the worker starts faster
- **D.** So the version matches the one in the academy's step, which the grader requires

**7.** Exhibit: a founder's priced comparison for 1,000 jobs a month.

| Foundation | Model and runtime | Session or hosting fees | Survives a crash |
| --- | --- | --- | --- |
| Open stack | $60 | $5 | Yes |
| Hosted managed agents | $60 | $90 | Yes |
| Plain loop in a request | $60 | $0 | No |

What does the comparison support? *Choose one.*

- **A.** The plain loop for now, adding durability once the startup has paying customers
- **B.** The open stack: it is cheapest and the fees are the only cost that differs
- **C.** The hosted option; higher fees buy a more reliable service in every case that matters
- **D.** The open stack is cheapest of the options that survive a crash; hosted buys less work, at a cost

**8.** A founder asks their co-founder (the coding agent) to choose the foundation for them. What does the academy expect instead? *Choose one.*

- **A.** The founder lets two coding agents vote, and takes whichever option wins
- **B.** The founder chooses first and says why; the co-founder argues for another option
- **C.** The founder copies the choice of a well-known startup in the same market
- **D.** The co-founder chooses: it knows far more about harnesses than the founder does yet

**9.** A founder runs workers on Pi Durable in Durable Objects, and plans a control plane for later. What is the difference between a foundation and the platform that manages workers? *Choose one.*

- **A.** The foundation is the cloud account; the platform is the code deployed to it
- **B.** The foundation is for development and tests; the platform runs in production for customers
- **C.** The foundation is what each worker runs on; the platform registers, routes and governs many
- **D.** The foundation is the model the workers use; the platform is the code that calls it

**10.** Put these in order for choosing a foundation: (1) write a priced memo with the choice and why; (2) build one small worker on two harnesses; (3) kill each mid-run and record what happens; (4) price each option with your cost model's numbers. *Choose one.*

- **A.** 2, 3, 4, 1
- **B.** 4, 1, 2, 3
- **C.** 2, 4, 1, 3
- **D.** 1, 2, 3, 4

**11.** A founder builds the same small worker on Pi Durable and on the OpenAI Agents SDK to compare them. Which setup makes the comparison fair? *Choose one.*

- **A.** Each version gets the prompt and tools its framework's examples recommend, to show each at its best
- **B.** The version the founder finishes first is measured, and the other is estimated from its documentation
- **C.** Each runs on the cheapest model its framework supports, so the cost comparison reflects real budgets
- **D.** One spec, one read-only tool and the same cases for both, each crashed and priced the same way

## Step 17 — step-17-architecture-scope-and-claude-md

**1.** A founder's MVP plan lists twelve features, each partly built. What does the academy recommend instead? *Choose one.*

- **A.** All twelve features, each built to the same level, so customers see the full vision
- **B.** One complete slice: one outcome a customer pays for, built from end to end
- **C.** Whatever the coding agent can finish fastest, to get something live this week
- **D.** The six features customers mentioned most, built halfway so all six are visible

**2.** Several coding sessions each made sensible local choices, and the product now has three ways of reading the same Neon table. What is this, and the defence? *Choose one.*

- **A.** Normal growth; three ways of reading a table is fine as long as all the tests pass
- **B.** A model error; switch to a bigger model, which keeps better track of earlier decisions
- **C.** Scope creep; delete two of the three ways and stop adding features for a month
- **D.** Agentic technical debt; write architecture decisions where every session reads them

**3.** A customer in a pilot asks for a new export format. The scope document has an evidence rule. What should decide whether it is built? *Choose one.*

- **A.** Whether the rule's evidence is there, such as several customers asking with a reason
- **B.** Whether the agent can build it in under an hour; cheap features cost nothing
- **C.** Whether the export format is already on the product's roadmap for the next quarter
- **D.** Whether the customer who asked is the biggest in the pilot: they matter most

**4.** Which TWO describe a Universal AI Application in the academy's sense? *Choose two.*

- **A.** A standalone AI Worker and MCP Apps inside AI apps, sharing one core
- **B.** One codebase per AI app, so each host gets a product tuned to its own rules
- **C.** Logic, knowledge, data and customers on accounts the founder controls
- **D.** A chat app the startup builds to replace Claude and ChatGPT for its customers

**5.** Where is the ownership line in a Universal AI Application? *Choose one.*

- **A.** Between the founder and the expert, who own the code and the domain rules respectively
- **B.** Between what host AI apps own (chat and model) and what the founder owns (the faces down)
- **C.** Between the frontend code and the backend code, which different teams usually own and run
- **D.** Between paying and free customers, who are given access to different parts of the product

**6.** A startup's worker can update a customer's invoices, in Neon today and in QuickBooks later. Which design fits the governed door (DSoR)? *Choose one.*

- **A.** Actions are logged after they happen, and a person reviews the full log each week to catch mistakes
- **B.** The model decides which actions are allowed; it understands the customer's intent best
- **C.** Each tool calls the accounting system's API directly, with its own identity and rule checks in each tool
- **D.** Every action goes through one port that checks identity, authority and rules, with an adapter per system

**7.** Which statement correctly matches each record to its verb? *Choose one.*

- **A.** KSoR acts, SSoR knows, DSoR tracks
- **B.** KSoR knows, SSoR acts, DSoR tracks
- **C.** KSoR knows, SSoR tracks, DSoR acts
- **D.** KSoR tracks, SSoR acts, DSoR knows

**8.** A founder's spec lists the happy path only. Which failure case should it most add for a worker that records expenses from receipts? *Choose one.*

- **A.** The same receipt sent twice, which must be recorded once
- **B.** A receipt with a long list of items, which takes the model longer to read
- **C.** A clear receipt from a regular supplier, as a baseline for the other cases
- **D.** A receipt for a large amount, which should be recorded like any other

**9.** Before the slice touches pilot customers' data, what does the academy require? *Choose one.*

- **A.** A note in the privacy notice saying the data may be used to improve the product
- **B.** A verbal yes from the customer's staff on a call, recorded in notes
- **C.** Approval by email from the customer's IT contact that the pilot can start
- **D.** Written permission from the pilot customers for the data the slice will touch

**10.** Exhibit: one row from the architecture decisions in a founder's `CLAUDE.md`.

| Decision | Reason | Trade-off accepted |
| --- | --- | --- |
| Tools never query the database directly; all access goes through the tenant module | One place sets the company per transaction | Slightly more code per tool |

Why is this decision worth writing down? *Choose one.*

- **A.** It is required by the database vendor, which refuses direct queries that come from tool code
- **B.** Coding sessions read and follow it, so none quietly adds a query that skips the company check
- **C.** It keeps the tools short, so each coding session uses less of its context window
- **D.** It lets each tool skip its own tenant test: the module is tested once

**11.** A founder's long coding session has drifted: it forgets decisions made hours earlier and contradicts them. What does the academy recommend? *Choose one.*

- **A.** Paste the key decisions back into the chat every hour so they stay in the recent context
- **B.** Keep one session running for the whole build, so its memory of the decisions is never lost
- **C.** Switch to a model with a larger context window, so the earlier decisions still fit in it
- **D.** Start new sessions that read the decisions from `CLAUDE.md` and the spec, kept up to date

## Step 19 — step-19-workers-delegate-workflows-execute

**1.** A monthly close must run its steps in order, survive restarts and happen once per company per month. What should run it? *Choose one.*

- **A.** A durable workflow started with a stable ID built from the company and period
- **B.** A queue of messages, one per step, with no record of the process as a whole
- **C.** A scheduled script that runs every hour and checks what still needs doing
- **D.** The worker's conversation, step by step, as the customer chats with it

**2.** A worker starts the April close, a Cloudflare Workflow, for Company A twice, because two people asked. What makes the second start harmless? *Choose one.*

- **A.** A lock row in Neon that the first start sets and the second start checks
- **B.** A random process ID for each start, so the two requests never conflict with each other
- **C.** A check that the first close has finished before the second is allowed to start
- **D.** The process ID is built from the company and the period, so the second start finds the first

**3.** A change to an order in Neon and the event "order changed", bound for a Cloudflare Queue, must both happen or neither. What pattern ensures this? *Choose one.*

- **A.** Send the event from a database trigger that fires after the change commits
- **B.** Send the event first, then make the change, so subscribers know in advance
- **C.** An outbox: the event is recorded in the same transaction as the change
- **D.** Make the change, then send the event in a separate call a moment later

**4.** Events can arrive more than once. Which TWO make the consumer safe? *Choose two.*

- **A.** Give each event a timestamp, and skip events older than the last one handled
- **B.** Record each event's ID when handled, and skip IDs already seen
- **C.** Make each handler's writes idempotent, so a repeat changes nothing
- **D.** Acknowledge each event before handling it, so the queue never redelivers it

**5.** A worker coordinates several jobs for one customer and must stop at once if its budget runs out. Its jobs run as Cloudflare Workflows. What does the academy use? *Choose one.*

- **A.** A separate database row per job, each with its own budget that the job checks
- **B.** A budget check in each job's Workflow, reading the month's spend from Neon each time
- **C.** A budget line in the worker's prompt, which the model checks before each job
- **D.** A coordinator Durable Object per worker, holding its budget, locks and a stop switch

**6.** A case file records each step of a matter. A step's result later turns out wrong. How should the correction be recorded? *Choose one.*

- **A.** By editing the wrong entry in place, so the case file shows only correct information
- **B.** As a new entry that supersedes the wrong one and points back to it
- **C.** By deleting the wrong entry, so nobody is misled by it in the future
- **D.** By adding a comment in the worker's memory, so it knows to ignore the entry

**7.** A case file entry in Neon says a supplier's bank details changed. Who should assign how far to trust it (observed, confirmed, reported or inferred)? *Choose one.*

- **A.** The server, from where the claim came from, never the writer of the claim
- **B.** The reviewer who reads it, after checking the email's sender address
- **C.** The worker: it read the email and knows how reliable the sender seemed
- **D.** Whoever reads the case file later, depending on what they think

**8.** Exhibit: a workflow's run history.

| Step | Status | Attempts |
| --- | --- | --- |
| import_bank_feed | done | 1 |
| match_transactions | done | 3 |
| wait_for_review | waiting | — |
| close_period | not started | — |

What does it show? *Choose one.*

- **A.** The process failed; matching took three attempts instead of one
- **B.** The process must restart from the beginning: a process that waits this long is stuck
- **C.** The process retried matching twice, then reached the review, where it waits without running
- **D.** Closing the period started early; the review step has no attempts yet

**9.** A bank sends web events to an endpoint on the startup's Cloudflare Worker, which starts Workflow steps. Which check comes first? *Choose one.*

- **A.** Store the event and check it at the end of the day, with the others
- **B.** Pass the event to the worker's model, so it can decide if the event looks real
- **C.** Check that the event came from the bank's published IP address range
- **D.** Verify the event's signature, so only real events from the bank are accepted

**10.** Put these in order for a decision recorded in the case file before an action: (1) the action runs through the governed door; (2) the decision is recorded with the knowledge versions relied on; (3) the evidence is referenced by ID; (4) the worker decides what to do. *Choose one.*

- **A.** 4, 2, 1, 3
- **B.** 4, 1, 2, 3
- **C.** 1, 4, 2, 3
- **D.** 2, 4, 1, 3

**11.** A Cron Trigger fires at 2 a.m. to start every customer company's nightly bank import. How should the work be started? *Choose one.*

- **A.** Loop over every company inside the Cron handler and import all of them before it returns
- **B.** Start one Workflow per company, carrying that company, with an ID per company per night
- **C.** Let the first company's import run, then have it start the next company's when it ends
- **D.** Import every company's lines in one Neon transaction, so the night fully works or not at all

**12.** A month-end close Workflow needs an accountant's review before it posts the entries. How does the academy have the Workflow wait? *Choose one.*

- **A.** The Workflow ends, and the approval page starts a new Workflow that posts the entries
- **B.** A loop in the Workflow sleeps for a minute, then checks Neon for the approval each time
- **C.** The worker holds the entries in its conversation and posts them when someone says yes
- **D.** With `step.waitForEvent` and a timeout, the event sent when the accountant approves
