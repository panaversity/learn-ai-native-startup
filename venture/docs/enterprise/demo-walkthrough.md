# Demo walkthrough (step 47)

The demo runs on the **sandbox shop** (made-up data, reset every night at 12:30 AM Karachi). Setting it up once, on production: create an organization whose slug starts with `sandbox-` and a made-up owner, then set `SANDBOX_COMPANY_ID` and `SANDBOX_OWNER_ID` as Worker secrets. **Not set up yet.**

Script (8 minutes):
1. "Who owes what?" in Claude: the balances from the sandbox books, each with its entries.
2. Add "Demo Customer B 200 wapas diye": the proposal waits; show that nothing is posted.
3. Answer in Claude's own confirmation form: posted once; answer again: "already posted".
4. The dashboard: today's total, who owes most, what's waiting.
5. Close: what the owner approves on the 1st, by a signed link.
6. Tenant walls: a second made-up shop sees none of this (the CI test that proves it).
