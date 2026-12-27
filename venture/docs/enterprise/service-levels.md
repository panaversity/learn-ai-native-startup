# Service levels offered to enterprise customers

Drafted with my AI (22 Dec 2026). This is a proposal until a contract signs it, and every number
below must be backed by a measurement before it is offered. Today the only measurements are the
staging Worker and the step 35 service-level machinery; there is no production history yet, and
this file says so rather than borrowing a competitor's numbers.

The internal promises and their evaluator are in `venture/product/docs/service-levels.md`. This
page is the customer-facing version.

## The levels

| # | The promise | Proposed target | Backed by | Status |
| --- | --- | --- | --- | --- |
| 1 | The connector and API are available | 99.5% per calendar month, business hours excluded from the measurement window until support hours are set | Staging checks only | **Not yet measured** - do not offer a number yet |
| 2 | The monthly close finishes | 99% of closes finish by the fifth working day | The step 35 evaluator (`evaluateServiceLevels`) on usage rows | The rule is tested; no production rows exist |
| 3 | An approval is answered | 95% of approvals are answered within one business day | The evaluator, `approvals-failing` | Rule tested; no production rows |
| 4 | Support first response | Sev 1: 1 business hour; Sev 2: 1 business day; Sev 3: 2 business days | `venture/docs/enterprise/support-playbook.md` | A commitment I control, not a measurement |
| 5 | Data durability | No acknowledged record is lost; a point-in-time restore is tested quarterly | The restore drill (template today) | **Not yet proven** - run the drill before promising |
| 6 | Planned maintenance notice | 3 business days, outside business hours | Process | Commit today |

## What happens if a level is missed

Proposed remedy for a contract, not yet offered: a service credit against the next invoice, for the
months a level is missed - a small percentage of the monthly fee, rising with how many consecutive
months, and capped at one month's fee. It is deliberately modest: the remedy is not the point; the
notice and the fix are. A customer whose work was lost gets a human conversation, not only credits.

## How each is measured

- **Availability:** an external check every minute against `/health` and one authenticated read;
  a month's minutes minus downtime over the month's minutes. A planned window counts as downtime
  only if it was not announced.
- **Closes on time:** the usage rows for close jobs, as the evaluator computes them (first row to
  last row, fifth working day, holidays as an option). Its limit is written there: a close that
  starts late in a later month looks late, which is the safe direction.
- **Approvals:** the review rows, as the evaluator computes them.
- **Support:** the shared mailbox's timestamps.
- **Restores:** the drill record in `venture/product/docs/restore-drill.md`, dated and signed by me.

## What is not promised

- No 100% uptime. No service can promise it and buyers know it.
- No resolution time for a fault: the update cadence is promised (support playbook).
- No promise for a customer's own network, device or identity provider.
- No data-residency commitment: the product runs in one region today (gap analysis S6).
- No compliance certification. A SOC 2 report is a goal, not a claim (`venture/docs/security/framework-review.md`).

## Before this page is shown to any customer

1. The restore drill run, with its record.
2. A month of availability checks.
3. The support hours and time zone chosen.
4. A lawyer's read of the remedy wording.
5. The founder's sign-off of each number, logged in the decision log.
