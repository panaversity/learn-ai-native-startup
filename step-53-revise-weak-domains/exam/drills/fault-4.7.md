# Fault Drill 4.7 (safe local simulation)

- Setup: throwaway local fault file (no branch, no deploy) with symptom "acme user can query beta rows via company_id query param".
- Founder diagnosis: correct.
  - Fault: company ID taken from query param instead of verified session.
  - Risk: cross-tenant data leak (authorization failure; parameterized SQL does not solve it).
  - Fix: use session.companyId only; if admin cross-company access is needed, use a separate explicitly authorized/audited path.
- Cleanup: throwaway fault folder deleted after drill.
