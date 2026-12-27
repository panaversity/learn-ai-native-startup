# Fault Drill 4.5 (safe local simulation)

- Setup: throwaway local fault file (no branch, no deploy) with symptom "duplicate billing events + duplicate workflow IDs on webhook retry; spike overload".
- Founder diagnosis: correct.
  - Faults: no idempotency/unique key, random workflow ID per retry, direct billing call instead of outbox+queue.
  - Risk: duplicate records/workflows/events, overload, DB-vs-billing inconsistency.
  - Fix: stable workflow ID from business identity, idempotent insert/constraint, write outbox event in same transaction, deliver via Queue with idempotent consumer.
- Cleanup: throwaway fault folder deleted after drill.
