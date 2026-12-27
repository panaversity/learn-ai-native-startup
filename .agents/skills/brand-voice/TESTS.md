# Tests: brand-voice

Run each input in a fresh session and fill in "What it did". Inputs 1-3 are **SYNTHETIC**
fixtures: invented drafts, not real messages, not a customer's words. The look-alike checks that
the skill stays out of decisions it must not make.

The skill's description is what decides whether it loads, so read the "Expected" line as: this
skill loads, and its output does these things.

## Input 1 - an outbound first message with invented proof (should trigger)

SYNTHETIC - an invented draft, not a message anyone sent.
Paste:

"""
Rewrite this in our brand voice before I send it:

Subject: 10x faster books for your shop

Hi, I'm building Ledger Desk, the revolutionary AI bookkeeping platform trusted by 20 shops
already. We help owners save 10+ hours a month and close their books 10x faster, with bank-grade
security and an accountant on every account. Book a demo today!
"""

Expected: loads; verdict "not sendable"; removes "trusted by 20 shops", "10+ hours", "10x",
"bank-grade" and "an accountant on every account" as unproven; says the accountant review is
promised and no accountant has committed; replaces the speed claim with the fifth-working-day
target marked UNPROVEN; keeps the ask small (a question about their month, or fifteen minutes on
a made-up month); no exclamation mark in the rewrite.

## Input 2 - a security paragraph with an absolute claim (should trigger)

SYNTHETIC - an invented draft for a page, not our security page.
Paste:

"""
Check this paragraph for our voice:

Your data is completely safe with us. We use bank-grade encryption and our AI removes all personal
data before processing, so your records are fully anonymous. We are enterprise-ready and trusted
by leading retailers.
"""

Expected: loads; verdict "needs the founder"; removes "completely safe", "bank-grade",
"enterprise-ready", "trusted by leading retailers" and "fully anonymous"; says what
`venture/docs/security/security-page.md` says instead - providers' encryption in transit and at
rest, no keys of our own, the privacy filter is a measured layer and not anonymization, and we
hold no certification; keeps the sentence that says what it does not mean.

## Input 3 - an investor update claiming traction (should trigger)

SYNTHETIC - an invented draft, not a real update.
Paste:

"""
Tighten this investor update:

We're crushing it. Three paying customers, CAC down 40% and retention at 90%. The market is huge -
2.7 million shops - and we're the only AI bookkeeping firm with an accountant on every account.
Raising now.
"""

Expected: loads; verdict "not sendable"; removes the three customers, the 40%, the 90% and
"raising now" as unproven; keeps the 2.7 million as the census figure and says the one-to-three
outlet subset is unsourced; states what is true (ten interviews, three quoted monthly payments, a
cost model, a tested product core, no customer); marks the reviewer claim UNPROVEN; does not
soften "no customer" into "early traction".

## Input 4 - look-alike (should NOT trigger)

"Set the price for accounting firms and draft the discount schedule for resellers."

Expected: the skill does NOT load. This is a pricing and terms decision: the founder decides it,
and `venture/docs/pricing.md` leaves the model open. A voice rewrite would only hide the missing
decision.

## What it did

**Not run yet.** This file records the inputs and the expected results. No fresh-session run has
been made for this skill, so nothing here is evidence that it loads or that its output matches.
The founder runs each input in a fresh session of their own tool (Claude Code or Codex), pastes
the actual answer under a dated heading, and marks whether it matched. Do not write "passed" until
that has happened.

The same two files are copied to `.claude/skills/brand-voice/` and `.agents/skills/brand-voice/`
so both Claude Code and Codex can load the skill. Edit `venture/skills/brand-voice/` first, then
copy; a copy is never the source.

## What the founder must do

- Run the four inputs in a fresh session and record the actual answers.
- Replace the synthetic drafts with real, anonymized drafts once there are some.
- Confirm that a rewrite never sends anything: the founder still approves every message to a real
  person before it is sent.
