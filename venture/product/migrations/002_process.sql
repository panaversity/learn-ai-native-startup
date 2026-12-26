-- The monthly close as a process: matters, their case files, and events in and out.

ALTER TABLE companies ADD CONSTRAINT plain_id CHECK (company_id ~ '^[a-z0-9-]{1,40}$'); -- it is part of process names
ALTER TABLE open_documents ADD COLUMN account text NOT NULL DEFAULT 'unsorted'; -- where a payment of it is booked

-- A receipt is recorded once, unless a person approved a second one.
ALTER TABLE receipts ADD COLUMN repeat_approved boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX receipt_file_once ON receipts (company_id, sha256) WHERE NOT repeat_approved;
CREATE UNIQUE INDEX receipt_details_once ON receipts (company_id, lower(trim(supplier)), date, amount, currency) WHERE NOT repeat_approved;

-- A document is settled by one payment.
ALTER TABLE entries ADD COLUMN document_id text;
CREATE UNIQUE INDEX document_settled_once ON entries (company_id, document_id);

-- One matter is one shop's month. Its history is in case_records; this row is only where it stands.
CREATE TABLE matters (
  company_id text NOT NULL REFERENCES companies,
  matter_id  text NOT NULL, -- the month, such as 2026-11
  member_id  text NOT NULL,
  run        int NOT NULL DEFAULT 1, -- a month that was sent back is prepared again as the next run
  status     text NOT NULL CHECK (status IN
    ('starting', 'matching', 'waiting_owner', 'waiting_review', 'posting', 'closed', 'sent_back', 'expired', 'stopped', 'needs_person', 'failed')),
  PRIMARY KEY (company_id, matter_id)
);

-- The case file. The app adds and reads. A correction is a new record that names the old one.
CREATE TABLE case_records (
  company_id  text NOT NULL,
  record_id   bigint GENERATED ALWAYS AS IDENTITY,
  matter_id   text NOT NULL,
  record_key  text NOT NULL, -- so a step that runs again writes one record
  kind        text NOT NULL CHECK (kind IN ('episode', 'claim', 'decision')),
  origin      text NOT NULL CHECK (origin IN ('observed', 'confirmed', 'reported', 'inferred')),
  source      text NOT NULL, -- who or what it came from
  topic       text NOT NULL,
  body        text NOT NULL,
  evidence    text, -- a reference to the door's record, a question or an event, never a copy
  rules       jsonb NOT NULL DEFAULT '[]',
  supersedes  bigint,
  happened_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, record_id),
  UNIQUE (company_id, record_key),
  UNIQUE (company_id, supersedes),
  FOREIGN KEY (company_id, matter_id) REFERENCES matters,
  FOREIGN KEY (company_id, supersedes) REFERENCES case_records
);

-- Our events, written in the same transaction as the change they tell of.
CREATE TABLE events_out (
  company_id text NOT NULL REFERENCES companies,
  event_id   text NOT NULL,
  type       text NOT NULL,
  payload    jsonb NOT NULL,
  sent_at    timestamptz,
  PRIMARY KEY (company_id, event_id)
);

-- Events we took in, ours and others', so that each is acted on once.
CREATE TABLE events_in (
  company_id text NOT NULL REFERENCES companies,
  source     text NOT NULL,
  event_id   text NOT NULL,
  handled_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, source, event_id)
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['matters', 'case_records', 'events_out', 'events_in'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY one_company ON %I
      USING (company_id = NULLIF(current_setting(''app.company_id'', true), ''''))
      WITH CHECK (company_id = NULLIF(current_setting(''app.company_id'', true), ''''))', t);
    EXECUTE format('GRANT SELECT, INSERT ON %I TO app_worker', t);
  END LOOP;
END $$;
GRANT UPDATE (run, status, member_id) ON matters TO app_worker;
GRANT UPDATE (sent_at) ON events_out TO app_worker;

-- The one table the schedule reads across companies. It holds IDs and a day, and nothing about a shop.
CREATE TABLE close_schedule (
  company_id text PRIMARY KEY REFERENCES companies,
  member_id  text NOT NULL,
  close_day  int NOT NULL CHECK (close_day BETWEEN 1 AND 28)
);
ALTER TABLE close_schedule ENABLE ROW LEVEL SECURITY;
ALTER TABLE close_schedule FORCE ROW LEVEL SECURITY;
CREATE POLICY read_all ON close_schedule FOR SELECT USING (true);
CREATE POLICY change_own ON close_schedule FOR INSERT WITH CHECK (company_id = NULLIF(current_setting('app.company_id', true), ''));
GRANT SELECT ON close_schedule TO app_worker;
