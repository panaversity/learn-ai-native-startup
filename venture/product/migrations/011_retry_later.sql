-- A message that can't be sent is tried again later and later, so that it never keeps others waiting.
-- A constant default doesn't rewrite the table, and the code that runs today ignores both columns.
ALTER TABLE outbox
  ADD COLUMN tries       int NOT NULL DEFAULT 0,
  ADD COLUMN next_try_at timestamptz NOT NULL DEFAULT '-infinity';
GRANT UPDATE (tries, next_try_at) ON outbox TO app_worker;
