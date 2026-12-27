-- Step 29/25 gap: the usage row now records the worker and activity, the data class
-- and the model we fell back from. Run as the OWNER on the main branch; the Worker
-- connects as ledger_worker, whose grants below stay the same columns plus these.
-- Additive and safe to re-run.

alter table usage add column if not exists worker_id text;
alter table usage add column if not exists activity text;
alter table usage add column if not exists data_class text
  check (data_class is null or data_class in ('public', 'customer-financial', 'personal'));
alter table usage add column if not exists fallback_from text;

-- The worker keeps insert and select; no update, no delete (usage is append-only).
grant select, insert on usage to ledger_worker;
