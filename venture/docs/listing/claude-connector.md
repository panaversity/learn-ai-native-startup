# Listing package: Claude connector directory (draft)

Rules read by the co-founder on **16 Dec 2026** from [Connector pre-submission checklist](https://claude.com/docs/connectors/building/review-criteria) and [Submit a connector](https://claude.com/docs/connectors/building/submission). **The founder re-reads them on the day she submits** and updates the date.

## Listing text (draft, hers to edit)

- **Name:** Ledger Desk
- **Short description:** Keep a small shop's udhaar (credit) book: record what customers take and pay back, confirmed by the owner, and see who owes what.
- **Long description:** Ledger Desk keeps the udhaar book for small shops. Tell Claude "Customer took 500 on credit" and Ledger Desk prepares the entry; it is posted only after the owner says it is right, in Claude's own form. Ask who owes what, see today's list or a dashboard; every number comes from the shop's own books. Each shop sees only its own books. Ledger Desk does not move money, lend, or give tax advice.
- **Links:** privacy notice and security page (from step 33: `venture/docs/privacy-notice.md`, `venture/docs/security/security-page.md`), published on a public page before submitting.

## Checklist (from the rules above)

| Rule | Status |
| --- | --- |
| Separate read and write tools; no catch-all API tool | Met (each tool does one thing) |
| Every tool has a `title` and the applicable hints | Met, tested (`test/plugin/plugin.test.ts`); `propose_udhaar` corrected to not read-only on 16 Dec |
| Names 64 characters or fewer; descriptions match behaviour; no prompt-injection patterns | Met, tested for names; descriptions to be re-read by her |
| Useful errors, not "Internal Server Error" | Mostly: refusals say why; a database failure still returns a plain 500 (the one-off staging 500 on 16 Dec) |
| Server calls only our own APIs; domain matches our service | The URL is `*.workers.dev`; a domain of our own is better before submitting (open) |
| Not a money-transfer connector | Met: it records credit, it never moves money |
| Test credentials for a **fully populated** account | To do: a made-up "Review Shop" in production with made-up customers, owner login created by her; never a real shop |
| Public documentation | To do: one help page (can be `customer-setup.md` published) |
| OAuth sign-in a client can discover (protected-resource metadata, dynamic client registration, PKCE) | Built 16 Dec with Better Auth's `@better-auth/mcp` plugin; tested end to end in `test/auth/oauth-flow.test.ts` (in PGlite, not yet against a real Claude) |
| Tested in MCP Inspector and as a custom connector in Claude | To do (her screenshots, after the OAuth deploy) |

Tenant isolation: the reviewers' account is a made-up shop; it can see only itself (forced row-level security, tested in CI).
