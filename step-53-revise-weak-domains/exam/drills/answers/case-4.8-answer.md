# Sealed Answer — Case 4.8
## Flaw (4.8)
MCP copy drifts from worker; not stateless; poor tool design (vague name/description/schema/annotations/errors); auth/company taken from tool args instead of OAuth/sign-in context.
## Why it matters
Drift causes security/behavior mismatch. Stateful server breaks on Workers/restarts. Bad tool contracts cause wrong calls. Args leak credentials/tenant and allow spoofing.
## Fix
Serve stateless MCP at `/mcp` in same Worker using `createMcpHandler`; share one tool definition/registry. Design tools with clear names/descriptions, tight schemas, honest annotations, actionable errors. Use OAuth/Better Auth so each call carries verified person/company/role; never take company/api key as tool business args.
## Harmless detail
Fast local response doesn't mean safe or correct.
## Step ref
Step 21.