# Prototype: the month-close prop

One core interaction: a shop owner answers up to three questions about unclear transactions, then sees
the month close. Built to watch people use it, not to run a business.

## Run it

```bash
npm install
npm start        # answer the questions yourself
npm run demo     # fixed answers, for a quick look
npm test         # the interaction's tests
```

## What it is

- `data/sample-month.json`: a made-up shop's month (synthetic data only).
- `src/close.ts`: the interaction (which lines are unclear, the answers, the close summary).
- `src/prop.ts`: the command-line prop.

## What it leaves out on purpose

No sign-in, no database, no deploy, no real bank connection, no receipts, no model calls. See
`venture/docs/solution-concept.md`.

## Sessions

Five sessions with people from the target profile, recorded as behaviour, go in
`venture/evidence/prototype-sessions.md`. Five sessions had run by 20 Dec 2026 (PS-01 to PS-05; see the status note at the end of that file for what was still open).
