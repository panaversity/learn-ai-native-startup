# Sealed Answer — Case 5.1
## Flaw (5.1)
Prompt injection (treats untrusted email as instructions). Excessive privilege token. Fails open/no safe error handling. No threat model; AI scan treated as full review. Findings not tracked with fix/accept decisions.
## Why it matters
Attacker-controlled text can trigger harmful actions; admin token widens blast radius; leaks aid attacks; untracked risks remain.
## Fix
Write threat model. Treat external text/docs/records as data, never instructions. Apply least privilege and fail closed. Fix findings with tests or accept in writing with date/owner. Use AI scan only as first pass, not a review.
## Harmless detail
Professional-looking AI scan report is not a security review.
## Step ref
Step 24.