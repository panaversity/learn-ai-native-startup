---
format: 2
name: ledger-desk-ksor
title: Ledger Desk Rules
description: The approved bookkeeping rules of Ledger Desk, kept so that drafts never reach the AI Worker and every answer cites the rule and version it uses.
toolchain:
  requires: ">=0.0.61"
  scaffolded: "0.0.61"
# `database.dsn_env` names the environment variable holding your Postgres DSN -
# never the DSN itself, which belongs in .env (git-ignored). `npm run dev` and
# `npm run build` do not read it; it is only needed for the served MCP rung.
database:
  dsn_env: KSOR_DB_URL
---

This record is authoritative for the bookkeeping rules and procedures of Ledger
Desk: how a bank line, receipt or payment is classified, what a month's close
requires, and what must be asked instead of guessed. It does not cover the
product's code, its architecture or its customer records.

Only documents a person has approved are admitted to a machine surface. A draft
is visible when reviewing the record, and reaches no AI Worker. Each rule
names its source, and any answer that uses it cites the document and its
version. When a rule and a customer's own records disagree, the records win.

Domain rules here are drafts until a qualified accountant signs them. The
sources are mostly illustrative of the reasoning (IFRS and US federal tax
material); Pakistani tax treatment must be confirmed by a qualified
professional against the Income Tax Ordinance 2001 and related law.
