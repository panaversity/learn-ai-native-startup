# Sealed Answer — Case 4.10
## Flaw (4.10)
Long work blocks chat; no task handle/status. Confirmation is just chat text, not sealed/bound to person+company+exact args. Events not company-scoped. Authority not re-checked at execution time.
## Why it matters
Timeouts, wrong-person/wrong-args confirmation, privilege escalation after role removal, cross-tenant event leaks, irreversible harm.
## Fix
Turn long work into task backed by Workflow with handle/status; send company-scoped events through Queue. Confirm irreversible actions with elicitation/sealed request state bound to person/company/arguments (two-call fallback); re-check authority when action runs.
## Harmless detail
Polite "Are you sure?" text is not a secure confirmation.
## Step ref
Step 23.