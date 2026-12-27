# PCSF-F Diagnostic (seed: `1`)

**35 questions · 60 minutes · closed book.** No notes, no AI apps and no other browser tabs. Each question says whether to choose one or two options.

Write your answers on paper or in a plain text file as you go, one line per question: `number: letter` for a choose-one question, or `number: letter, letter` for a choose-two question.

This file has no answer keys and no explanations. Score it only after the time is up:

```text
npm run score-diagnostic -- --seed 1 --answers step-52-know-the-exam/exam/diagnostic-1-answers.md
```

---

**1.** Which TWO belong in a learning budget? *Choose two.*

- **A.** A rule that learning keeps running whatever it ends up costing
- **B.** The most the founder will spend on learning in each period
- **C.** A rule that every lesson is released to all jobs at once
- **D.** Stop rules, such as a pause when lessons stop improving results

---

**2.** A worker drafts customs declarations. What is the best activation event? *Choose one.*

- **A.** The customer inviting a colleague to the account
- **B.** The first declaration the customer accepts and files
- **C.** The customer's first sign-in to the connected AI app
- **D.** The customer finishing the welcome tour and video

---

**3.** A worker prepares payroll for small firms. The interviews show firms pay a bookkeeper about $120 a month for payroll. A founder sets the first price at $25 a payroll run, monthly. How did the founder anchor the price? *Choose one.*

- **A.** On the cost of the model calls plus a fixed 20 percent margin on top
- **B.** On what the largest competitor charges for a full payroll software suite
- **C.** On what buyers spend today for the same result, and below it to make switching easy
- **D.** On the founder's own judgment of what feels fair to charge a small business for the work

---

**4.** A founder's evidence shows the problem is real, but buyers won't trust software with it yet; they would pay a person who uses AI behind the scenes. Which gate decision fits? *Choose one.*

- **A.** Start as a service: do the work with AI behind the scenes, and build trust first
- **B.** Build the product, with a person reviewing its output until buyers come to trust it
- **C.** Park the idea; buyers have said they don't want software for this problem at all
- **D.** Pivot to a different industry where buyers already trust software with this kind of work

---

**5.** A monthly close must run its steps in order, survive restarts and happen once per company per month. What should run it? *Choose one.*

- **A.** A durable workflow started with a stable ID built from the company and period
- **B.** A queue of messages, one per step, with no record of the process as a whole
- **C.** A scheduled script that runs every hour and checks what still needs doing
- **D.** The worker's conversation, step by step, as the customer chats with it

---

**6.** A worker costs $0.40 in model calls and $0.10 in runtime per job, plus 6 minutes of review at $30 an hour. The price per accepted job is $8. What is Contribution I per job? *Choose one.*

- **A.** $2.00
- **B.** $4.50
- **C.** $5.00
- **D.** $7.50

---

**7.** Exhibit: a screen test log.

| Check | Claude | ChatGPT | Text-only app |
| --- | --- | --- | --- |
| Screen renders | Yes | Yes | n/a |
| Approve checked on server | Yes | Yes | Yes |
| Text answer complete | Yes | Yes | No |

What must be fixed? *Choose one.*

- **A.** The text answer, which is incomplete where no screen is shown
- **B.** The screen in the text-only app, which should render like the others
- **C.** The ChatGPT screen, which should be tested in dark mode as well
- **D.** Nothing yet; text-only apps are rare, so the fix can wait for a later release

---

**8.** A buyer asks whether the product is certified. It isn't. What should the founder say? *Choose one.*

- **A.** That certification is in progress; an audit is planned for next year
- **B.** That it is "certification-ready", which most buyers take to mean certified
- **C.** That certification isn't needed for a product like this
- **D.** That it isn't certified, which controls are in place, and what the plan is

---

**9.** Where does the long work behind a task actually run? *Choose one.*

- **A.** In a Durable Object that holds the task in memory until it finishes
- **B.** In the model, which keeps working on the task between messages
- **C.** In the customer's AI app, which runs the steps on the customer's computer
- **D.** In a durable workflow, whose run ID serves as the task's handle

---

**10.** A startup's worker can update a customer's invoices, in Neon today and in QuickBooks later. Which design fits the governed door (DSoR)? *Choose one.*

- **A.** Actions are logged after they happen, and a person reviews the full log each week to catch mistakes
- **B.** The model decides which actions are allowed; it understands the customer's intent best
- **C.** Each tool calls the accounting system's API directly, with its own identity and rule checks in each tool
- **D.** Every action goes through one port that checks identity, authority and rules, with an adapter per system

---

**11.** Why does every job get one correlation ID? *Choose one.*

- **A.** It lets the customer find the job again later in the AI app's conversation history
- **B.** It lets the founder delete all of one job's data in a single step when asked
- **C.** It lets billing count how many jobs each customer runs per month against their plan
- **D.** It follows the job through every part, so usage, cost and trace can be joined

---

**12.** What is a regression? *Choose one.*

- **A.** A bug that a release introduced in a brand-new feature
- **B.** Something that used to work and no longer does
- **C.** A slow drop in quality across every client over months
- **D.** A statistical method for forecasting revenue

---

**13.** Where must a worker's role contract be enforced? *Choose one.*

- **A.** In code, on every tool call and workflow start
- **B.** In AI Gateway, which blocks model calls that break a role's rules
- **C.** In the worker's instructions, which the model reads first
- **D.** In a nightly job that reviews each worker's calls against its role

---

**14.** Why does the academy include accessibility tests for screens? *Choose one.*

- **A.** Screens must work for every customer, including those using assistive technology
- **B.** Because accessible screens are smaller and load faster in the chat
- **C.** Because AI app directories reject screens that fail accessibility checks
- **D.** Because an accessible screen means the text answer is no longer needed

---

**15.** Put these in order for adding a privacy filter to a product: (1) choose each flow's action and operating point; (2) list every flow and what it needs; (3) measure the filter on synthetic text in your field's shapes; (4) prove it with canary tests. *Choose one.*

- **A.** 3, 2, 1, 4
- **B.** 2, 3, 1, 4
- **C.** 2, 1, 4, 3
- **D.** 1, 2, 3, 4

---

**16.** Which task should stay founder-only? *Choose one.*

- **A.** Deciding whether to change the company's price for all customers
- **B.** Drafting replies to routine support questions from the approved help pages
- **C.** Sorting incoming bug reports into severity levels using the written rules
- **D.** Sending the weekly metrics brief to the founding pair every Monday morning

---

**17.** A rival with more money copies a startup's product feature for feature. What is most likely to keep customers? *Choose one.*

- **A.** The expert's judgment on hard cases, corrections from real work, and work built on it
- **B.** A larger marketing budget than the rival's, spent on brand awareness in the market
- **C.** A lower price than the rival's, cut again every time the rival cuts theirs
- **D.** A longer feature list than the rival's, built faster with AI coding tools

---

**18.** Exhibit: a funnel.

| Stage | Count |
| --- | --- |
| First contact | 400 |
| Reply | 60 |
| Call | 20 |
| Pilot | 6 |
| Paying | 3 |

Where is the biggest drop? *Choose one.*

- **A.** From first contact to reply: 85 percent don't reply
- **B.** From pilot to paying: half don't pay
- **C.** From call to pilot: 70 percent of callers don't start a pilot
- **D.** From reply to call: two thirds don't book

---

**19.** Exhibit: a founder's prototype log.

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

---

**20.** A founder's Demo Day demo is smooth, but it hides a retention number that fell. What does the academy say? *Choose one.*

- **A.** Replace it with a projected number for next quarter
- **B.** Mention it only if a judge asks about retention directly
- **C.** Lead with the evidence, including what went wrong and what changed
- **D.** Hide it; Demo Day is about showing the best of the company

---

**21.** Put these in order for a decision recorded in the case file before an action: (1) the action runs through the governed door; (2) the decision is recorded with the knowledge versions relied on; (3) the evidence is referenced by ID; (4) the worker decides what to do. *Choose one.*

- **A.** 4, 2, 1, 3
- **B.** 4, 1, 2, 3
- **C.** 1, 4, 2, 3
- **D.** 2, 4, 1, 3

---

**22.** Before the first pilot user, the founder must publish two documents. Which? *Choose one.*

- **A.** A privacy notice and pilot terms
- **B.** A security page and a status page
- **C.** A service level agreement and an uptime report
- **D.** A cookie banner and an accessibility statement

---

**23.** An incident drill takes the founder two hours, mostly searching for passwords and steps. What should change? *Choose one.*

- **A.** Save all the passwords in the runbook itself, so they are found at once
- **B.** Run drills less often; each one takes up so much of the founder's working day
- **C.** Nothing: two hours is an acceptable time for a first incident drill
- **D.** Add the missing steps and where access is kept to the runbook, then drill again

---

**24.** Exhibit: a trace from one run of a support worker.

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

---

**25.** A founder wants the worker's test suite to run in CI on every change, without an API key and without spending money. What makes that possible? *Choose one.*

- **A.** Tests that call the cheapest model available, so each run costs only a few cents rather than nothing at all
- **B.** Tests that run from recorded model answers, so the loop's logic is checked against saved responses
- **C.** Tests that call the model on a free tier, with the key held in the CI system's secret store
- **D.** Tests that mock the whole loop function, so only the code around the loop is exercised

---

**26.** Which TWO actions sharpen a problem hypothesis in rounds before interviews? *Choose two.*

- **A.** Replace vague words like "struggle" with numbers a person could report, such as hours or money per month
- **B.** Add more benefits of the solution, so the hypothesis shows why customers will want the product
- **C.** Widen the target group, so that more people fit the hypothesis and the market looks larger
- **D.** Ask the coding agent to argue against the problem, and write down the strongest objection and what would settle it

---

**27.** A founder's market size rests on the assumption that each customer pays $200 a month. Interviews later show most pay $60 a month for help today. What should the founder do? *Choose one.*

- **A.** Resize the market with the evidence from interviews, state the new assumption, and reconsider the price
- **B.** Average the two figures and use $130 a month, so that both the original assumption and the evidence are respected
- **C.** Keep $200 but halve the number of reachable customers, so the total stays defensible
- **D.** Keep $200; the product will be much better than what owners pay $60 for today

---

**28.** pgvector searches for a supplier code like "SUP-4471" miss, while questions in plain words work well. What helps? *Choose one.*

- **A.** Hybrid search: meaning combined with search by words, for names and codes
- **B.** Asking customers to describe the supplier in words instead of using its code
- **C.** Longer passages, so each passage holds more codes at once
- **D.** A higher similarity threshold, so only close matches come back

---

**29.** A worker drafts replies to customer complaints. Which TWO make its model judge trustworthy? *Choose two.*

- **A.** The judge grades against a written rubric with clear criteria for a good reply
- **B.** The judge returns only a score with no reasons, so its decisions are quick to read and easy to sort
- **C.** A person grades a sample of replies too, and the founder checks how often the judge agrees with the person
- **D.** The judge is the same model as the worker, so that it understands exactly what the worker was trying to say

---

**30.** A messaging channel links a phone number to one member after a one-time code. A message arrives from a linked number asking for another company's balance. Where does the company come from? *Choose one.*

- **A.** From whichever company the model thinks the member most likely belongs to
- **B.** From the company the member chose most recently in the web app
- **C.** From the member the number is linked to, never from the message
- **D.** From the company named in the message: the member typed it clearly

---

**31.** A month-end close Workflow needs an accountant's review before it posts the entries. How does the academy have the Workflow wait? *Choose one.*

- **A.** The Workflow ends, and the approval page starts a new Workflow that posts the entries
- **B.** A loop in the Workflow sleeps for a minute, then checks Neon for the approval each time
- **C.** The worker holds the entries in its conversation and posts them when someone says yes
- **D.** With `step.waitForEvent` and a timeout, the event sent when the accountant approves

---

**32.** A founder's review checklist for code the agent wrote has grown to 60 items, and reviews now take hours. Which change keeps reviews effective? *Choose one.*

- **A.** Hire a part-time reviewer to work through the 60 items, so the founder reviews nothing at all
- **B.** Ask the agent to review its own code against the 60 items, and read only the items it marks as failed
- **C.** Review only every third change in full, and skim the others, so that the average review time comes down
- **D.** Automate the checks code can do (formatting, types, tests, banned imports) and keep review for judgment

---

**33.** A founder's investor memo says "we have five customers". Two are paying, two are in free pilots and one signed a letter of intent. What should the memo say? *Choose one.*

- **A.** "Five customers": pilots and letters of intent usually convert
- **B.** Exactly that: two paying, two pilots and one letter of intent, each linked
- **C.** "Five customers, two paying", which mentions the pilots without listing them
- **D.** "Two customers", leaving out the pilots and the letter of intent to be safe

---

**34.** What is "drift" in a product built by many AI sessions? *Choose one.*

- **A.** Code that no longer follows the decisions in the standing instructions
- **B.** The cloud bill rising slowly as usage and data grow over time
- **C.** Tests that pass locally but fail in CI on a different machine
- **D.** The model's answers becoming less and less accurate as the months go by

---

**35.** Which TWO are switching costs a product earns by serving customers well? *Choose two.*

- **A.** A private file format that customers can't export elsewhere
- **B.** Customers' own workflows built around the startup's product
- **C.** Years of corrections that tuned the worker to the customer's ways
- **D.** A contract clause that charges customers a fee for leaving

---
