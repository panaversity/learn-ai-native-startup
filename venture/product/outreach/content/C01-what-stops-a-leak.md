---
id: C01
segment: accountant
due: 2027-01-08
claims:
- the database itself keeps each shop's records apart | product/migrations/001_core.sql
- A test tries to reach the neighbour's books on every change | product/test/cross-tenant/walls.test.ts
- No independent person has reviewed our code yet | docs/security/security-page.md
---
# "Can another shop see my client's books?"

It is the first thing an accountant should ask, so here is our whole answer.

In CloseBook, the database itself keeps each shop's records apart. If our own program asks for the wrong shop, it gets nothing back. A test tries to reach the neighbour's books on every change, and a change that lets it through fails our checks.

What we can't tell you yet: No independent person has reviewed our code yet. When somebody has, we will say who, and what they found.

Which question did we leave out? Tell us, and we will answer it here.
