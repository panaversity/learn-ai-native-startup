# Step 47: enterprise ready

**Done when:** a larger firm's people can sign in with their own provider and reach only their own company, try us in a sandbox, and get papers that promise nothing we haven't measured.

**Status:** built and tested here. Nothing is deployed, no real identity provider was tried, and no buyer was talked to.

## What was done

- **Single sign-on** by OpenID Connect and SAML, set up by an owner at `/sso`: `venture/product/docs/sso.md`.
- **A sandbox** with a made-up bakery that starts again each night: `venture/product/docs/sandbox.md`. The demo's script: `venture/docs/enterprise/demo.md`.
- **For buyers:** gap analysis, support playbook, service levels, data protection, in `venture/docs/enterprise/`.
- **For customers:** `venture/docs/product/`, checked against the code.

**Not read:** the SSO plugin's website can't be opened from where the AI works. It read the installed package's source.

## Tests

`test/enterprise/`: 21. A made-up provider signs in people of its own domain, and is refused for another company's owner, a stranger, a subdomain, and a person who is in two companies. SAML: changed, unsigned, old, repeated, and meant for another service or company. The sandbox: a reset leaves a neighbour untouched, and refuses a real shop. The whole cross-tenant suite passes.

## What surprised us

- The library lets any company's provider name any email address, unless we add our own check. With accounts found by email, that would have opened other companies' books.
- A domain check alone isn't enough: somebody can be in two companies with one address.
- Our measurements support **no** contract promise. The load test is good news, and still not a service level.

## Tenant isolation

- A person from one company's provider can only join that company. The tests above try the ways around it.
- The database allows a proven domain once, and one provider for each company.
- The sandbox is a company like any other. The database refuses to empty one without the mark, and our program can't set the mark.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Single sign-on | 7 | Tests for each attack we thought of. No real provider, and its secret isn't encrypted by us |
| Sandbox | 8 | Tested, not deployed |
| Honest service levels | 9 | Each line says what supports it |
| Gap analysis | 4 | General knowledge. No talk with a prospect |

## Open, and only the founder can do it

- [ ] Talk to larger prospects, and correct `gap-analysis.md` from anonymized notes
- [ ] Decide which larger customers we want now, and what we promise
- [ ] Try SSO with a free developer account of an identity provider
- [ ] Read the plugin's own documentation page
- [ ] The mock procurement call, and what stalled it
- [ ] A lawyer for the terms and the data-processing agreement
- [ ] The ten practice questions, without AI: score and missed domains
- [ ] What you would do differently

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
