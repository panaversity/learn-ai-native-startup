# Fault Drill 4.10 (safe local simulation)

- Setup: throwaway local fault file (no branch, no deploy) with symptom "chat timeout, wrong person can confirm, removed admin still runs, cross-company events".
- Founder diagnosis: correct.
  - Faults: long work blocks chat, confirmation not sealed/bound, no authority re-check at execution, args not bound, events not company-scoped.
  - Risk: timeout/unknown completion, unauthorized irreversible action, privilege escalation, wrong-args execution, tenant leak.
  - Fix: Workflow-backed task with handle/status, sealed single-use confirmation bound to user/company/action/args/expiry, recheck authority before execution, company-scoped events.
- Cleanup: throwaway fault folder deleted after drill.
