-- What each job used, whether a person accepted it, and what the weekly report needs to know about a shop.

-- One ID follows a job through the worker, the Workflow, the MCP server and the logs.
ALTER TABLE assignments ADD COLUMN correlation_id text NOT NULL DEFAULT gen_random_uuid()::text;
ALTER TABLE proposals ADD COLUMN correlation_id text NOT NULL DEFAULT gen_random_uuid()::text;
ALTER TABLE jobs ADD COLUMN correlation_id text NOT NULL DEFAULT gen_random_uuid()::text;
CREATE UNIQUE INDEX one_job_per_correlation ON jobs (company_id, correlation_id);

-- When a person acted. Our reminders and the schedule aren't people.
ALTER TABLE jobs ADD COLUMN by_person boolean NOT NULL DEFAULT true;
ALTER TABLE questions ADD COLUMN answered_at timestamptz;
GRANT UPDATE (answered_at) ON questions TO app_worker;

-- A shop is counted only after the founder has seen that a real owner opened it, and set this by hand.
ALTER TABLE companies ADD COLUMN opened_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE companies ADD COLUMN counted boolean NOT NULL DEFAULT false;

-- One row per model call, per ended process, per person's decision, and per call from an AI app that did something.
CREATE TABLE usage (
  company_id         text NOT NULL REFERENCES companies,
  usage_key          text NOT NULL, -- fixed before the first try, so writing it again changes nothing
  correlation_id     text NOT NULL,
  job                text NOT NULL, -- where the work is: a message, a close or an app's call
  part               text NOT NULL CHECK (part IN ('model', 'process', 'review', 'call')),
  work               text NOT NULL, -- the kind of work, such as message, close or record_expense
  model              text,
  input_tokens       int NOT NULL DEFAULT 0, -- read at the full price
  cache_read_tokens  int NOT NULL DEFAULT 0,
  cache_write_tokens int NOT NULL DEFAULT 0,
  output_tokens      int NOT NULL DEFAULT 0,
  cost_usd           numeric(12, 6), -- what the price list says. Null: we have no price for this model
  review_minutes     int CHECK (review_minutes BETWEEN 0 AND 600), -- what the person said, if they did
  outcome            text CHECK (outcome IN ('accepted', 'corrected')),
  at                 timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, usage_key),
  CHECK ((part = 'model') = (model IS NOT NULL)),
  CHECK ((part = 'review') = (outcome IS NOT NULL)),
  CHECK (part = 'review' OR review_minutes IS NULL)
);
CREATE INDEX usage_by_job ON usage (company_id, correlation_id);
ALTER TABLE usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage FORCE ROW LEVEL SECURITY;
CREATE POLICY one_company ON usage
  USING (company_id = NULLIF(current_setting('app.company_id', true), ''))
  WITH CHECK (company_id = NULLIF(current_setting('app.company_id', true), ''));
GRANT SELECT, INSERT ON usage TO app_worker;
