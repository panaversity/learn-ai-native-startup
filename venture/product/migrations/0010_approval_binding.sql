-- Step 38 / review fix: an approval is bound to the exact command it authorises.
-- command_hash: the hash of the entries the reviewer saw; expires_at: when it stops counting;
-- consumed_at: it is used once. approved_by = 'requested' means nobody has approved yet,
-- 'claimed' means the approve path is in flight.

alter table door_approvals add column if not exists command_hash text;
alter table door_approvals add column if not exists expires_at timestamptz;
alter table door_approvals add column if not exists consumed_at timestamptz;
