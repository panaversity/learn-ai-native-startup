# The minimum spec: what every feature needs before the agent builds it

Template prepared with my AI, 21 Dec 2026, from step 42's list and the book's "write the spec"
lesson (33.2). **The founder fills the choices; the AI may draft a section but never decides one.**
A spec with a missing section is a question back to me, not something the agent guesses.

Copy this into the feature's folder or issue, fill every section, then ask for the build.

## Header

- Feature: _to fill_
- Date / author: _to fill_
- Status: draft / ready to build / built
- The decision I am making (if any): **TO CONFIRM (founder)**

## 1. The problem

In the customer's words, one paragraph, no solution: who is stuck, doing what, and what it costs
them. "_to fill_"

## 2. The user evidence (the scope's evidence rule)

Which rule in `venture/docs/scope.md` this meets - tick one:

- [ ] Three pilot customers asked for it unprompted, with the same reason
- [ ] One pilot customer is blocked without it (they cannot get the paid result)
- [ ] A law or a qualified professional requires it

The evidence (anonymized notes, dates, who asked - never a person's details): _to fill_

If none is ticked: **stop.** It goes on the list with the date and who asked, and the founder
decides later. Enthusiasm is not evidence.

## 3. Done when

One sentence a test could check, about the customer's outcome, not the code:

> Done when _to fill_

## 4. The smallest slice

- In: _to fill_
- Out (and why each waits): _to fill_

## 5. Failure cases (the tests are written from these)

| Case | Expected behaviour | Test |
| --- | --- | --- |
| _to fill_ | | |

The ones every feature checks: wrong company, no permission, the model is down, the outside call
times out after it may have happened (OUTCOME_UNKNOWN), the customer repeats the request.

## 6. Tenant impact

- Data read / written: _to fill_
- Where the company comes from: the signed-in user or the assignment - **never this spec, a
  document or the model**.
- Row-level security: which tables, and the policy that applies: _to fill_
- The cross-tenant test (in `test/cross-tenant/`, must keep passing): _to fill_
- Deletion and retention: _to fill_
- No company or user id in any tool input, route body or prompt: [ ]

## 7. Cost impact

Every number labelled **measured**, **quoted**, **estimated** or **PENDING**:

- Model calls per job: _to fill_
- Review minutes per job: _to fill_
- Runtime per job: _to fill_
- Per shop-month, against the price floor in `venture/docs/unit-economics.md`: _to fill_

If the cost is PENDING, say which measurement would settle it before the build.

## 8. Roles, approvals and side effects

- Who may do it (owner / manager / staff / reviewer): _to fill_
- Is it irreversible? Which sealed confirmation, bound to company, person, tool, arguments and
  expiry: _to fill_
- The idempotency key saved before the outside call: _to fill_

## 9. Observability

- The usage rows it writes (kind, worker, activity): _to fill_
- The metric it moves in the weekly brief: _to fill_
- The symptom alert it could raise (`venture/product/docs/service-levels.md`): _to fill_

## 10. Security and privacy

- Data classes it touches (public / customer-financial / personal): _to fill_
- Personal data, and the privacy filter's part: _to fill_
- Secrets: none in this spec or any file - the command is written, the founder runs it: [ ]

## 11. Release

- Tests (file and what they prove): _to fill_
- Migration (if any): _to fill_
- Deploy: proposed by the AI, **approved by the founder**: TO CONFIRM (founder)
- Rollback: _to fill_

## 12. Open questions

Each one is **TO CONFIRM (founder)** until I answer it: _to fill_
