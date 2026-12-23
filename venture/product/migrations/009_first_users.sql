-- For the first shops: their own records come in, a wrong expense can be undone, and people can tell us things.

-- Only the door writes these, after the accountant agreed to exactly what comes in.
GRANT INSERT ON accounts, statements, open_documents TO app_worker;

-- An undone entry stays. The opposite one names it, and there can be only one of those.
ALTER TABLE entries ADD COLUMN undoes text;
CREATE UNIQUE INDEX undone_once ON entries (company_id, undoes);

-- What people told us. It names the role and the job, and never the person.
CREATE TABLE feedback (
  company_id     text NOT NULL REFERENCES companies,
  feedback_id    uuid NOT NULL DEFAULT gen_random_uuid(),
  at             timestamptz NOT NULL DEFAULT now(),
  kind           text NOT NULL CHECK (kind IN ('bug', 'request', 'praise', 'confusion')),
  role           text NOT NULL CHECK (role IN ('owner', 'reviewer', 'viewer')),
  correlation_id text, -- the job it is about, if they chose one
  body           text NOT NULL CHECK (length(body) BETWEEN 1 AND 1000),
  PRIMARY KEY (company_id, feedback_id)
);
ALTER TABLE feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE feedback FORCE ROW LEVEL SECURITY;
CREATE POLICY one_company ON feedback
  USING (company_id = NULLIF(current_setting('app.company_id', true), ''))
  WITH CHECK (company_id = NULLIF(current_setting('app.company_id', true), ''));
GRANT SELECT, INSERT ON feedback TO app_worker;
