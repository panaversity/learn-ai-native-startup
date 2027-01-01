# Releases of what the worker learned

Two things can change how the worker behaves. Each has its own way in and its own way back.

| | One shop's lessons | What every shop shares: instructions, tools, rules, code |
| --- | --- | --- |
| A release is | a row in `releases`: a number, and a manifest that never changes | a commit, deployed as one version of the Worker |
| Tried first | on one job in **10** of that shop | on staging, then for one shop: a new version of a worker (`platform.md`) |
| Taken back | `npm run learning -- rollback --company <shop>` | `npm run rollback -- production`, and `runbook.md`, chapter 5 |

The manifest names the lessons word for word, how each did in the gate, who approved it, and which instructions, workers and rules were shared when it was made.

**The numbers are the AI's proposal. The founder hasn't accepted them yet.** They stand in `CANARY`, in `src/learning/releases.ts`.

## The states

- **A lesson:** proposed, gated, approved, released, retired. Or refused by code, or failed at the gate.
- **A release:** canary, current, replaced. Or rolled back, by code or by the founder.

## How a canary ends

1. `npm run learning -- release --why "..."` makes the next release from all approved lessons.
2. The same job always gets the same release. `compare` shows both sides since it began.
3. After **5** judged jobs, code looks every ten minutes. If **20** in a hundred more of them were corrected than of the rest, code takes it back and rings (`worse_release`).
4. `promote` runs the privacy canaries on this computer and looks at each lesson again. It gives the release to every job only if both pass, there are enough judged jobs, and it does no worse. **Code never promotes.**

## What the rule misses

- **It needs time.** A shop with thirty messages a month has three in the canary, and few are judged. Five judged jobs can take months. For so small a shop the gate is the real test, and the canary only a net.
- Five jobs can be chance. One in five corrected is already "worse" than none.
- It counts only what a person judged. An answer that is wrong and that nobody noticed counts as nothing.
- One chat can have jobs of both kinds, and the model remembers what it was told earlier in it.
- Cost isn't part of the rule. `compare` shows it.
