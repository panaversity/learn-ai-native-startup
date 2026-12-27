# Remaining practice, steps 47-51 - one sitting

Compiled 22 Dec 2026 from each step README, question text only. **The answers are NOT in this file.**
Rules: answer each on your own, under two minutes, without AI, before opening the step README answers.
Record in each step NOTES: `Practice: N of M` and `Missed: <question (domain, objective)>`.

## step-47-enterprise-ready


> ðŸ“ **Practice in the PCSF-F style.** Ten questions written like the exam's: most are short scenarios about another startup at a moment of decision, and some show an exhibit, ask for a calculation or ask for the right order. Each says how many answers to choose. Answer each on your own first, in under two minutes, before you see its answer: on your own with the answers at the end, or with the practice-questions skill. They were written for this academy, not taken from the exam, and they aren't graded. Record your score and the domains of your misses in `NOTES.md` ([step 52](../step-52-know-the-exam/) brings the scores together), and for every miss re-read the section the answer names. The [PCSF-F exam guide](../docs/pcsf-f-exam-guide.md) explains the domains. You can also answer them with the [practice-questions skill](../docs/practice-questions.md): ask it for `practice questions for step 47` and it shows one question at a time, waits for your answer, then marks it from the key and explains it, gives you the `Practice:` and `Missed:` lines for `NOTES.md`, and offers the book's own quiz questions for this step. In a class, practice questions are home work.

**1.** A startup hopes to sign a multi-year contract with a large distributor. What should the founder do first? *Choose one.*

- **A.** Find what the buyer's procurement, security and legal teams will ask, and compare with what it has
- **B.** Build every enterprise feature competitors list on their sites before talking to the buyer
- **C.** Ask the buyer's sales contact to skip procurement; the startup is small and moves quickly
- **D.** Offer a large discount so that procurement is less likely to ask detailed questions about security

**2.** An enterprise buyer asks for single sign-on through their identity provider. Where does it fit in the academy's stack? *Choose one.*

- **A.** Magic links sent to each staff member's work email address
- **B.** A connector to the customer's identity provider, built from scratch for them
- **C.** The sign-in library's single sign-on plugin, linked to the customer's company
- **D.** A separate sign-in system built just for this customer, beside the existing one

**3.** Which TWO make a service level agreement credible to a large buyer? *Choose two.*

- **A.** Targets copied from the largest competitor's contract
- **B.** Targets backed by the startup's measured service levels from production
- **C.** A promise of 100 percent uptime, to show confidence in the product
- **D.** A stated remedy, such as a credit, if a target is missed

**4.** A founder is too busy to run demos for every prospect. What does the academy suggest? *Choose one.*

- **A.** A sandbox tenant with made-up data that prospects can try by themselves
- **B.** A copy of a real customer's account, with the names changed by the coding agent
- **C.** A recorded demo video, sent to every prospect in place of any hands-on trial
- **D.** A shared demo account on the production system, with real customers' data hidden

**5.** Exhibit: a gap analysis for three target accounts.

| Requirement | Account 1 | Account 2 | Account 3 | Have it? |
| --- | --- | --- | --- | --- |
| Single sign-on | Yes | Yes | Yes | No |
| Data kept in one region | No | Yes | No | No |
| On-premises install | No | No | Yes | No |

What should the founder build first? *Choose one.*

- **A.** Data kept in one region: it is a legal requirement for every business
- **B.** Single sign-on, which all three target accounts require
- **C.** On-premises install; the hardest feature impresses buyers most
- **D.** All three at once, so that no account is kept waiting for anything it needs

**6.** Why does the academy ask for product documentation a customer's team can use? *Choose one.*

- **A.** So procurement can tick a box, whether or not anyone reads it
- **B.** So the support team can link to answers instead of writing them
- **C.** So the documentation site ranks in search and brings in leads
- **D.** So their staff can set up and use the product without the founder

**7.** A support playbook sets response times. Which is most important to get right? *Choose one.*

- **A.** The fastest possible times for every request, so the startup looks responsive
- **B.** The same time for every kind of request, so the playbook is simple to read and follow
- **C.** Times it can actually meet with the people and workers it has, by severity
- **D.** Times set by the customer, whatever the startup can deliver

**8.** An enterprise buyer asks for a list of every company that will process their data. What should the founder send? *Choose one.*

- **A.** A statement that the startup processes all data itself, with no others
- **B.** The cloud host and database only: model calls store no data
- **C.** A link to the security page, which says data is handled carefully
- **D.** The subprocessor list, including the model providers, kept current

**9.** A large buyer's contract would need features that only that buyer wants, taking three months. Which consideration is about the moat? *Choose one.*

- **A.** Whether the work deepens what many customers rely on, or is a one-off
- **B.** Whether the buyer's logo will impress smaller prospects in the segment
- **C.** Whether the contract pays enough to cover three months of work
- **D.** Whether the buyer will give a public reference at the end of it

**10.** Put these in order: (1) build the gaps that matter most; (2) find what three target accounts would ask for; (3) write the gap analysis; (4) set up the sandbox tenant and demo environment. *Choose one.*

- **A.** 3, 2, 1, 4
- **B.** 2, 3, 1, 4
- **C.** 1, 2, 3, 4
- **D.** 4, 1, 2, 3


*(Answers: step-47-enterprise-ready/README.md, '### Answers' - open only after answering.)*

## step-48-build-go-to-market


> ðŸ“ **Practice in the PCSF-F style.** Eleven questions written like the exam's: most are short scenarios about another startup at a moment of decision, and some show an exhibit, ask for a calculation or ask for the right order. Each says how many answers to choose. Answer each on your own first, in under two minutes, before you see its answer: on your own with the answers at the end, or with the practice-questions skill. They were written for this academy, not taken from the exam, and they aren't graded. Record your score and the domains of your misses in `NOTES.md` ([step 52](../step-52-know-the-exam/) brings the scores together), and for every miss re-read the section the answer names. The [PCSF-F exam guide](../docs/pcsf-f-exam-guide.md) explains the domains. You can also answer them with the [practice-questions skill](../docs/practice-questions.md): ask it for `practice questions for step 48` and it shows one question at a time, waits for your answer, then marks it from the key and explains it, gives you the `Practice:` and `Missed:` lines for `NOTES.md`, and offers the book's own quiz questions for this step. In a class, practice questions are home work.

**1.** A channel works for independent shops. A founder wants to add hotels, restaurants and clinics next month. What does the academy advise? *Choose one.*

- **A.** Add all three, but spend less on each, so the total cost stays the same as now
- **B.** Add whichever segment has the biggest market size, and work out the message later
- **C.** Add all three; one channel has proven the product works for every business
- **D.** Add a segment only with its own proof, message and numbers, beating the step 41 baseline

**2.** Which TWO belong in a go-to-market function? *Choose two.*

- **A.** Segments, each with its problem, buyer and proof
- **B.** A rule that the founder personally closes every deal
- **C.** A repeatable sales playbook and a pipeline that runs on schedule
- **D.** A different product for each segment, built by separate teams

**3.** The coding agent drafts outreach for a new segment on a schedule. What must happen before messages reach real people? *Choose one.*

- **A.** The agent sends them once a sample of ten has been approved
- **B.** A person approves every message to a real person
- **C.** The agent checks them against the brand voice guide and sends them if they pass
- **D.** The messages are sent to a small test group of real people without review first

**4.** A founder expands into a new segment. Which go-to-market choice also deepens the moat? *Choose one.*

- **A.** Copying the previous segment's message word for word to save time
- **B.** Adding a feature the new segment asked for that every rival already has
- **C.** Offering the new segment a lower price than any rival can match
- **D.** Building the segment's own edge cases into the suite as deals come in

**5.** Exhibit: two segments after a quarter.

| Segment | Deals in pipeline | Won | CAC | Baseline CAC (step 41) |
| --- | --- | --- | --- | --- |
| Independent shops | 30 | 8 | $350 | $410 |
| Hotels | 12 | 1 | $1,900 | $410 |

What does the evidence support? *Choose one.*

- **A.** Keep growing shops; rethink the hotel message or offer before more spend
- **B.** Move all spending to hotels: hotel deals are probably larger contracts
- **C.** Treat both alike for now; a quarter is too short to compare segments
- **D.** Stop selling to shops: their pipeline is already full

**6.** A startup's marketplace channel works well for firms on one vendor. The founder wants to reach firms on a second vendor. What does the PPP strategy suggest? *Choose one.*

- **A.** Wait until the first vendor buys the second, so both share one API
- **B.** Add an adapter behind the same port that passes the same contract tests
- **C.** Ask those firms to switch to the first vendor, so one adapter covers them all
- **D.** Build a separate product for the second vendor's firms, with its own rules

**7.** A founder writes different messages for owners, accountants and staff in the same segment. Why? *Choose one.*

- **A.** So the founder can test which audience replies fastest
- **B.** So the messages avoid looking like mass email to spam filters
- **C.** Each audience has a different problem and reason to care
- **D.** So each message can be shorter and cover a single feature

**8.** A new channel's CAC is worse than the step 41 channel after two months. What should happen? *Choose one.*

- **A.** The baseline is lowered so the new channel passes
- **B.** It gets no more money or time until it beats the baseline
- **C.** It gets two more months; new channels start slowly
- **D.** The old channel is stopped to focus on the new one fully

**9.** Which work in go-to-market can run on a schedule without the founder? *Choose one.*

- **A.** Setting prices for new segments from competitors' price pages
- **B.** Choosing which segment to enter next, worked out from the weekly pipeline data
- **C.** Signing contracts with new customers once they accept a quote
- **D.** Drafting follow-ups and updating the pipeline, with sends approved by a person

**10.** Put these in order: (1) build the pipeline on a schedule; (2) define segments with proof; (3) write messages per audience and the sales playbook; (4) measure against the step 41 baseline. *Choose one.*

- **A.** 3, 2, 1, 4
- **B.** 2, 1, 4, 3
- **C.** 2, 3, 1, 4
- **D.** 1, 2, 3, 4

**11.** A founder's coding agent drafts content for three segments, and the messages read like three different companies. What fixes this? *Choose one.*

- **A.** One message for every segment, so all audiences hear exactly the same words
- **B.** A written brand voice with examples, which the agent and new people both follow
- **C.** The founder rewriting every draft by hand before it goes out to anyone
- **D.** A different AI tool for each segment, chosen for the tone that suits it


*(Answers: step-48-build-go-to-market/README.md, '### Answers' - open only after answering.)*

## step-49-the-financial-model


> ðŸ“ **Practice in the PCSF-F style.** Twelve questions written like the exam's: most are short scenarios about another startup at a moment of decision, and some show an exhibit, ask for a calculation or ask for the right order. Each says how many answers to choose. Answer each on your own first, in under two minutes, before you see its answer: on your own with the answers at the end, or with the practice-questions skill. They were written for this academy, not taken from the exam, and they aren't graded. Record your score and the domains of your misses in `NOTES.md` ([step 52](../step-52-know-the-exam/) brings the scores together), and for every miss re-read the section the answer names. The [PCSF-F exam guide](../docs/pcsf-f-exam-guide.md) explains the domains. You can also answer them with the [practice-questions skill](../docs/practice-questions.md): ask it for `practice questions for step 49` and it shows one question at a time, waits for your answer, then marks it from the key and explains it, gives you the `Practice:` and `Missed:` lines for `NOTES.md`, and offers the book's own quiz questions for this step. In a class, practice questions are home work.

**1.** A startup's fixed costs are $9,000 a month. Each accepted job contributes $6. How many jobs a month does it need to break even? *Choose one.*

- **A.** 900
- **B.** 1,500
- **C.** 6,000
- **D.** 54,000

**2.** A startup has $120,000 in the bank and loses $15,000 a month. What is its runway? *Choose one.*

- **A.** 6 months
- **B.** 8 months
- **C.** 12 months
- **D.** 15 months

**3.** When does building your own worker platform pay, rather than renting a hosted one? *Choose one.*

- **A.** When the numbers show your own is cheaper at your volume, running costs included
- **B.** Always: owning everything costs less than renting at any volume
- **C.** As soon as the hosted platform's fees pass what the servers alone would cost
- **D.** Never; a hosted platform is cheaper at every volume

**4.** Which TWO should decide between bootstrapping and raising money? *Choose two.*

- **A.** Whether a well-known investor has shown interest in the company
- **B.** Whether raising would make the company look more credible to customers
- **C.** Whether the company's own contribution can fund the growth it needs
- **D.** What the founder gives up by raising, such as control and a target

**5.** Exhibit: a twelve-month model.

| Month | Revenue | Costs | Cash at end |
| --- | --- | --- | --- |
| 1 | $4,000 | $14,000 | $90,000 |
| 6 | $9,000 | $15,000 | $45,000 |
| 12 | $16,000 | $16,000 | $20,000 |

What does the model show? *Choose one.*

- **A.** Cash runs out between months 6 and 12, before break-even
- **B.** The company must raise money before month 12 to survive
- **C.** Break-even around month 6, when revenue first passes $9,000
- **D.** Break-even around month 12, with about $20,000 of cash left

**6.** A founder's financial model shows marketplace fees rising to 30 percent of revenue next year. How should the model inform the PPP strategy? *Choose one.*

- **A.** Raise prices for marketplace customers only, so the fees are passed on
- **B.** Leave fees out of the model: they are the marketplace's cost, not the startup's
- **C.** Model a direct channel's cost against the fees, and set where the pivot pays
- **D.** Pivot immediately; any marketplace fee above 20 percent of revenue is too high

**7.** The founder assembles a First Reference Worker. What must the founder include with it? *Choose one.*

- **A.** Its limits, stated honestly beside what it does
- **B.** A demo recorded on its best day, edited to show only successes
- **C.** A guarantee of the results customers will see with it
- **D.** Benchmark scores against the leading general-purpose model

**8.** A founder's financial model assumes customers stay three years on average. Which evidence should that assumption rest on? *Choose one.*

- **A.** The industry's average customer life, taken from a report about software firms
- **B.** Retention so far, and the switching costs found in the integration audit
- **C.** The pipeline's size: more deals mean customers stay longer
- **D.** The length of the longest contract signed so far

**9.** A founder's model assumes revenue doubles every month for a year. What should they do? *Choose one.*

- **A.** Base growth on the measured channel, and show a slower case
- **B.** Keep it; ambitious models attract more investors' interest
- **C.** Keep it, but start the doubling only after the next funding round
- **D.** Keep it, but add a footnote that it is a stretch goal

**10.** Put these in order: (1) choose bootstrapping or raising; (2) price the fleet and list fixed costs; (3) work out break-even and runway; (4) decide build or rent from the numbers. *Choose one.*

- **A.** 2, 4, 1, 3
- **B.** 1, 2, 3, 4
- **C.** 2, 3, 4, 1
- **D.** 3, 2, 4, 1

**11.** A founder owns 100 percent of the company, sells 20 percent in a first round, then 25 percent in a second round. What share does the founder own after both? *Choose one.*

- **A.** 55 percent
- **B.** 60 percent
- **C.** 64 percent
- **D.** 75 percent

**12.** A new AI-native firm plans its first year's income. In which order do its three earning routes usually start to pay? *Choose one.*

- **A.** Recurring revenue first, then services, then training and enablement
- **B.** Training first, then recurring revenue, then services once trust is built
- **C.** Services first, then recurring revenue, then training and enablement
- **D.** All three together from the first month, if the pricing is set up well


*(Answers: step-49-the-financial-model/README.md, '### Answers' - open only after answering.)*

## step-50-the-company-story


> ðŸ“ **Practice in the PCSF-F style.** Ten questions written like the exam's: most are short scenarios about another startup at a moment of decision, and some show an exhibit, ask for a calculation or ask for the right order. Each says how many answers to choose. Answer each on your own first, in under two minutes, before you see its answer: on your own with the answers at the end, or with the practice-questions skill. They were written for this academy, not taken from the exam, and they aren't graded. Record your score and the domains of your misses in `NOTES.md` ([step 52](../step-52-know-the-exam/) brings the scores together), and for every miss re-read the section the answer names. The [PCSF-F exam guide](../docs/pcsf-f-exam-guide.md) explains the domains. You can also answer them with the [practice-questions skill](../docs/practice-questions.md): ask it for `practice questions for step 50` and it shows one question at a time, waits for your answer, then marks it from the key and explains it, gives you the `Practice:` and `Missed:` lines for `NOTES.md`, and offers the book's own quiz questions for this step. In a class, practice questions are home work.

**1.** A founder's investor memo says "we have five customers". Two are paying, two are in free pilots and one signed a letter of intent. What should the memo say? *Choose one.*

- **A.** "Five customers": pilots and letters of intent usually convert
- **B.** Exactly that: two paying, two pilots and one letter of intent, each linked
- **C.** "Five customers, two paying", which mentions the pilots without listing them
- **D.** "Two customers", leaving out the pilots and the letter of intent to be safe

**2.** A founder wants to publish a case study of their first client. What must they have? *Choose one.*

- **A.** The client's written permission to the case study and its numbers
- **B.** The coding agent's check that all the numbers in it look reasonable
- **C.** A verbal yes from the client's staff on a call
- **D.** A screenshot of the client's dashboard, with the figures blurred

**3.** Which TWO make a data room useful? *Choose two.*

- **A.** Samples of customers' raw data, to prove they exist
- **B.** The founder's personal financial and tax records
- **C.** An organized set of the documents a serious buyer reviews
- **D.** Every claim in the memo traceable to a document in it

**4.** The memo goes through Gilsdorf rounds and a second AI's review. What should the second AI check? *Choose one.*

- **A.** That the memo is shorter than two pages
- **B.** That the memo is as persuasive as possible
- **C.** That the grade from the first AI was high enough to submit
- **D.** That each claim links to evidence and isn't overstated

**5.** A founder writes the moat section of the investor memo. Which claim is in the form the academy asks for? *Choose one.*

- **A.** "Our moat is our features: we have 40 and rivals have 25"
- **B.** "Rival workers fail 41 of our 60 edge cases" (suite results linked)
- **C.** "Customers love us and will never leave" (team survey linked)
- **D.** "Our moat is our AI, which is smarter than rivals'" (no link)

**6.** Exhibit: a claim and its link in a memo.

| Claim | Link |
| --- | --- |
| "Customers cut their close from 10 days to 3" | Pilot report: one customer, from 10 to 5 days |

What should the founder do? *Choose one.*

- **A.** Keep the claim; other customers probably did even better
- **B.** Keep the claim, and add the pilot report as one of several sources
- **C.** Change the claim to what the evidence shows: one customer, 10 to 5 days
- **D.** Claim "up to 70 percent faster", which covers the best case

**7.** The company story says the startup will "pivot to independence next quarter". Its own pivot triggers are mostly far from their thresholds. What should change? *Choose one.*

- **A.** Say where each trigger stands, and that staying in the middle is today's choice
- **B.** Keep the claim: investors prefer an ambitious independence story
- **C.** Lower the thresholds until the triggers are met, so the claim is true
- **D.** Remove the pivot triggers from the data room, so investors don't compare the two

**8.** A founder is tempted to call a paid pilot "revenue". What does the academy say? *Choose one.*

- **A.** Leave it out entirely; pilots aren't real money
- **B.** Calling it revenue is fine if the pilot is likely to convert
- **C.** Calling it revenue is fine: money came in
- **D.** Say what it is: a paid pilot, with its amount and terms

**9.** At the end of the story step, the founder chooses where to go next. What should the choice rest on? *Choose one.*

- **A.** The evidence: what worked, what didn't, and what the numbers support
- **B.** Whichever path the coding agent recommends after reading the evidence
- **C.** Whichever path keeps the most options open for later
- **D.** Whichever path will make the most exciting story for the judges at Demo Day

**10.** Put these in order: (1) assemble the data room index from the finished memo and case study; (2) write the case study with the client's permission; (3) write the memo, every claim linked; (4) improve the memo in Gilsdorf rounds and a second AI's review. *Choose one.*

- **A.** 1, 3, 2, 4
- **B.** 2, 3, 4, 1
- **C.** 3, 4, 2, 1
- **D.** 4, 3, 2, 1


*(Answers: step-50-the-company-story/README.md, '### Answers' - open only after answering.)*

## step-51-capstone-demo-day


> ðŸ“ **Practice in the PCSF-F style.** Ten questions written like the exam's: most are short scenarios about another startup at a moment of decision, and some show an exhibit, ask for a calculation or ask for the right order. Each says how many answers to choose. Answer each on your own first, in under two minutes, before you see its answer: on your own with the answers at the end, or with the practice-questions skill. They were written for this academy, not taken from the exam, and they aren't graded. Record your score and the domains of your misses in `NOTES.md` ([step 52](../step-52-know-the-exam/) brings the scores together), and for every miss re-read the section the answer names. The [PCSF-F exam guide](../docs/pcsf-f-exam-guide.md) explains the domains. You can also answer them with the [practice-questions skill](../docs/practice-questions.md): ask it for `practice questions for step 51` and it shows one question at a time, waits for your answer, then marks it from the key and explains it, gives you the `Practice:` and `Missed:` lines for `NOTES.md`, and offers the book's own quiz questions for this step. In a class, practice questions are home work.

**1.** At Demo Day a founder shows the same customer job done by the standalone worker and inside two AI apps, on one core. Which test of a Universal AI Application does this show most directly? *Choose one.*

- **A.** You own it: logic, knowledge, data and customers live on the founder's accounts
- **B.** One core: both faces call the same tools, rules and database
- **C.** Works on its own: the worker does the job with no AI app open
- **D.** Safe in every channel: one sign-in and one tenant wall for every door

**2.** A founder's Demo Day demo is smooth, but it hides a retention number that fell. What does the academy say? *Choose one.*

- **A.** Replace it with a projected number for next quarter
- **B.** Mention it only if a judge asks about retention directly
- **C.** Lead with the evidence, including what went wrong and what changed
- **D.** Hide it; Demo Day is about showing the best of the company

**3.** Which TWO belong in the evidence trail at Demo Day? *Choose two.*

- **A.** The first problem statement and what was learned since
- **B.** Only the successes, so the time is used well
- **C.** A valuation estimate for the company
- **D.** What was changed because of evidence, and why

**4.** A founder must answer the academy's three questions for their company. Which three? *Choose one.*

- **A.** What to charge, who to hire, and when to raise
- **B.** How big the market is, who the competitors are, and what the right price is
- **C.** What to build, how to build it, and how to enter a market incumbents own
- **D.** Which model, which cloud, and which database

**5.** What does the Scale gate test? *Choose one.*

- **A.** The company has raised a funding round from outside investors on good terms
- **B.** It runs without its founder, the moat holds, and it earns more than it costs
- **C.** That the company has more than 100 paying customers
- **D.** The company has reached a valuation that investors confirm in writing

**6.** Exhibit: Demo Day numbers.

| Measure | Month 1 | Month 6 |
| --- | --- | --- |
| Verified autonomy rate | 55% | 78% |
| Contribution I per customer | $210 | $430 |
| Customers | 3 | 11 |

Which claim does the evidence support? *Choose one.*

- **A.** The company will reach 100 customers within a year at this growth rate
- **B.** The worker no longer needs human review: its autonomy reached 78 percent
- **C.** The company is profitable; contribution per customer has doubled
- **D.** Fewer corrections are needed, and each customer contributes about twice as much

**7.** How is the one-person unicorn presented at Demo Day? *Choose one.*

- **A.** As a direction, shown honestly; judges grade skills and evidence
- **B.** As the goal every founder must reach to pass the gate
- **C.** As something to leave out: it isn't realistic
- **D.** As proof that the company will one day be worth $1 billion or more

**8.** A founder's next-ninety-days plan lists twenty projects. What would make it stronger? *Choose one.*

- **A.** The full list of twenty, ordered by which is quickest to finish
- **B.** A few priorities tied to the evidence, each with a measure
- **C.** The coding agent's list of what it could build next, ranked by effort
- **D.** A single project, with the other nineteen dropped for good

**9.** Why is a Universal AI Application described as one product, not two? *Choose one.*

- **A.** Because AI apps and standalone workers are the same thing by another name
- **B.** Because both faces are sold under one price plan
- **C.** Both faces share one core and deployment, so the second costs far less
- **D.** Because each customer only ever uses one of the two faces, never both of them

**10.** Put these in order for Demo Day: (1) the live demo of a real customer's job; (2) the three questions answered with evidence; (3) the next ninety days; (4) the evidence trail and the numbers. *Choose one.*

- **A.** 4, 3, 2, 1
- **B.** 1, 3, 2, 4
- **C.** 3, 4, 1, 2
- **D.** 2, 1, 4, 3


*(Answers: step-51-capstone-demo-day/README.md, '### Answers' - open only after answering.)*


