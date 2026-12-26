---
format: 2
name: closebook
title: CloseBook rules
description: The bookkeeping rules a qualified accounting expert has approved for CloseBook.
toolchain:
  requires: ">=0.0.71"
  scaffolded: "0.0.71"
# `database.dsn_env` names the environment variable holding your Postgres DSN —
# never the DSN itself, which belongs in .env. It is filled in because naming a
# variable costs nothing and needs no database: `pnpm dev` and `pnpm build` do
# not read it, and the value only has to exist when you climb to the served
# rung. To climb: copy .env.example to .env and set KSOR_DB_URL, then
# `pnpm provision` once (schema + grant), then `pnpm refresh` to PUBLISH the
# record, then `pnpm serve`. Serving does not publish — that is deliberate, and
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

This record is authoritative for how CloseBook keeps the books of independent
retailers with one to three shops: matching bank lines to documents, sorting
business and personal costs, and closing the month.

It does not cover tax advice, payroll law or any one customer's records. When a
question is outside these rules, say that the record doesn't cover it and send
the question to a person. Never fill the gap from memory.

Every rule here was approved by the expert (`human:expert`). A draft is not a
rule, and it reaches no one.
