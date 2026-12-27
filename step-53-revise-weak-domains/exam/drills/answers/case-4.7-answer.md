# Sealed Answer — Case 4.7

## Flaw (objective 4.7)
Tenant comes from input/model-reachable request body, not verified sign-in. No Better Auth/org resolution. No forced RLS; app connects as owner role that can bypass policies. Tenant isolation missing across stores (DO naming not company-scoped, R2 not tenant-prefixed, logs leak personal data across tenant boundary).

## Why it matters
Any user/model can access another clinic's data (cross-tenant leak). Owner DB role defeats any future RLS. Shared DO/R2/logs create cross-tenant collisions and privacy breaches.

## Fix
- Use Better Auth + organization plugin; resolve user/company/role once per request in tenant module.
- Take company from signed-in session/assignment only; never from body/input/model.
- Enforce forced RLS on Neon; set company per transaction (`set_config`); connect with least-privilege role that cannot bypass RLS.
- Isolate every store: company-scoped DO IDs, tenant-prefixed R2 keys, tenant-scoped caches/queues/logs; no personal data in logs unless required.
- Prove with cross-tenant tests across rows/DO/R2/logs/caches and deletion lineage.

## Harmless detail
UI hiding company picker does not enforce security.

## Step/key concept reference
Steps 5, 20, 30: tenant from sign-in, Better Auth orgs, forced RLS + set_config + non-bypass role, isolation in every store.
