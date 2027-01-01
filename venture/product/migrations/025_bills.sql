-- Why: the owner's bill for a payment, kept beside the question that asked for it. It is a photo's fingerprint;
-- the photo is in the shop's own part of the store. The walls of `questions` cover it.
ALTER TABLE questions ADD COLUMN bill text CHECK (bill ~ '^[0-9a-f]{64}$');
GRANT UPDATE (bill) ON questions TO app_worker;
