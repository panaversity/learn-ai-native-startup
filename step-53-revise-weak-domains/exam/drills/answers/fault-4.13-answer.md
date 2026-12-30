# Fault drill 4.13 Improving the Worker Safely: the answer

> Planted by the co-founder (Claude) on 20 Dec 2026 on branch `drill/4.13`, never pushed, merged or deployed. Write your diagnosis in your notes **before** you open this file.

## What was changed

One character in `venture/product/src/learning/release.ts`, inside `checkCanary`:

```ts
// before (correct)
const worse = cur.n === 0 ? c.corrected > 0 : c.corrected / c.n > cur.corrected / cur.n;
// after (the fault)
const worse = cur.n === 0 ? c.corrected > 0 : c.corrected / c.n < cur.corrected / cur.n;
```

## What it does

The canary's "worse" test is reversed. Once the canary has its 10 answered assignments and the shop already has a release with answers:

- a canary the owner corrects **more** often than the current release is reported `ready` instead of being rolled back, so the founder can promote a worse set of name rules to every assignment;
- a canary the owner corrects **less** often is rolled back automatically as "worse", so good lessons are thrown away.

The automatic rollback still exists and still writes its reason, so the code and the audit trail look healthy. Only the direction of the comparison is wrong. (The `cur.n === 0` branch, a shop with no answered release yet, is untouched.)

## Why it is a 4.13 fault

Improving the worker safely rests on a measure fixed in advance and a canary that rolls back on it. A canary that judges in the wrong direction is worse than none: it gives false confidence and turns the safety net into a filter that keeps the bad lessons.

## The test that catches it (unchanged)

`test/learning/releases.test.ts`, "rolls the canary back automatically when the owner corrects it more often": expected `rolled_back`, received `ready`. All other tests in the file still pass, which is why one failing canary test must never be skipped or "fixed" by editing the expectation.

## The fix

Restore `>` in the comparison, run `npx vitest run test/learning/releases.test.ts`, then throw the branch away (switch back to `main` in GitHub Desktop and delete `drill/4.13`).
