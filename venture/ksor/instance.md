---
format: 2
name: ledger-desk-ksor
title: "Ledger Desk: the rules of the work"
description: The bookkeeping rules Ledger Desk follows for owner-run kiryana shops, in the founding partner's words, admitted only once the partner approves each one.
toolchain:
  requires: ">=0.0.61"
  scaffolded: "0.0.61"
# `database.dsn_env` names the environment variable holding your Postgres DSN —
# never the DSN itself, which belongs in .env. It is filled in because naming a
# variable costs nothing and needs no database: `npm run dev` and `npm run build` do
# not read it, and the value only has to exist when you climb to the served
# rung. To climb: copy .env.example to .env and set KSOR_DB_URL, then
# `npm run provision` once (schema + grant), then `npm run refresh` to PUBLISH the
# record, then `npm run serve`. Serving does not publish — that is deliberate, and
# skipping refresh serves nothing.
# Nothing else here is required:
# `embedding:` already defaults to Gemini at 1536 dimensions, and leaving
# `retrieval:` out starts you with the abstention gate off and honest about it
# (turn it on afterwards with `ksor calibrate`, once the record is serving).
database:
  dsn_env: KSOR_DB_URL
# Where agents reach this record's MCP surface, and the semver it publishes as.
# Both go into /.well-known/mcp/server.json, the document an agent reads to
# DISCOVER this record instead of being told the URL. Leave mcp_url out until
# the server is actually published: an invented URL is worse than none.
# mcp_url: https://records.example.com/mcp
# version: 0.1.0
---

This record is authoritative for how Ledger Desk keeps the books of an
owner-run kiryana shop: which entries are made, how a payment is classed as
business or personal, how udhaar and supplier dues are kept, and when the
worker must ask the owner instead of deciding. It does not cover tax rates,
tax filing or legal advice.

Every rule here is in the founding partner's words, with an anonymized example
and a source. A rule reaches an AI Worker only after the founding partner
(`human:expert`) approves it; until then it is a draft and nothing may cite it.
The partner is an experienced bookkeeper, not a qualified accountant: a rule a
customer relies on also needs a qualified accountant's (CA, ACCA or ICMA)
signature, recorded in the rule.

When a model's memory, a chat message or a slide disagrees with this record,
this record wins. When this record is silent, the worker asks the owner; it
never guesses.
