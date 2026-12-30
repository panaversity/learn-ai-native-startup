# Diagnostic (seed 1): 35 questions, 60 minutes

> Close every AI app before you open this file. Write your answers in diagnostic-1-answers.md, one per line: `1: A` or `7: B, D`.

**1.** A lesson passed the evaluation gate. Why isn't it trusted for every job yet? *Choose one.*

- **A.** It must be approved by every customer before any of their own jobs can use it
- **B.** It must pass the gate a second time on a fresh set of cases
- **C.** It must be rewritten by the founder in their own words before use
- **D.** It must first run as a canary on a small share of work, with rollback ready

**2.** A remote MCP server, served by `createMcpHandler` at `/mcp`, signs customers in with OAuth through Better Auth. What does each call then carry? *Choose one.*

- **A.** A session ID the server issued at connection, which it looks up on every call
- **B.** The company's API key, which the customer pasted in when adding the connector
- **C.** A cookie from the founder's web app, which the AI app forwards with each call
- **D.** A token for the person, from which the server knows the person and the company

**3.** Exhibit: before and after a quarter of learning.

| Measure | Before | After |
| --- | --- | --- |
| Verified autonomy rate | 61% | 74% |
| Cost per assignment | $0.42 | $0.31 |
| Learning spend | — | $900 |

What does the founder report? *Choose one.*

- **A.** Nothing yet: one quarter is too short to report on
- **B.** Autonomy improved, so the $900 learning cost no longer matters very much
- **C.** Autonomy and cost per assignment improved, at a learning cost of $900
- **D.** Learning cost $900 in the quarter, so the program failed

**4.** Which TWO belong in the evidence trail at Demo Day? *Choose two.*

- **A.** The first problem statement and what was learned since
- **B.** Only the successes, so the time is used well
- **C.** A valuation estimate for the company
- **D.** What was changed because of evidence, and why

**5.** A startup runs twelve Pi Durable workers for thirty companies, all calling models through AI Gateway. What does a control plane give it? *Choose one.*

- **A.** One model chosen automatically for every worker, so all twelve behave the same
- **B.** A registry of workers with versioned definitions, assignments and usage charged to each
- **C.** A chat interface customers use to talk to all twelve workers from one place
- **D.** An hourly backup of every company's data, kept separately for each of the thirty

**6.** Why does the academy ask founders to write product-market fit targets before the first user arrives? *Choose one.*

- **A.** So the founder can't fool themselves by picking targets after seeing the numbers
- **B.** So the dashboard can show progress from the very first day, before any user arrives
- **C.** So customers know what the product promises them in its first month
- **D.** So investors can see the targets before they decide to invest

**7.** What does an access review, built into the product, do? *Choose one.*

- **A.** Lists who can reach customer data, and in which role, for someone to confirm or remove
- **B.** Checks each sign-in's password strength and asks weak ones to change at the next login
- **C.** Records every tool call with who made it, so an auditor can replay any day's activity
- **D.** Scans the code for routes that skip the role check and fails the build when it finds one

**8.** Which problem statement can be proved wrong? *Choose one.*

- **A.** "The property management market is worth billions of dollars and is ready for disruption by AI-native tools like ours"
- **B.** "Owners of 2 to 5 rental flats spend 4 to 8 hours a month chasing late rent, and use spreadsheets or nothing"
- **C.** "Our AI will save landlords time and money by automating everything they currently do by hand"
- **D.** "Landlords find property management stressful and would welcome a smarter way of handling it"

**9.** Why does a canary use about one assignment in ten? *Choose one.*

- **A.** It limits harm if the release is worse, while giving enough work to measure
- **B.** It matches the share of customers who opt in to new releases
- **C.** It keeps the canary's model costs below the learning budget
- **D.** It is the share at which the gate's error estimates become exact for every release

**10.** Put these in the right order for one interview: (1) write the same-day debrief; (2) ask for consent; (3) ask about the last time the problem happened, and probe; (4) update the anonymized tracker. *Choose one.*

- **A.** 2, 3, 4, 1
- **B.** 3, 2, 1, 4
- **C.** 2, 3, 1, 4
- **D.** 2, 1, 3, 4

**11.** A founder's failing tests start passing after the coding agent's latest change. The diff shows the agent edited the test file to change an expected value. What should the founder do? *Choose one.*

- **A.** Accept it: the agent probably found a mistake in the test and corrected it while it fixed the code
- **B.** Reject the test change, restore the founder's expected value, and have the agent fix the code instead
- **C.** Accept the change, but add a comment to the test saying the agent changed the expected value on that date
- **D.** Delete the test; a test that has to be changed this often is obviously more trouble than it is worth

**12.** A Pi Durable worker posts a payment to a supplier, then crashes before saving that it did. On restart it replays its turns. What prevents a second payment? *Choose one.*

- **A.** A check before the call that asks the bank whether this supplier was paid today
- **B.** A check of the bank balance after restart, to see whether money has left
- **C.** A flag saved after the payment call returns, which the replay checks first
- **D.** An idempotency key saved with `api.memo()` and sent with the outside call

**13.** Why ship the expert's method as a skill rather than only as server-side worker logic? *Choose one.*

- **A.** Skills are hidden from customers' view, which protects the expert's method
- **B.** Skills are cheaper to run than server-side logic
- **C.** Server-side logic can't use the customer's own documents
- **D.** The customer's own AI app can then do the work the firm's way

**14.** Which TWO keep generative UI safe? *Choose two.*

- **A.** The model names data from a fixed list; the server fetches it for the right company
- **B.** Only parts the founder built and tested can be used
- **C.** The model checks the customer's role before it shows any data on screen
- **D.** Each screen is generated fresh as HTML and checked by a second model

**15.** A buyer asks whether the product is certified. It isn't. What should the founder say? *Choose one.*

- **A.** That certification is in progress; an audit is planned for next year
- **B.** That it is "certification-ready", which most buyers take to mean certified
- **C.** That certification isn't needed for a product like this
- **D.** That it isn't certified, which controls are in place, and what the plan is

**16.** A large buyer's contract would need features that only that buyer wants, taking three months. Which consideration is about the moat? *Choose one.*

- **A.** Whether the work deepens what many customers rely on, or is a one-off
- **B.** Whether the buyer's logo will impress smaller prospects in the segment
- **C.** Whether the contract pays enough to cover three months of work
- **D.** Whether the buyer will give a public reference at the end of it

**17.** Put these in order for a per-company skill: (1) a person approves the version; (2) the expert writes or approves the rules; (3) serve it only to that company, cached privately; (4) package the rules as a skill. *Choose one.*

- **A.** 2, 4, 1, 3
- **B.** 4, 2, 1, 3
- **C.** 2, 4, 3, 1
- **D.** 3, 2, 4, 1

**18.** Which TWO belong in a pilot's contract of success? *Choose two.*

- **A.** A list of every feature the pilot will include, with a date for each
- **B.** The result, the date and how it will be measured
- **C.** The number of support hours the founder will give each week
- **D.** Who signs off, and the price after the pilot if it succeeds

**19.** A founder needs the agent to do three things. Which TWO are better served by something other than a skill? *Choose two.*

- **A.** Block every commit that contains a secret, whatever the agent intends
- **B.** Read the customer's live order data from the company's database during a session
- **C.** Follow the expert's method for classifying expenses whenever an expense needs a category
- **D.** Draft a customer-ready summary in the house style whenever the founder asks for one

**20.** A startup's marketplace channel works well for firms on one vendor. The founder wants to reach firms on a second vendor. What does the PPP strategy suggest? *Choose one.*

- **A.** Wait until the first vendor buys the second, so both share one API
- **B.** Add an adapter behind the same port that passes the same contract tests
- **C.** Ask those firms to switch to the first vendor, so one adapter covers them all
- **D.** Build a separate product for the second vendor's firms, with its own rules

**21.** A founder learns that a Cloudflare Worker keeps nothing in memory between requests. A counter kept in a module-level variable keeps resetting. Where should the counter live? *Choose one.*

- **A.** In a longer-lived Worker, configured to stay in memory for as long as possible between requests
- **B.** In a Durable Object or a database, which keep state between requests, not in the Worker's memory
- **C.** In the Worker's global scope, guarded by a lock so two requests can't change it at once
- **D.** In a cookie in the customer's browser, which the Worker reads and increments on every single request

**22.** A founder chooses their channel. What should it come from? *Choose one.*

- **A.** The channel the largest competitor gets most of its customers from
- **B.** The cheapest channel to try first, whatever the buyers use
- **C.** The channel the founder is most comfortable working in
- **D.** Where interviews and pilots showed the buyers already are

**23.** pgvector searches for a supplier code like "SUP-4471" miss, while questions in plain words work well. What helps? *Choose one.*

- **A.** Hybrid search: meaning combined with search by words, for names and codes
- **B.** Asking customers to describe the supplier in words instead of using its code
- **C.** Longer passages, so each passage holds more codes at once
- **D.** A higher similarity threshold, so only close matches come back

**24.** Which TWO show that the founder's solution fits the problem they found rather than the one they assumed? *Choose two.*

- **A.** The solution is exactly what the founder planned before the first interview
- **B.** The solution covers every problem the interviews raised, not only the main one
- **C.** The concept changed after interviews and the prototype, and the log says why
- **D.** The core interaction addresses the step people described as taking longest

**25.** A founder maps everything that waits for them. What does the bottleneck map show? *Choose one.*

- **A.** The hours the founder spends on each kind of task each week
- **B.** The founder's calendar of meetings for the next month
- **C.** Which customers wait longest for support
- **D.** Each waiting item, and the work it blocks

**26.** A founder plans debt work across three sprints. What should come first? *Choose one.*

- **A.** The riskiest items, with checks that block new debt
- **B.** A complete rewrite of the oldest part of the code
- **C.** The items customers can see, to show quick progress
- **D.** A refactor of the code the team finds hardest to read

**27.** Which TWO make a data room useful? *Choose two.*

- **A.** Samples of customers' raw data, to prove they exist
- **B.** The founder's personal financial and tax records
- **C.** An organized set of the documents a serious buyer reviews
- **D.** Every claim in the memo traceable to a document in it

**28.** Why does each customer conversation get its own durable object? *Choose one.*

- **A.** So each conversation can be billed to the right customer at the end of the month
- **B.** So that the founder pays only for conversations that are active right now
- **C.** So no two conversations share state, and each survives a crash on its own
- **D.** So each conversation can use a different model chosen by the customer

**29.** A customer disputes a result that turned out wrong. How should the system respond? *Choose one.*

- **A.** Give the customer a free month of service, whatever the size of the error
- **B.** Delete the usage row, so the result was never counted
- **C.** Issue a credit against that result, recorded so meter and books agree
- **D.** Refuse: the customer accepted the result at the time it was delivered

**30.** Every time a reviewer accepts or rejects a worker's draft, the product records it. How does the academy use these signals? *Choose one.*

- **A.** As a score shown to customers, so they can see how often the worker was right
- **B.** As a reason to retrain the base model on each customer's data every weekend
- **C.** As a ranking of reviewers, so the strictest ones can be moved to other work
- **D.** As evidence for experience records, so learning and the edge-case suite grow

**31.** A solo builder with no accountant asks their coding agent to write twenty bookkeeping rules for their worker. What is the right way to use them? *Choose one.*

- **A.** Have the agent check its rules against three textbooks, then use them in the product
- **B.** Use them in the product: the agent was trained on many accounting texts
- **C.** Use them as a draft to learn from; a qualified accountant corrects and approves each one first
- **D.** Use them only for customers who agree in writing that their books will be kept by an AI without review

**32.** A founder is too busy to run demos for every prospect. What does the academy suggest? *Choose one.*

- **A.** A sandbox tenant with made-up data that prospects can try by themselves
- **B.** A copy of a real customer's account, with the names changed by the coding agent
- **C.** A recorded demo video, sent to every prospect in place of any hands-on trial
- **D.** A shared demo account on the production system, with real customers' data hidden

**33.** A founder improves their worker's prompt for two weeks, checking it each day against the same twenty cases, and the score climbs from 70 to 95 percent. A new customer's jobs score 72 percent. What most likely happened? *Choose one.*

- **A.** The new customer's jobs use a different invoice layout, so the prompt needs their cases too
- **B.** The prompt was tuned to the twenty cases; a held-out set the founder never looked at would have shown the real score
- **C.** The new customer's jobs are harder than average, so the score will settle back near 95 percent over time
- **D.** The model provider quietly changed the model during the two weeks, which made the founder's tuned prompt work less well

**34.** After an AI app updates its model, the eval for "show this month's unpaid invoices" fails: the model now calls `list_invoices` without its status filter. The startup changed nothing. What is the likeliest fix? *Choose one.*

- **A.** Rewrite the eval's expected answer to accept the unfiltered call
- **B.** Sharpen the tool's description and schema so the filter's purpose is clear
- **C.** Add a new tool for unpaid invoices only, and leave the failing eval in place
- **D.** Accept the change and close the eval; clients' models are outside the founder's control

**35.** Events can arrive more than once. Which TWO make the consumer safe? *Choose two.*

- **A.** Give each event a timestamp, and skip events older than the last one handled
- **B.** Record each event's ID when handled, and skip IDs already seen
- **C.** Make each handler's writes idempotent, so a repeat changes nothing
- **D.** Acknowledge each event before handling it, so the queue never redelivers it
