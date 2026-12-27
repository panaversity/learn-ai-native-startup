# Fault Drill 4.4 (safe local simulation)

- Setup: throwaway local fault file (no branch, no deploy) with symptom "duplicate SMS on double click/restart and interleaved actions".
- Founder diagnosis: correct.
  - Faults: in-memory state, idempotency saved after side effect, no per-conversation serialization.
  - Risk: duplicate SMS, lost dedupe on restart, inconsistent final state.
  - Fix: one Durable Object per conversation/identity, serialize actions, persist idempotency key before side effect, reuse durable result (`api.memo()`/durable step), reconcile uncertain outcomes.
- Cleanup: throwaway fault folder deleted after drill.
