# Load test, 2026-12-25

**On one computer, not on staging.** The Worker, its queues, Workflows and Durable Objects ran in Cloudflare's local runtime, against a local Postgres with 100 connections. So the errors we found are real, and **the times and the limit aren't Cloudflare's or Neon's.** The same command runs on staging later.

**The load:** 50 made-up shops with 200 bank lines each. A pilot is planned with two shops, and we counted on five, so this is at least ten times that. All closes start in the same moment, as on the first working day of a month. Then every shop asks ten questions while the closes run, every owner answers four questions, and every accountant signs.

**Cost:** nothing. Matching uses no model. On staging a run costs only what Cloudflare and Neon count, and no model tokens, so the cap for the model is $0.

## What held

The last run, with at most 100 calls open at the same time:

| Part | Result |
| --- | --- |
| 50 closes start at once | half under 1.8 s, the slowest 2.0 s |
| All 50 reach the owner's questions | 4.9 s |
| 500 questions to the connector's tools | half under 4.1 s, 95% under 5.9 s, the slowest 8.6 s |
| 200 answers, and all 50 reach the accountant | 6.2 s |
| 50 accountants sign, and all 50 months are closed | 5.9 s |
| Failed calls | none |
| Months booked twice, or with a wrong number of entries | none |
| A word of another shop in 850 answers | none. 350 answers held the shop's own word, so the check could see one |

## What broke, in the order we found it

| # | What broke | Why | What we changed |
| --- | --- | --- | --- |
| 1 | **A close never went on after the owner answered.** All five of the first five shops | The owner's four answers came in the same moment. Each one saw another still open, so none of them woke the close. It would have waited for days | The answers of one close now take turns: `src/closing/start.ts`. Test: "answers given at the same moment still wake the close" |
| 2 | **The database ran out of connections.** Of 500 questions sent in one moment, more than half got no answer within a minute | Each piece of work opens its own connection, and a read took three | A read takes two: the role and the books come in one question. And a connection that is refused because Postgres is full is tried again for about six seconds, also for signing in: `src/db.ts` |
| 3 | A full database answered "500", which tells other software not to try again | Nobody had caught it at the front door | It says "503, try again in a minute", and nothing about our database |

Number 1 had nothing to do with load. Any owner who answers quickly could have met it. No test had two answers at once.

**Did the second repair do it, or the kinder test?** We changed both: at first the test opened all 500 calls in one moment, and later at most 100. So we ran it both ways:

| | One try for a connection | Tries again |
| --- | --- | --- |
| 100 open calls | 21 of 50 closes hadn't reached the accountant after a minute | all in 6.2 s, no failed call |
| 500 open calls | more than half got no answer, before the read was made cheaper as well | 117 of 500 failed, half took over 18 s. The closes still ended right |

## The limit today

**Between 100 and 500 open calls on 100 connections.** Connections break first. The computer still had time to spare.

- On Neon, our logins go through its pooler, which takes far more connections than Postgres itself. So the limit there will be another one, and only staging can show it.
- What would come next: Cloudflare's Hyperdrive, which keeps connections open for a Worker, or fewer pieces of work for each call. We wait for staging's numbers before choosing.

## Run it again

```bash
npm run load -- --shops 50
```

It needs `TARGET_URL`, `OWNER_URL`, `LINK_SECRET` and `AUTH_SECRET` of the place it tests, and refuses an address that isn't local or staging. `--at-once 500` is the hard way. It leaves its made-up shops behind, named `load-...`.
