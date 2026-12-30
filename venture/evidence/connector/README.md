# The connector inside Claude and ChatGPT (staging, 16 to 17 Dec 2026)

The founder's own screenshots from the staging shop. The only customer in them is the synthetic "Test Customer". No email, account name or token is shown; the signed link in `claude-confirm-link.png` was covered before committing (it was single-use and already spent).

| File | App | What it shows | Result |
| --- | --- | --- | --- |
| `chatgpt-four-checks.png` | ChatGPT | Balances; a Rs 200 entry prepared and left "Pending approval", not posted; the day's dashboard widget; no other shop's data | 4 of 4 passed |
| `claude-four-checks-before-fix.png` | Claude | Balances, the day's list and the other-shop refusal passed; confirming failed with "Cannot request input 'confirm'" (Claude shows no yes/no form) | 3 of 4; the fault led to the per-entry link |
| `claude-waiting-entry.png` | Claude | "intezar wali entries dikhao": the Rs 200 entry is waiting for the owner, not counted in the balance | Passed |
| `claude-confirm-link.png` | Claude | After deploy cb5b7f9: confirming gives a signed link for that one entry; the owner opened it, signed in, pressed Haan; then no entries are waiting and the balance is Rs 1,300 | Passed |
| `claude-link-reused-refused.png` | Browser | Opening the same link again: "this entry is not waiting any more (already answered)" | Passed: nothing posted twice |

Timing from the Worker's log (founder's run, 16 Dec): about 4 s for each listing call, 5 to 13 s for each tool call.
