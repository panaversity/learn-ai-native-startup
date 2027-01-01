-- What waits for a person in our own company. It holds IDs and our own sorting, and never a customer's words: those stay
-- in the customer's shop, and go when the shop goes. It is walled like any other table, so only our own company sees it.
CREATE TABLE tickets (
  company_id text NOT NULL REFERENCES companies, -- our own company
  ticket_id  text NOT NULL,
  kind       text NOT NULL CHECK (kind IN ('report', 'renewal')),
  shop       text NOT NULL, -- whose report or renewal it is
  correlation_id text NOT NULL,
  level      text NOT NULL CHECK (level IN ('S1', 'S2', 'S3', 'S4', 'renewal')),
  why        text NOT NULL, -- which question of the triage said so, in our own words
  worker     text NOT NULL, -- who sorted it, with its version
  at         timestamptz NOT NULL DEFAULT now(),
  due_at     timestamptz, -- null: nobody was called, it waits for the week's planning
  taken_at   timestamptz,
  taken_by   text,
  done_at    timestamptz,
  PRIMARY KEY (company_id, ticket_id)
);
ALTER TABLE tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE tickets FORCE ROW LEVEL SECURITY;
CREATE POLICY one_company ON tickets USING (company_id = NULLIF(current_setting('app.company_id', true), '')) WITH CHECK (company_id = NULLIF(current_setting('app.company_id', true), ''));
GRANT SELECT, INSERT, UPDATE (taken_at, taken_by, done_at) ON tickets TO app_worker;
