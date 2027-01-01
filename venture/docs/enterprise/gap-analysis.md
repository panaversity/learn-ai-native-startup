# What a larger customer would ask for

**Drafted by the AI on 2026-12-25 from general knowledge of how firms buy, and from our own code. Nobody has had a talk with a larger prospect yet,** and no public tender was opened. So the order is a guess. After each real talk, correct it from anonymized notes.

## Three target accounts, by kind

| | A: a bookkeeping firm | B: a retail chain | C: a franchise |
| --- | --- | --- | --- |
| Size | 5 to 50 staff, 50 to 500 small shops as clients | 10 to 50 shops, one finance team | 20 to 200 owners under one name |
| Who signs | A partner | Head of finance, with IT and a lawyer | The franchisor recommends, each owner signs |
| Why they would | More shops for each accountant | A faster close with fewer people | The same reports from every owner |
| **Does the product fit today?** | **Mostly.** Each client is a shop, the firm's accountants are reviewers | **No.** One shop has one set of books: no consolidation, no approval levels | Partly. Each owner alone, with no view for the franchisor |

**The AI's advice: only A, for now.** It is also our way to the beachhead. B needs another product. Don't sign a multi-year contract that promises it.

## What they ask, and what we have

| Asked by | What | A | B | C | We have |
| --- | --- | --- | --- | --- | --- |
| Security | Answers to a questionnaire | yes | yes | yes | A draft: `../security/questionnaire.md` |
| Security | SOC 2 report or ISO certificate | maybe | **yes** | maybe | **Gap.** Only a map: `../security/framework-review.md` |
| Security | A test by an outside firm | maybe | yes | maybe | **Gap.** Not even a second reader yet |
| Security | Sign-in with their own provider | yes | yes | no | Built, never tried with a real provider: `../../product/docs/sso.md` |
| Security | People removed automatically (SCIM) | maybe | yes | no | **Gap** |
| Security | Who did what, for them to export | yes | yes | maybe | A page. **Gap:** no export of it by the customer |
| Legal | A data-processing agreement, list of subprocessors | yes | yes | yes | A list: `../security/subprocessors.md`. **Gap:** the agreement, by a lawyer |
| Legal | Where data lies | maybe | yes | maybe | **Gap.** Not chosen |
| Legal | Terms, liability, insurance | yes | yes | yes | **Gap.** Draft terms that no lawyer has read, and no insurance |
| Legal | Who answers for the accounts | yes | yes | yes | **Gap.** An accountant with a signed contract |
| Finance | A company that will exist in three years | yes | yes | yes | **Gap.** No customer and no accounts yet |
| Finance | Their data back when they leave | yes | yes | yes | Built. Never done for a customer |
| Operations | Service levels with a remedy | yes | yes | maybe | **Gap.** Proposals only: `service-levels.md` |
| Operations | Support hours and a named person | yes | yes | yes | A plan for one person: `support-playbook.md` |
| Operations | Their accounting system | yes | yes | yes | QuickBooks against a stand-in only |
| Users | Try it first | yes | yes | yes | A sandbox and a script: `demo.md` |

## The plan, in the order of what blocks a sale first

| # | | Who | Before |
| --- | --- | --- | --- |
| 1 | Ten real talks with firms of kind A | founder | anything below is paid for |
| 2 | An accountant with a contract | founder | the first signed month |
| 3 | Terms, a data-processing agreement, a region, insurance | founder with a lawyer | the first contract |
| 4 | Another person reads the code. Then an outside test | founder finds them | real records |
| 5 | Two shops served for three months, with measured service | both | any promise with a remedy |
| 6 | SSO tried with a real provider, its secret encrypted | AI, with the founder's test account | the first firm that asks |
| 7 | An export of the access log, SCIM | AI | a buyer writes that it blocks them |
| 8 | An audit | founder | a contract pays for it |

**What we don't build now:** consolidation, approval levels, a franchisor's view.
