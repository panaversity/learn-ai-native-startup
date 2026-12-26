-- Long work an AI app can follow: jobs, the events people get, and how a month was signed.

-- One run of a month's close. Its ID is the Workflow's, and the handle an AI app holds.
CREATE TABLE jobs (
  company_id text NOT NULL,
  job_id     text NOT NULL,
  matter_id  text NOT NULL,
  run        int NOT NULL,
  member_id  text NOT NULL, -- who started it
  status     text NOT NULL,
  why        text NOT NULL DEFAULT '',
  started_at timestamptz NOT NULL DEFAULT now(),
  changed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, job_id),
  UNIQUE (company_id, matter_id, run),
  FOREIGN KEY (company_id, matter_id) REFERENCES matters
);

-- What each person's AI app may collect. The number counts for that person only, so it tells nothing about others.
CREATE TABLE member_events (
  company_id text NOT NULL,
  member_id  text NOT NULL,
  seq        int NOT NULL,
  event_id   text NOT NULL,
  name       text NOT NULL,
  period     text NOT NULL,
  job_id     text NOT NULL,
  summary    text NOT NULL,
  at         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, member_id, seq),
  UNIQUE (company_id, member_id, event_id),
  FOREIGN KEY (company_id, member_id) REFERENCES members
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['jobs', 'member_events'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY one_company ON %I
      USING (company_id = NULLIF(current_setting(''app.company_id'', true), ''''))
      WITH CHECK (company_id = NULLIF(current_setting(''app.company_id'', true), ''''))', t);
    EXECUTE format('GRANT SELECT, INSERT ON %I TO app_worker', t);
  END LOOP;
END $$;
GRANT UPDATE (status, why, changed_at) ON jobs TO app_worker;
GRANT UPDATE (conversation_id) ON questions TO app_worker; -- a new run takes over what the last one asked

-- "confirmed": their AI app asked them. "code": they typed the code we sent them.
ALTER TABLE audit DROP CONSTRAINT audit_via_check;
ALTER TABLE audit ADD CONSTRAINT audit_via_check CHECK (via IN ('agent', 'direct', 'screen', 'confirmed', 'code'));
