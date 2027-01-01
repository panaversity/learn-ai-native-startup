---
type: Policy
title: "Match only the exact amount"
description: "Rule 1 of 20: match only the exact amount."
status: stable
order: 1
sources:
  - id: expert
    resource: "The expert's written answer to rule 1 of the rules sheet, 28 December 2026"
    title: "The expert, from practice or experience"
generated:
  by: process:ai-cofounder
  at: "2026-12-28T11:46:29Z"
ksor:
  owner: human:expert
  audience: [public]
  approval: { by: "human:expert", at: 2026-12-28T12:40:32Z }
---

Match a bank line to a document only when the amount equals the document's open balance exactly. A fee or a part payment goes to a person.[^expert]

**Example (made up):** 971.00 comes in for an invoice of 1,000.00: ask.

[^expert]: The expert gave the source as practice or experience.
