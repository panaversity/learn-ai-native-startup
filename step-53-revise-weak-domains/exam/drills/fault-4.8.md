# Fault Drill 4.8 (safe local simulation)

- Setup: throwaway local fault file (no branch, no deploy) with symptom "viewer can delete via MCP, restart loses state, company_id/api_key in args, drift from worker".
- Founder diagnosis: correct.
  - Faults: missing server-side role check, in-memory session state, api_key/company_id taken as tool args, copied/drifted implementation, vague tool metadata.
  - Risk: unauthorized/destructive actions, cross-tenant access, credential leakage, restart breakage, inconsistent behavior.
  - Fix: enforce role from verified session, derive company from trusted context, keep secrets server-side, stateless/durable design, one shared governed tool implementation, clear typed schema/annotations.
- Cleanup: throwaway fault folder deleted after drill.
