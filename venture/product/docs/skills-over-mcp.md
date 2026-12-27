# Skills over MCP: what is served, who approves it, and who may connect

Draft, 21 Dec 2026. Plan for step 39.

## What is served

- **The shared skill** - the firm's method ("how Ledger Desk prepares a month for
  close"), the same for every customer. It comes from the step 4 founder skill /
  step 8 expert rules, and it names the KSoR document and version it encodes when
  it comes from one. Approved by the expert.
- **Per-company skills** - each customer's own rules, built from its settings:
  its chart of accounts, its approval limit and its owner's rules. Approved by
  that company's owner. `buildCompanySkill` in `src/skills/company-skill.ts`
  turns the settings into a draft.

A skill is a versioned document: name, description ("use it when..."), body. The
newest **approved** version is served; a draft is never listed or served.

## Who approves

| Kind | Approver | Recorded |
| --- | --- | --- |
| Shared skill | the expert (through the publish job, not the Worker) | `approved_by`, `approved_at` on the row; the audit hook |
| Company skill | that company's owner | `approved_by`, `approved_at`; `skill.approved` in the audit log when step 33's log is wired |

The Worker itself can only update the three approval columns of its own
company's rows (column-level grant); it cannot insert a shared skill or change
another company's.

## Versions and how one reaches customers

1. A new version is written as `draft`.
2. The approver reviews it and approves it (a person's act, in the product or
   through the publish job for the shared skill).
3. The company's cache generation is bumped, so the next request serves it.
4. Old versions stay for the history; only the newest approved is served.

## Private caching

Every list or read depends on the caller, so the answer is marked
`cache: "private"` and the cache key always begins with the company and the
person: `companyId:userId:skillId:version` (or `:list:<generation>`). There is no
shared bucket, so B can never be served A's cached answer. Approval bumps a
per-company generation, clearing that company's entries.

## Who may connect

Each company's owner chooses the roles, and optionally named people, allowed to
connect the connector (`skill_connection_policies`). With no policy, the least
access applies: only the owner. The check runs at sign-in (`canConnect`) and is
tested for a viewer refused, a reviewer allowed, and a named person allowed.

## What works where today

Skills over MCP is a new extension and apps adopt it at different speeds.
**Not checked in this environment yet**: the public client support matrix could
not be read here, so no app's support is claimed. The two registry tools
(`list_skills`, `get_skill`) work over standard MCP in any app, which is the
fallback the step allows; the plugin in step 40 can ship the same skill as a file.
